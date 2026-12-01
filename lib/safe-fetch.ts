import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import { isBlockedAddress } from "./net-guard";

export class UnsafeUrlError extends Error {}

type Options = {
  method?: string;
  headers?: Record<string, string>;
  body?: string | Uint8Array;
  timeoutMs?: number;
  /** Taille maximale de la réponse. Au-delà : erreur, ou lecture tronquée si `truncate`. */
  maxBytes?: number;
  truncate?: boolean;
  maxRedirects?: number;
};

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

/**
 * Résolution DNS contrôlée : c'est l'adresse validée ici qui sert à la connexion (pas de seconde
 * résolution entre le contrôle et l'appel, donc pas de « DNS rebinding »).
 */
function guardedLookup(hostname: string, options: object, callback: (...args: unknown[]) => void) {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    const list = addresses as LookupAddress[];
    if (!list.length || list.some((a) => isBlockedAddress(a.address))) return callback(new UnsafeUrlError("Adresse non autorisée"));
    if ((options as { all?: boolean }).all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}

function once(url: URL, opts: Required<Pick<Options, "timeoutMs" | "maxBytes" | "truncate">> & Options) {
  return new Promise<{ status: number; headers: Headers; body: Buffer }>((resolve, reject) => {
    if (!["http:", "https:"].includes(url.protocol)) return reject(new UnsafeUrlError("Seules les adresses http et https sont acceptées"));
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && isBlockedAddress(host)) return reject(new UnsafeUrlError("Adresse non autorisée"));
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(url, { method: opts.method ?? "GET", headers: opts.body && !Object.keys(opts.headers ?? {}).some((k) => k.toLowerCase() === "content-length") ? { ...opts.headers, "Content-Length": String(typeof opts.body === "string" ? Buffer.byteLength(opts.body) : opts.body.byteLength) } : opts.headers, lookup: guardedLookup as never, timeout: opts.timeoutMs }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      let finished = false;
      let truncated = false;
      res.on("data", (c: Buffer) => {
        size += c.length;
        if (size > opts.maxBytes) {
          if (!opts.truncate) return req.destroy(new Error("Réponse trop volumineuse"));
          chunks.push(c.subarray(0, c.length - (size - opts.maxBytes)));
          truncated = true;
          return req.destroy();
        }
        chunks.push(c);
      });
      const done = () => {
        if (finished) return;
        finished = true;
        const headers = new Headers();
        for (const [k, v] of Object.entries(res.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
        resolve({ status: res.statusCode ?? 0, headers, body: Buffer.concat(chunks) });
      };
      res.on("end", done);
      res.on("close", () => { if (truncated) done(); });
      res.on("error", (e) => { if (!truncated) reject(e); });
    });
    req.on("timeout", () => req.destroy(new Error("Délai dépassé")));
    req.on("error", reject);
    if (opts.body) req.write(opts.body);
    req.end();
  });
}

/**
 * fetch pour des adresses fournies par l'utilisateur : refuse les adresses internes à chaque saut,
 * suit les redirections à la main (5 au plus), plafonne la taille de la réponse et le temps.
 */
export async function safeFetch(input: string | URL, options: Options = {}) {
  const opts = { timeoutMs: 12000, maxBytes: 2_000_000, truncate: false, ...options };
  let url = new URL(input);
  let method = opts.method ?? "GET";
  let body = opts.body;
  let headers = { ...opts.headers };
  for (let hop = 0; ; hop++) {
    const res = await once(url, { ...opts, method, body, headers });
    const location = res.headers.get("location");
    if (REDIRECTS.has(res.status) && location) {
      if (hop >= (opts.maxRedirects ?? 5)) throw new Error("Trop de redirections");
      const next = new URL(location, url);
      // Les identifiants ne suivent jamais vers un autre site
      if (next.origin !== url.origin) headers = Object.fromEntries(Object.entries(headers).filter(([k]) => !/^(authorization|cookie)$/i.test(k)));
      if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === "POST")) { method = "GET"; body = undefined; headers = Object.fromEntries(Object.entries(headers).filter(([k]) => !/^content-/i.test(k))); }
      url = next;
      continue;
    }
    return new Response(res.status === 204 || res.status === 304 ? null : new Uint8Array(res.body), { status: res.status, headers: res.headers });
  }
}
