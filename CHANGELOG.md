# Changelog

Notable changes to Tournure. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Choice of the AI model per account, among Anthropic, OpenAI, Google Gemini, Mistral and OpenAI-compatible endpoints. Migration `0021_modele_ia.sql`.
- Public MIT tree, without the private git history.
- Local design tokens and open-license fonts (Plus Jakarta Sans, Syne, Space Mono, Newsreader).
- French and English interface via next-intl, plus a per-site article language.
- English article prompts and Flesch reading ease. French articles keep Kandel–Moles.
- Governance files, CI (lint, typecheck, test, build), CodeQL and secret scanning.
- `docs/SYNC.md` and `scripts/export-open.sh` for the next export from the private working tree.
- Local Supabase configuration (`supabase/config.toml`) and documented `AI_DEMO_MODE=1` option to try the app without AI keys.

### Changed

- Licence is MIT. Copyright (c) 2026 THATMUCH / Thomas Millet.
- Crawler identity is an environment variable.
- Samples in tests use `example.com`.
- Self-hosted instances are unlimited by default, with optional environment-based monthly limits (`MONTHLY_ARTICLES_LIMIT`, `MONTHLY_IMAGES_LIMIT`, `MONTHLY_ANALYSES_LIMIT`, `MAX_SITES`) via migration `0022_open_source_illimite.sql`.

### Removed

- Stripe dependency, billing routes (`/api/stripe/*`, `/api/abonnement/*`), `/abonnement` page, and paid plan paywalls (inline images and social posts are enabled for all deployments).

### Fixed

- Preserve a freshly streamed draft in `/articles/nouveau` when the last credit is spent instead of replacing it on refresh.
- Keep local PKCE auth redirects on the active browser host and avoid top-right overlap with the locale/theme controls.
- Skip CodeQL SARIF upload on private repositories without GitHub Advanced Security.

## [0.1.0] - 2026-12-01

First public release of the application that was previously private.
