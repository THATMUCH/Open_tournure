/**
 * Rechiffre tous les secrets stockés (connexions WordPress/Sanity et Search Console) avec la clé courante.
 *
 *   1. Générer une nouvelle clé :           openssl rand -base64 32
 *   2. Dans .env.local (ou l'environnement) : ENCRYPTION_KEY=<nouvelle>   ENCRYPTION_KEY_OLD=<ancienne>
 *   3. Simuler :                            npm run rotate-key -- --dry-run
 *   4. Exécuter :                           npm run rotate-key
 *   5. Une fois « 0 à faire » affiché, retirer ENCRYPTION_KEY_OLD.
 *
 * Variables supplémentaires : NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY (clé « service_role » : elle contourne
 * la sécurité par ligne, ne la mettez jamais dans l'application déployée, seulement dans le terminal qui lance ce script).
 */
import { planRotation } from "../lib/rotate-secrets";

const TARGETS = [
  { table: "cms_connections", column: "secret_encrypted" },
  { table: "gsc_connections", column: "refresh_token_encrypted" },
] as const;

const dryRun = process.argv.includes("--dry-run");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis.");
  process.exit(1);
}
if (!process.env.ENCRYPTION_KEY) {
  console.error("ENCRYPTION_KEY (la nouvelle clé) est requise.");
  process.exit(1);
}

// Appels directs à l'API REST de Supabase (PostgREST) : pas besoin du client complet pour ce script
const rest = (path: string, init: RequestInit = {}) =>
  fetch(`${(url as string).replace(/\/$/, "")}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: serviceKey as string, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", ...init.headers },
  });

async function main() {
  let failures = 0;

  for (const { table, column } of TARGETS) {
    const read = await rest(`${table}?select=id,${column}`);
    if (!read.ok) { console.error(`${table} : lecture impossible (HTTP ${read.status})`); failures++; continue; }
    const rows = ((await read.json()) as Record<string, string>[]).map((r) => ({ id: r.id, secret: r[column] }));
    const plan = planRotation(rows);
    console.log(`${table} : ${plan.total} secret(s), ${plan.rotated} à rechiffrer, ${plan.failed.length} illisible(s)${dryRun ? " (simulation)" : ""}`);
    for (const id of plan.failed) console.error(`  illisible : ${table} ${id} (clé inconnue ? ajoutez-la dans ENCRYPTION_KEY_OLD)`);
    failures += plan.failed.length;
    if (dryRun) continue;
    for (const u of plan.updates) {
      const write = await rest(`${table}?id=eq.${encodeURIComponent(u.id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ [column]: u.secret }) });
      if (!write.ok) { console.error(`  écriture impossible : ${table} ${u.id} (HTTP ${write.status})`); failures++; }
    }
  }

  console.log(failures ? `Terminé avec ${failures} problème(s).` : "Terminé.");
  return failures;
}

main().then((failures) => process.exit(failures ? 1 : 0), (e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
