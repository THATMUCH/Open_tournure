# Tournure

Des articles SEO qui sonnent comme votre marque. Application Next.js, avec Supabase, Claude et Gemini.

L'interface est en français et en anglais. La première visite suit la langue du navigateur, et retombe sur le français. Le choix est gardé dans le cookie `NEXT_LOCALE`. La langue des articles se choisit pour chaque site : elle est indépendante de la langue de l'interface.

![Aperçu du tableau de bord Tournure](docs/screenshots/fr/dashboard.webp)

## Ce que fait l'application

- Connexion par lien magique (Supabase Auth, sans mot de passe).
- Sites (profils de marque) : création guidée à partir d'une adresse, un seul site actif à la fois, puis un éditeur (identité, activité, règles SEO, sources de vérité, auteur, articles de référence).
- Génération en trois temps : mot-clé, plan modifiable, rédaction en continu avec un score SEO en direct. Un brief optionnel (résultats de recherche, ou données d'exemple en mode démo) peut alimenter le plan.
- Réécriture d'un passage dans la voix de la marque.
- Bibliothèque, export Markdown, HTML, Word et PDF.
- Publication vers WordPress (mot de passe d'application, chiffré avant stockage) ou Sanity.
- Invitations d'équipe, images d'illustration par section, posts réseaux sociaux, et Search Console en option.

## Captures d'écran

Chaque écran existe en thème clair et sombre, avec bascule instantanée entre français et anglais.

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/fr/dashboard-dark.webp" alt="Tableau de bord en thème sombre" />
      <br /><sub><strong>Tableau de bord (thème sombre)</strong> — Vue mensuelle, complétude du site et derniers articles.</sub>
    </td>
    <td width="50%">
      <img src="docs/screenshots/fr/site-onboarding.webp" alt="Création guidée d'un site" />
      <br /><sub><strong>Création guidée de site</strong> — Extraction du ton et des offres à partir d'une URL.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/fr/brand-profile.webp" alt="Profil éditorial de la marque" />
      <br /><sub><strong>Profil de marque</strong> — Identité, ton, règles SEO, sources de vérité et auteur.</sub>
    </td>
    <td width="50%">
      <img src="docs/screenshots/fr/article-generator.webp" alt="Générateur d'article en trois étapes" />
      <br /><sub><strong>Générateur d'article</strong> — Choix du mot-clé, plan H2/H3 modifiable et sous-thèmes attendus.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/fr/article-editor.webp" alt="Éditeur d'article avec panneau SEO en thème clair" />
      <br /><sub><strong>Éditeur et score SEO</strong> — Lisibilité Kandel-Moles, densité du mot-clé et illustrations.</sub>
    </td>
    <td width="50%">
      <img src="docs/screenshots/fr/article-editor-dark.webp" alt="Éditeur d'article avec panneau SEO en thème sombre" />
      <br /><sub><strong>Éditeur (thème sombre)</strong> — Aperçu éditorial complet avec calcul SEO en direct.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/fr/content-list.webp" alt="Calendrier éditorial et liste de contenus" />
      <br /><sub><strong>Calendrier éditorial</strong> — Suivi des idées, sujets validés, brouillons CMS et publications.</sub>
    </td>
    <td width="50%">
      <img src="docs/screenshots/fr/opportunities.webp" alt="Opportunités de mots-clés concurrents et Google" />
      <br /><sub><strong>Opportunités SEO</strong> — Pistes issues de vos concurrents et des suggestions Google.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/fr/account-ai-models.webp" alt="Sélecteur de modèle d'IA dans le compte" />
      <br /><sub><strong>Sélecteur de modèle d'IA</strong> — Choix par utilisateur parmi les fournisseurs configurés.</sub>
    </td>
    <td width="50%">
      <img src="docs/screenshots/fr/team.webp" alt="Gestion d'équipe et liens d'invitation" />
      <br /><sub><strong>Équipe</strong> — Sites partagés et liens d'invitation copiables (avec ou sans SMTP).</sub>
    </td>
  </tr>
</table>

## Prérequis

- Node.js 22 ou plus récent
- [Supabase](https://supabase.com) (projet hébergé, ou en local avec la [CLI Supabase](https://supabase.com/docs/guides/local-development/cli/getting-started) et Docker)
- Une clé API d'au moins un fournisseur d'IA : [Anthropic](https://console.anthropic.com), [OpenAI](https://platform.openai.com), Google Gemini, [Mistral](https://console.mistral.ai), ou tout endpoint compatible OpenAI (Ollama, OpenRouter…). Chaque utilisateur choisit son modèle dans son compte. Pour essayer tout le parcours sans clé API, ajoutez `AI_DEMO_MODE=1` dans `.env.local` (réponses simulées).

L'instance auto-hébergée est illimitée par défaut. En option : un serveur SMTP, OAuth Google (Search Console), une clé Gemini (images d'articles), ou des plafonds via variables d'environnement (`MONTHLY_ARTICLES_LIMIT`, `MONTHLY_IMAGES_LIMIT`, `MONTHLY_ANALYSES_LIMIT`, `MAX_SITES`, `MONTHLY_SPEND_LIMIT_USD`). Sans ces réglages, le reste de l'application fonctionne. Voir [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md). Un jeton personnel haché peut piloter le même espace, voir [docs/API.md](docs/API.md). Les résultats de recherche utilisent Serper lorsqu'une clé est ajoutée, car son palier gratuit compte 2 500 requêtes. La file de publication se lance depuis le bouton dans l'application, avec un cron optionnel protégé par `CRON_SECRET`.

## Démarrer

```bash
npm install
cp .env.example .env.local   # puis remplir les valeurs
npm run dev                  # http://localhost:3000
```

### 1. Supabase

**En local (recommandé pour tester l'application) :**

1. Installez Docker et la CLI Supabase, puis démarrez la pile locale (les fichiers de `supabase/migrations/` sont appliqués automatiquement et `supabase/config.toml` préconfigure les redirections d'authentification) :
   ```bash
   supabase start
   supabase status -o env
   ```
2. Copiez `API_URL` et `ANON_KEY` dans `.env.local` sous `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Les e-mails de connexion par lien magique sont interceptés en local dans Mailpit sur `http://127.0.0.1:54324`.

**Avec un projet Supabase hébergé :**

1. Créez un projet. Dans l'éditeur SQL, exécutez chaque fichier de `supabase/migrations/` dans l'ordre.
2. Authentication > URL configuration : indiquez l'URL du site et ajoutez `<origine>/auth/callback` aux URL de redirection.
3. Copiez l'URL du projet et la clé `anon` dans `.env.local`.

Les modèles d'e-mails (français et anglais) sont dans [docs/AUTH-EMAILS.md](docs/AUTH-EMAILS.md).

### 2. Variables d'environnement

Voir `.env.example`. Les variables `NEXT_PUBLIC_*` sont figées au moment du build : définissez-les avant `npm run build`.

### 3. Vérifications

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Organisation du code

```
app/            pages (App Router) et routes API
components/     interface
lib/            prompts, score SEO, publication, quotas
messages/       catalogues français et anglais (next-intl)
supabase/       schéma et sécurité des lignes
```

Les prompts sont dans `lib/prompts.ts`. Les articles en français utilisent l'indice de Kandel et Moles. Les articles en anglais utilisent le Flesch reading ease. Les deux sont dans `lib/seo.ts`.

## Jetons et polices

Couleurs, espacements et échelle typographique : variables CSS dans `app/styles/base/foundations.css`, avec les valeurs déjà utilisées par l'interface. Les polices sont libres et auto-hébergées via Fontsource :

| Rôle | Police | Licence |
| --- | --- | --- |
| Interface | Plus Jakarta Sans | SIL Open Font License |
| Titres | Syne | SIL Open Font License |
| Code | Space Mono | SIL Open Font License |
| Texte d'article | Newsreader | SIL Open Font License |

Voir [NOTICE](NOTICE).

## Mise en production

N'importe quel hébergeur Node.js 22. Les étapes, les variables et les délais des longues requêtes sont dans [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Contribuer

[CONTRIBUTING.md](CONTRIBUTING.md) (en anglais), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SECURITY.md](SECURITY.md).

La version anglaise de cette page est [README.md](README.md).

## Licence

[MIT](LICENSE). Copyright (c) 2026 THATMUCH / Thomas Millet.
