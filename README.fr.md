# Tournure

Des articles SEO qui sonnent comme votre marque. Next.js 15, React 19, TypeScript, Supabase, et le fournisseur de modèle de votre choix (Anthropic pour le texte, Gemini pour les images).

L’interface est en français et en anglais. La langue des articles est un réglage distinct, par site.

## Ce que fait cette version

- **Connexion par lien magique** (Supabase Auth, sans mot de passe).
- **Sites** (profils de marque) : création guidée à partir d’une adresse, un seul site actif à la fois.
- **Génération d’article** en trois temps : mot-clé, plan modifiable, rédaction en flux avec score SEO en direct.
- **Réécriture** d’un passage dans la voix de la marque.
- **Bibliothèque** : export Markdown, HTML, Word et PDF.
- **Publication** WordPress (mot de passe d’application chiffré) ou Sanity.
- **Quotas**, **équipe**, **abonnement Stripe**. Voir [docs/STRIPE.md](docs/STRIPE.md).

## Démarrer

Node.js 22 ou plus récent, un projet [Supabase](https://supabase.com) et une clé [Anthropic](https://console.anthropic.com).

```bash
npm install
cp .env.example .env.local
npm run dev
```

Exécutez les fichiers de `supabase/migrations/` dans l’ordre. Le détail, en anglais, est dans [README.md](README.md).

La langue de l’interface se choisit avec le bouton FR/EN. La langue des articles se règle dans les paramètres du site : les prompts, la lisibilité (Kandel et Moles en français, Flesch en anglais) et les mots vides suivent ce choix.

Licence : [MIT](LICENSE).
