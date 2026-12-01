# Contributing

Thank you for helping. You can fork the project and take it wherever you like. You can also send your improvements back so everyone benefits.

Be kind. Assume good intentions, criticise code and not people, and welcome newcomers. The [code of conduct](CODE_OF_CONDUCT.md) applies to every space of this project.

## Ideas, proposals, and bugs

Share an early idea in Discussions, category Ideas, once that category exists.

When the idea is concrete enough to build, open a [feature proposal](https://github.com/THATMUCH/Open_tournure/issues/new?template=feature-proposal.yml). People vote with thumbs-up and thumbs-down. Please do not comment "+1".

### Proposals

- One vote per GitHub account. Only the thumbs-up and thumbs-down reactions count.
- A proposal needs more thumbs-up than thumbs-down, and at least three thumbs-up, before maintainers decide.
- Maintainers accept or decline within a week of that threshold, with a reason if they decline.
- An accepted proposal can be built. The pull request should contain `Closes #<number>`.

For a big change, wait until the proposal is accepted before writing the code.

Something broken? Open a [bug report](https://github.com/THATMUCH/Open_tournure/issues/new?template=bug-report.yml). Questions go to Discussions.

A security vulnerability is private. Read [SECURITY.md](SECURITY.md). Do not open a public issue.

Never include keys, tokens, personal data, or customer content.

## Labels

Status labels (`status:voting` through `status:released`, plus `top-voted`) match the proposal flow above. The full set, including colours, is [`.github/labels.yml`](.github/labels.yml).

Area labels match the proposal form: `generation`, `editor`, `publishing`, `billing`, `seo`, `i18n`, `auth`, `deployment`, `frontend`.

## Set up

```bash
npm ci
cp .env.example .env.local
npm run dev
npm test
npm run lint
npm run typecheck
npm run build
```

You need your own Supabase project and an AI provider key (Anthropic, OpenAI, Google Gemini, Mistral, or an OpenAI-compatible endpoint such as Ollama). See [README.md](README.md).

## Pull requests

1. Fork, then create a branch: `feature/…` or `fix/…`.
2. Open the pull request against this repository.
3. Keep one subject per pull request.
4. Add or update tests. `npm test`, `npm run lint`, `npm run typecheck` and `npm run build` must pass.
5. Describe what changed, why, how you tested it, and what you did not test.

Contributions are accepted under the [MIT license](LICENSE). The copyright line is in [NOTICE](NOTICE).

## Style

- TypeScript, strict. No `any` without a reason.
- Interface copy goes in `messages/fr.json` and `messages/en.json`. Do not add a new language until both catalogs and `tests/i18n.test.ts` cover it.
- Article-writing language is per site (`content_language`). Do not tie it to the interface locale inside prompts.
- Code comments and contributor docs are in English. `README.fr.md` is the French readme.
- No new dependency without explaining why.

## Good first contributions

- Move a screen's remaining French literals into the message catalogs.
- Add a translation once the catalog test is updated.
- Improve an empty state, an error message, or a self-host note in `docs/`.
