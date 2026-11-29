# Living Tabletop World — the offline table

Play a campaign at one table in one room, with no internet, server or account: the DM's book (the
whole campaign as a book in its own style), the TV (a second screen of the DM's device showing what
the DM sends), dice for the DM alone or for everyone on the TV, and a player's card with dice on the
player's phone. 53 campaigns ship as book packs (`.ltwbook`); "The Lighthouse Between the Winds" is
the starter book inside the app.

The online product (server, accounts, live sessions, the workshop and AI, the deployment) was
removed in offline Stage 1270 (2026-11-29, ADR `docs/adr/0076-offline-table.md`); it is in git
history up to `194ca2ae`.

Agents: start with [`docs/AI_CONTEXT_MAP.md`](docs/AI_CONTEXT_MAP.md) and the nearest `AGENTS.md`.

## Prerequisites

- Node.js 24 or newer (`.node-version` pins 24 for CI)
- pnpm 11 (`packageManager` in `package.json`; `corepack enable`)

## Getting started

```bash
pnpm install --frozen-lockfile
pnpm run dev:table        # the starter book's pack, then the client on Vite's dev server
```

Other commands:

| Command | What it does |
|---|---|
| `pnpm run table:packs` | builds every library book's pack into `apps/table/packs-out/` (`-- --books a,b` for some) |
| `pnpm run table:build` | the static client in `apps/table/dist/` (any static host; works offline after the first open) |
| `pnpm run test` | unit tests |
| `pnpm run test:table` | browser journeys in Chromium and WebKit on an iPad (build the packs and the client first) |
| `pnpm run validate` | format, lint, types, context budget, unit tests, build, journeys |
| `pnpm run validate:ci-local` | the CI workflow's steps in sequence |
| `pnpm run campaigns:text` | the campaign text audit (`scripts/campaign-text/`) |

## Layout

- `apps/table` — the client (TypeScript and Vite, no framework); `apps/ios`, `apps/android` — the
  native shells LTW DM and LTW Player; `apps/native-shim` — what both shells inject.
- `packages/dice`, `packages/sound` — the 3D dice and their sound.
- `scripts/table-packs` — turns the repository's books into packs.
- `campaigns/`, `fixtures/campaign-library/` — the books' data and pictures.
- `docs/`, `work-orders/`, `reports/`, `reviews/` — plans, scopes, reports, the owner's words.
