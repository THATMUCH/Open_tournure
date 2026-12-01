import { createCipheriv, randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DecryptError, decrypt, encrypt, encryptionConfigured, needsRotation, rotate } from "@/lib/crypto";
import { planRotation } from "@/lib/rotate-secrets";

const keyA = randomBytes(32).toString("base64");
const keyB = randomBytes(32).toString("base64");
const keyC = randomBytes(32).toString("base64");

const saved = { key: process.env.ENCRYPTION_KEY, old: process.env.ENCRYPTION_KEY_OLD };
function use(current: string, old = "") {
  process.env.ENCRYPTION_KEY = current;
  if (old) process.env.ENCRYPTION_KEY_OLD = old; else delete process.env.ENCRYPTION_KEY_OLD;
}
beforeEach(() => use(keyA));
afterEach(() => {
  if (saved.key === undefined) delete process.env.ENCRYPTION_KEY; else process.env.ENCRYPTION_KEY = saved.key;
  if (saved.old === undefined) delete process.env.ENCRYPTION_KEY_OLD; else process.env.ENCRYPTION_KEY_OLD = saved.old;
});

/** Secret tel qu'écrit avant la rotation de clés : iv.tag.données, sans empreinte ni AAD. */
function legacy(plain: string, key: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", Buffer.from(key, "base64"), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

describe("chiffrement", () => {
  it("chiffre et déchiffre, avec un IV différent à chaque fois", () => {
    const a = encrypt("mot de passe"); const b = encrypt("mot de passe");
    expect(a).not.toBe(b);
    expect(a).not.toContain("mot de passe");
    expect(decrypt(a)).toBe("mot de passe");
  });

  it("détecte une donnée modifiée", () => {
    const p = encrypt("secret").split(".");
    p[4] = Buffer.from("autre chose").toString("base64");
    expect(() => decrypt(p.join("."))).toThrow(DecryptError);
  });

  it("détecte une empreinte de clé changée (AAD)", () => {
    use(keyB, keyA);
    const p = encrypt("secret").split(".");
    p[1] = "00000000";
    expect(() => decrypt(p.join("."))).toThrow(DecryptError);
  });

  it("lit un secret au format d'origine (sans empreinte)", () => {
    const old = legacy("ancien secret", keyA);
    expect(decrypt(old)).toBe("ancien secret");
    expect(needsRotation(old)).toBe(true);
  });
});

describe("rotation de clé", () => {
  it("lit les secrets de l'ancienne clé tant qu'elle est listée dans ENCRYPTION_KEY_OLD", () => {
    const v2 = encrypt("jeton");
    const old = legacy("ancien", keyA);
    use(keyB, keyA);
    expect(decrypt(v2)).toBe("jeton");
    expect(decrypt(old)).toBe("ancien");
    expect(needsRotation(v2)).toBe(true);
  });

  it("refuse un secret dont la clé n'est plus connue, avec un message clair", () => {
    const v2 = encrypt("jeton");
    use(keyB);
    expect(() => decrypt(v2)).toThrow(/Reconnectez le site/);
    expect(() => decrypt(legacy("x", keyA))).toThrow(DecryptError);
  });

  it("rechiffre avec la clé courante, sans changer le contenu", () => {
    const v2 = encrypt("jeton");
    use(keyB, keyA);
    const fresh = rotate(v2);
    expect(needsRotation(fresh)).toBe(false);
    use(keyB); // l'ancienne clé peut maintenant être retirée
    expect(decrypt(fresh)).toBe("jeton");
  });

  it("accepte plusieurs anciennes clés", () => {
    const a = encrypt("A");
    use(keyB, keyA); const b = encrypt("B");
    use(keyC, `${keyA}, ${keyB}`);
    expect(decrypt(a)).toBe("A");
    expect(decrypt(b)).toBe("B");
  });

  it("refuse une clé de mauvaise taille", () => {
    use(Buffer.from("trop court").toString("base64"));
    expect(() => encrypt("x")).toThrow(/32 octets/);
  });

  it("indique si ENCRYPTION_KEY est renseignée", () => {
    expect(encryptionConfigured()).toBe(true);
    delete process.env.ENCRYPTION_KEY;
    expect(encryptionConfigured()).toBe(false);
  });
});

describe("planRotation", () => {
  it("ne propose que ce qui doit changer et signale ce qui est illisible", () => {
    const current = encrypt("déjà à jour");
    const old = legacy("ancien", keyA);
    const lost = legacy("perdu", keyC);
    use(keyB, keyA);
    const plan = planRotation([
      { id: "1", secret: current }, // chiffré avec keyA, ancienne clé : à rechiffrer
      { id: "2", secret: old },
      { id: "3", secret: lost },
      { id: "4", secret: encrypt("récent") },
    ]);
    expect(plan.total).toBe(4);
    expect(plan.rotated).toBe(2);
    expect(plan.updates.map((u) => u.id)).toEqual(["1", "2"]);
    expect(plan.failed).toEqual(["3"]);
    expect(decrypt(plan.updates[0].secret)).toBe("déjà à jour");
    expect(plan.updates.every((u) => !needsRotation(u.secret))).toBe(true);
  });
});
