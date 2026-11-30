# Sabil

A community map of places to pray — free, ad-free, no tracking.
FR « Sabil — une halte pour la prière » · TR "Sabil — namaz için bir mola" · EN "Sabil — a stop for prayer"

All requirements live in [`SPEC.md`](SPEC.md). Working rules for contributors and AI agents: [`CLAUDE.md`](CLAUDE.md).

## Stack

Next.js (App Router, **static export**) · TypeScript strict · Tailwind CSS + shadcn/ui · next-intl (fr/tr/en) · Supabase (PostgreSQL + PostGIS) · Vitest · Playwright. Hosted on Cloudflare Pages (free plan).

## Requirements

- Node.js ≥ 24 (see `.nvmrc`)
- pnpm (`npm install -g pnpm`)
- Docker Desktop — only for the local Supabase stack

## Getting started

```bash
pnpm install
cp .env.example .env.local
pnpm dev               # http://localhost:3000 → redirects to /fr, /tr or /en
```

## Commands

| Command                             | What it does                                                                     |
| ----------------------------------- | -------------------------------------------------------------------------------- |
| `pnpm dev`                          | Dev server                                                                       |
| `pnpm build`                        | Static export to `out/`                                                          |
| `pnpm start`                        | Serves `out/` like Cloudflare Pages would (port 3000)                            |
| `pnpm lint`                         | ESLint (also blocks hard-coded UI text in JSX)                                   |
| `pnpm typecheck`                    | Generates route types, then `tsc --noEmit`                                       |
| `pnpm format` / `pnpm format:check` | Prettier                                                                         |
| `pnpm test`                         | Unit tests (Vitest)                                                              |
| `pnpm test:e2e`                     | End-to-end tests (Playwright, desktop + mobile), against the built static export |
| `pnpm supabase start`               | Local Supabase stack (needs Docker)                                              |
| `pnpm supabase db reset`            | Re-applies migrations + seed data                                                |
| `pnpm supabase stop`                | Stops the local stack                                                            |

First-time Playwright setup: `pnpm exec playwright install chromium`.

Before every commit: `pnpm lint && pnpm typecheck && pnpm test`.

## Project layout

```
messages/{fr,tr,en}.json   all UI text (the three files must have identical keys — tested)
src/app/[locale]/          localized pages (statically generated per locale)
src/app/page.tsx           "/" — picks the language in the browser, then redirects
src/i18n/                  next-intl routing and request config
src/lib/                   shared logic (+ *.test.ts next to it)
src/components/ui/         shadcn/ui components
supabase/                  local Supabase config; migrations go in supabase/migrations/
scripts/serve-out.mjs      tiny static server for out/
tests/unit, tests/e2e      Vitest and Playwright tests
```

## Supabase free plan note

Free Supabase projects pause after 7 days without activity. To resume one: Supabase dashboard → your project → **Restore project**. The nightly build (added in phase 7) keeps the project active.
