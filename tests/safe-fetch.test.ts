import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { safeFetch } from "@/lib/safe-fetch";

let server: http.Server;
let port: number;

beforeAll(async () => {
  server = http.createServer((_req, res) => { res.end("secret interne"); });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.close(); });

describe("safeFetch", () => {
  it.each([
    () => `http://127.0.0.1:${port}/`,
    () => `http://localhost:${port}/`,
    () => "http://169.254.169.254/latest/meta-data/",
    () => "http://[::1]/",
    () => "http://[::ffff:127.0.0.1]/",
  ])("refuse une adresse interne (%#)", async (url) => {
    await expect(safeFetch(url(), { timeoutMs: 3000 })).rejects.toThrow(/non autorisée/);
  });

  it("refuse un schéma autre que http(s)", async () => {
    await expect(safeFetch("file:///etc/passwd")).rejects.toThrow(/http et https/);
  });
});
