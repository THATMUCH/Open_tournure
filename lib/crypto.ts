import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Chiffrement des secrets (mots de passe d'application, jetons) en AES-256-GCM.
 *
 * Rotation de clé : `ENCRYPTION_KEY` est la clé courante (elle chiffre tout ce qui s'écrit) ;
 * `ENCRYPTION_KEY_OLD` liste les anciennes clés (séparées par des virgules) qui restent acceptées en lecture.
 * Chaque secret porte l'empreinte de sa clé : `v2.<empreinte>.<iv>.<tag>.<données>`.
 * L'ancien format `iv.tag.données` (sans empreinte) reste lisible avec n'importe quelle clé connue.
 */

export class DecryptError extends Error {}

type Key = { id: string; buf: Buffer };

function parseKey(value: string, name: string): Key {
  const buf = Buffer.from(value.trim(), "base64");
  if (buf.length !== 32) throw new Error(`${name} doit faire 32 octets encodés en base64 (openssl rand -base64 32)`);
  return { id: createHash("sha256").update(buf).digest("hex").slice(0, 8), buf };
}

/** Clé courante en premier, puis les anciennes. */
function keys(): Key[] {
  const current = process.env.ENCRYPTION_KEY;
  if (!current) throw new Error("ENCRYPTION_KEY manquante dans .env.local (openssl rand -base64 32)");
  const list = [parseKey(current, "ENCRYPTION_KEY")];
  for (const old of (process.env.ENCRYPTION_KEY_OLD ?? "").split(",").filter((k) => k.trim())) {
    const key = parseKey(old, "ENCRYPTION_KEY_OLD");
    if (!list.some((k) => k.id === key.id)) list.push(key);
  }
  return list;
}

const b64 = (b: Buffer) => b.toString("base64");

export function encryptionConfigured() {
  return Boolean(process.env.ENCRYPTION_KEY?.trim());
}

export function encrypt(plain: string) {
  const key = keys()[0];
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key.buf, iv);
  cipher.setAAD(Buffer.from(key.id)); // lie le secret à l'empreinte de sa clé
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v2", key.id, b64(iv), b64(cipher.getAuthTag()), b64(data)].join(".");
}

function open(key: Key, iv: Buffer, tag: Buffer, data: Buffer, aad?: string) {
  const decipher = createDecipheriv("aes-256-gcm", key.buf, iv);
  if (aad) decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

const UNREADABLE = "Secret illisible : la clé de chiffrement a changé ou la donnée est abîmée. Reconnectez le site.";

export function decrypt(payload: string) {
  const parts = payload.split(".");
  const all = keys();
  try {
    if (parts[0] === "v2" && parts.length === 5) {
      const key = all.find((k) => k.id === parts[1]);
      if (!key) throw new DecryptError(UNREADABLE);
      const [iv, tag, data] = parts.slice(2).map((p) => Buffer.from(p, "base64"));
      return open(key, iv, tag, data, key.id);
    }
    if (parts.length === 3) {
      // Ancien format, sans empreinte : on essaie chaque clé connue
      const [iv, tag, data] = parts.map((p) => Buffer.from(p, "base64"));
      for (const key of all) {
        try { return open(key, iv, tag, data); } catch { /* mauvaise clé, suivante */ }
      }
    }
  } catch (e) {
    if (e instanceof DecryptError) throw e;
  }
  throw new DecryptError(UNREADABLE);
}

/** Vrai si le secret n'est pas chiffré avec la clé courante (ancien format ou ancienne clé). */
export function needsRotation(payload: string) {
  const parts = payload.split(".");
  return !(parts[0] === "v2" && parts.length === 5 && parts[1] === keys()[0].id);
}

/** Rechiffre un secret avec la clé courante. */
export const rotate = (payload: string) => encrypt(decrypt(payload));
