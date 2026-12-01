# Tournure

Des articles SEO qui sonnent comme votre marque. Application Next.js, avec Supabase, Claude et Gemini.

L'interface est en français et en anglais. La première visite suit la langue du navigateur, et retombe sur le français. Le choix est gardé dans le cookie `NEXT_LOCALE`. La langue des articles se choisit pour chaque site : elle est indépendante de la langue de l'interface.

## Ce que fait l'application

- Connexion par lien magique (Supabase Auth, sans mot de passe).
- Sites (profils de marque) : création guidée à partir d'une adresse, un seul site actif à la fois, puis un éditeur (identité, activité, règles SEO, sources de vérité, auteur, articles de référence).
- Génération en trois temps : mot-clé, plan modifiable, rédaction en continu avec un score SEO en direct.
- Réécriture d'un passage dans la voix de la marque.
- Bibliothèque, export Markdown, HTML, Word et PDF.
- Publication vers WordPress (mot de passe d'application, chiffré avant stockage) ou Sanity.
- Invitations d'équipe, abonnements Stripe, et Search Console en option.

## Prérequis

- Node.js 22 ou plus récent
- Un projet [Supabase](https://supabase.com)
- Une clé API d'au moins un fournisseur d'IA : [Anthropic](https://console.anthropic.com), [OpenAI](https://platform.openai.com), Google Gemini, [Mistral](https://console.mistral.ai), ou tout endpoint compatible OpenAI (Ollama, OpenRouter…). Chaque utilisateur choisit son modèle dans son compte.

En option : Stripe, un serveur SMTP, OAuth Google (Search Console), une clé Gemini (images d'articles). Sans ces réglages, le reste de l'application fonctionne. Voir [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Démarrer

```bash
npm install
cp .env.example .env.local   # puis remplir les valeurs
npm run dev                  # http://localhost:3000
```

### 1. Supabase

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
lib/            prompts, score SEO, publication, paiement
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

N'importe quel hébergeur Node.js 22. Les étapes, les variables et les délais des longues requêtes sont dans [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Stripe est décrit dans [docs/STRIPE.md](docs/STRIPE.md).

## Contribuer

[CONTRIBUTING.md](CONTRIBUTING.md) (en anglais), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SECURITY.md](SECURITY.md).

La version anglaise de cette page est [README.md](README.md).

## Licence

[MIT](LICENSE). Copyright (c) 2026 THATMUCH / Thomas Millet.
