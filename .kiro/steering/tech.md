---
inclusion: always
---

# Tech

- Vite 8, React 19, TypeScript 5.9 (strict). Hash routing (`src/router.ts`), so it runs on any static host.
- No backend for data. Everything persists in the browser: `localStorage` keys prefixed `kindly.*` (kept from the
  project's old name so saved data carries over) and IndexedDB `kindly-assets` for images.
- Optional AI proxy in `server/ai.mjs` (OpenAI-compatible). Keys stay server-side, in `.env`. On static hosting the
  app detects that the proxy is missing and falls back to labelled rule-based helpers.
- Deployed to GitHub Pages by `.github/workflows/deploy.yml`. `vite.config.ts` uses `base: './'`.

## Commands
- `npm run dev`: dev server with the AI proxy.
- `npm run build`: `tsc --noEmit` then `vite build`.
- `npm run test:e2e` (or `node tests/e2e/run.mjs [name]`): starts Vite on a free port and runs every Playwright
  suite in `tests/e2e/`. Suites print `PASS` and `FAIL` lines; the runner totals them.

## Conventions
- All social data goes through `src/community.tsx` (`useCommunity`); app data through `src/store.tsx` (`useApp`).
- New stored fields get defaults in a `normalize*` function, so older saves keep working.
- Every test context sets `kindly.entrance.v1` so the doorway animation doesn't block it.
- After every task: build, run every suite, commit the feature and its tests separately, push.
- Never use destructive git commands (`reset --hard`, `checkout --`, `clean`, force push).
