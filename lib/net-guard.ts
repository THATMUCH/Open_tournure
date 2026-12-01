import { BlockList, isIP } from "node:net";

/** Plages qui ne sont jamais des sites publics : réseaux privés, boucle locale, lien local, métadonnées cloud, réservées. */
const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["100::", 64], ["2001::", 32], ["2001:db8::", 32],
  ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8],
] as const) blocked.addSubnet(net, bits, "ipv6");

/** Extrait l'IPv4 d'une adresse IPv6 « mappée » (::ffff:a.b.c.d ou ::ffff:7f00:1), sinon null. */
function mappedV4(ip: string) {
  const m = ip.toLowerCase().match(/^::ffff:(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/);
  if (!m) return null;
  if (m[1]) return m[1];
  const hi = parseInt(m[2], 16), lo = parseInt(m[3], 16);
  return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
}

/** Vrai si l'adresse (IPv4 ou IPv6) ne doit pas être jointe depuis le serveur. Une adresse illisible est refusée. */
export function isBlockedAddress(ip: string) {
  const v = isIP(ip);
  if (!v) return true;
  if (v === 4) return blocked.check(ip, "ipv4");
  const v4 = mappedV4(ip);
  return v4 ? blocked.check(v4, "ipv4") : blocked.check(ip, "ipv6");
}
