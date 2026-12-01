# Security

## Reporting a problem

Please **do not** open a public issue, discussion, or pull request for a vulnerability.

Private vulnerability reporting is enabled. Use [Report a vulnerability](https://github.com/THATMUCH/Open_tournure/security/advisories/new) (*Security → Report a vulnerability*). It opens a private report to the maintainers. Describe how to reproduce the problem, and do not include real keys.

For a code of conduct report, use the same private form and say that it is a conduct report, or contact the maintainer. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## For people who host an instance

- Keep `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `MISTRAL_API_KEY`, `OPENAI_COMPATIBLE_API_KEY`, `GOOGLE_AI_API_KEY`, `SMTP_PASSWORD` and `GOOGLE_CLIENT_SECRET` only in the host environment.
- `ENCRYPTION_KEY` protects CMS application passwords. Rotating it is `npm run rotate-key` while `ENCRYPTION_KEY_OLD` still holds the previous key. Remove the old key afterwards.
- Apply the SQL migrations before deploying. Row-level security is what keeps one account from reading another.
- `SUPABASE_SERVICE_ROLE_KEY` is only needed locally when running `npm run rotate-key`; the web app itself runs with the `anon` key and per-user row-level security.
- Do not commit `.env`, `.env.local` or a `.mcp.json` that contains a real project id. Use `.mcp.json.example`.

## Known limits

- This project has not had an independent security audit.
- It is provided without warranty. See [LICENSE](LICENSE).
