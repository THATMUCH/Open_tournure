# Security

## Reporting a problem

Please **do not** open a public issue, discussion, or pull request for a vulnerability.

Private vulnerability reporting is enabled. Use *Security → Report a vulnerability* on this repository. It opens a private report to the maintainers. Describe how to reproduce the problem, and do not include real keys.

For a code of conduct report, use the same private form and say that it is a conduct report, or contact the maintainer. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## For people who host an instance

- Keep API keys in the host's secret store. Never commit `.env` or `.env.local`.
- `SUPABASE_SERVICE_ROLE_KEY` bypasses row-level security. Use it only for the Stripe webhook and billing sync.
- CMS passwords are encrypted with `ENCRYPTION_KEY` (AES-256-GCM) before they are stored. Rotate it with `npm run rotate-key`. See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
- Outbound fetches of a user-supplied URL go through `safeFetch`, which refuses private and link-local addresses.
- Set a budget alert on the AI provider.

## Known limits

- This project is provided without warranty and has not had an independent security audit.
- Secret detection is not a substitute for reviewing what you commit. CI runs gitleaks on pull requests.
- CodeQL runs on pull requests. Publishing those results to the Security tab needs code scanning enabled on the repository. Until then the workflow keeps the analysis and does not upload it.
