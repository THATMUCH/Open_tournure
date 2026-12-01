import { accountCapabilities, deletePost, upsertPost, type WpCredentials } from "./wordpress";
import { countSanityDocs, inspectSanity, listDocTypes, reconcileConfig, sanityWriteTest, type SanityCredentials } from "./sanity";

export type Step = { label: string; ok: boolean; warn?: boolean; detail?: string; fix?: { docType?: string } };

const msg = (e: unknown) => (e instanceof Error ? e.message : "erreur inconnue");

/** Teste chaque étape d'un envoi vers WordPress : identifiants, droits, création puis suppression d'un brouillon. */
export async function testWordPress(c: WpCredentials): Promise<Step[]> {
  const steps: Step[] = [];
  let caps: Record<string, boolean> = {};
  try {
    const me = await accountCapabilities(c);
    caps = me.caps;
    steps.push({ label: "Connexion au site et identifiants", ok: true, detail: `compte « ${me.name} »` });
  } catch (e) {
    return [{ label: "Connexion au site et identifiants", ok: false, detail: msg(e) }];
  }
  const canPost = caps.edit_posts !== false;
  steps.push({ label: "Droit de créer des articles", ok: canPost, detail: canPost ? undefined : "ce compte ne peut pas créer d'articles : utilisez un compte Éditeur ou Administrateur" });
  steps.push({ label: "Droit d'envoyer des images", ok: caps.upload_files !== false, warn: caps.upload_files === false, detail: caps.upload_files === false ? "les images ne pourront pas être envoyées" : undefined });
  if (!canPost) return steps;
  try {
    const post = await upsertPost(c, { title: "Test de connexion Tournure (à supprimer)", html: "<p>Brouillon de test créé par Tournure.</p>", status: "draft" });
    steps.push({ label: "Création d'un brouillon de test", ok: true, detail: `article n° ${post.id}` });
    try {
      await deletePost(c, post.id);
      steps.push({ label: "Suppression du brouillon de test", ok: true });
    } catch (e) {
      steps.push({ label: "Suppression du brouillon de test", ok: false, warn: true, detail: `à supprimer à la main dans WordPress (${msg(e)})` });
    }
  } catch (e) {
    steps.push({ label: "Création d'un brouillon de test", ok: false, detail: msg(e) });
  }
  return steps;
}

/** Teste chaque étape d'un envoi vers Sanity : lecture, écriture réelle, champs du schéma. */
export async function testSanityConnection(c: SanityCredentials): Promise<Step[]> {
  const steps: Step[] = [];
  try {
    const count = await countSanityDocs(c);
    steps.push({ label: "Lecture du jeu de données", ok: true, detail: `${count} « ${c.docType} » existant${count > 1 ? "s" : ""}` });
  } catch (e) {
    return [{ label: "Lecture du jeu de données", ok: false, detail: msg(e) }];
  }
  try {
    await sanityWriteTest(c);
    steps.push({ label: "Écriture d'un brouillon de test", ok: true, detail: "créé puis supprimé" });
  } catch (e) {
    steps.push({ label: "Écriture d'un brouillon de test", ok: false, detail: msg(e) });
    return steps;
  }
  try {
    const detected = await inspectSanity(c);
    if (!detected.fields.length) {
      // Le type « post » est souvent faux : on montre ceux qui existent vraiment dans ce jeu de données
      const types = await listDocTypes(c).catch(() => []);
      const hint = types.length ? ` Types trouvés dans Sanity : ${types.slice(0, 6).map((t) => `${t.type} (${t.count})`).join(", ")}.` : "";
      // Un type évident (article, post, blog) est proposé en un clic
      const likely = types.find((t) => /^(article|post|blog\w*)$/i.test(t.type));
      steps.push({ label: "Champs de vos articles", ok: false, warn: true, fix: likely ? { docType: likely.type } : undefined, detail: `aucun de vos articles de type « ${c.docType} » : le type de document est sans doute faux.${hint}` });
    } else {
      const names = new Set(detected.fields.map((f) => f.name));
      steps.push({
        label: "Champs lus dans vos articles", ok: true,
        detail: detected.fields.slice(0, 14).map((f) => `${f.name}${f.i18n ? " (multilingue)" : ""}`).join(", ") + (detected.fields.length > 14 ? "…" : ""),
      });
      // L'envoi accorde lui-même la configuration aux champs réels : le test montre le résultat obtenu
      const { config, changed } = reconcileConfig(c, detected);
      const missing = [config.fields.title, config.fields.body, config.fields.slug].filter((n) => n && !names.has(n));
      const renamed = (["title", "slug", "body"] as const).filter((k) => c.fields[k] !== config.fields[k]).map((k) => `${c.fields[k]} → ${config.fields[k]}`);
      steps.push({
        label: "Champs titre, slug et contenu", ok: !missing.length, warn: !!missing.length,
        fix: !missing.length && (renamed.length || changed) ? {} : undefined,
        detail: missing.length ? `introuvables dans vos articles : ${missing.join(", ")}` : renamed.length ? `associés automatiquement : ${renamed.join(", ")}` : undefined,
      });
      const i18n = Object.keys(config.kinds ?? {});
      steps.push({ label: "Champs multilingues", ok: true, detail: i18n.length ? `${i18n.join(", ")} (langue « ${config.language || "fr"} »)` : "aucun" });
      const optional = (["excerpt", "date", "cover"] as const).filter((k) => config.fields[k]).map((k) => `${k} → ${config.fields[k]}`);
      if (optional.length) steps.push({ label: "Autres champs associés", ok: true, detail: optional.join(", ") });
    }
  } catch (e) {
    steps.push({ label: "Champs de vos articles", ok: false, warn: true, detail: msg(e) });
  }
  return steps;
}
