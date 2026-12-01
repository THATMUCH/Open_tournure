import { decrypt, needsRotation, rotate } from "./crypto";

export type SecretRow = { id: string; secret: string };
export type RotationResult = { total: number; rotated: number; failed: string[]; updates: { id: string; secret: string }[] };

/**
 * Prépare le rechiffrement d'un lot de secrets avec la clé courante. Ne touche à rien : renvoie les
 * mises à jour à écrire. Chaque nouveau secret est relu et comparé à l'ancien avant d'être proposé.
 */
export function planRotation(rows: SecretRow[]): RotationResult {
  const result: RotationResult = { total: rows.length, rotated: 0, failed: [], updates: [] };
  for (const row of rows) {
    if (!needsRotation(row.secret)) continue;
    try {
      const fresh = rotate(row.secret);
      if (decrypt(fresh) !== decrypt(row.secret)) throw new Error("vérification échouée");
      result.updates.push({ id: row.id, secret: fresh });
      result.rotated++;
    } catch {
      result.failed.push(row.id);
    }
  }
  return result;
}
