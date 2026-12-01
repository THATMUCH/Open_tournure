# Contributing

Thank you for helping. You can fork the project and take it wherever you like. You can also send your improvements back so everyone benefits.

Be kind. Assume good intentions, criticise code and not people, and welcome newcomers. The [code of conduct](CODE_OF_CONDUCT.md) applies to every space of this project.

## Ideas, proposals, and bugs

Share an early idea in Discussions → Ideas on this repository.

When the idea is concrete enough to build, open a feature proposal (issue template `feature-proposal.yml`). People vote with a thumbs-up and a thumbs-down. Please do not comment "+1". One vote per GitHub account. A proposal needs more thumbs-up than thumbs-down, and at least three thumbs-up, before maintainers decide. They answer within 7 days of a passed vote.

For a big change, wait until the proposal is accepted before writing the code. The pull request should contain `Closes #<number>`.

Something broken? Open a bug report (issue template `bug-report.yml`). Questions go to Discussions → Q&A on this repository.

A security vulnerability is private. Read [SECURITY.md](SECURITY.md) and use Security → Report a vulnerability. Do not open a public issue.

Never include keys, tokens, personal data, or private article content.

## Labels

Status labels (`status:voting` through `status:released`, plus `top-voted`) track a proposal from vote to release. The full set, including colours, is [`.github/labels.yml`](.github/labels.yml).

Area labels match the proposal form: `writing`, `seo`, `publishing`, `billing`, `frontend`, `i18n`, `deployment`.

Good first issues are the open issues labeled `good first issue`.

## Set up

```bash
npm ci
npm run dev
npm test
npm run typecheck
npm run lint
npm run build
```

Use your own Supabase project and your own API keys. See [README.md](README.md) and [.env.example](.env.example).

## Pull requests

1. Fork, then create a branch: `feature/…` or `fix/…`.
2. Open the pull request against this repository.
3. Keep one subject per pull request.
4. Add or update tests. `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` must pass.
5. Describe what changed, why, how you tested it, and what you did not test. Use the pull request template.

Contributions are accepted under the [MIT License](LICENSE). The copyright line is in that file.

## Languages

Interface copy lives in `messages/fr.json` (source) and `messages/en.json`. A new string needs both files, the same key, and a real English translation. `tests/i18n.test.ts` checks the keys, that English differs from French (except product names), and that English has no space before `:`, `;`, `?` or `!`.

The article language is `content_language` on a site (`fr` or `en`). Do not tie it to the interface locale.

Code comments and documentation for contributors are in English. [README.fr.md](README.fr.md) is the French readme.

## Style

- TypeScript strict. No `any` without a reason.
- Decisions go in pure, tested functions. Components and route handlers stay thin.
- No new dependency without explaining why.
- Styles use the tokens in `app/styles/base/tokens.css`. No inline `style={…}`.
- Outbound requests to a user-supplied URL go through `safeFetch`.
