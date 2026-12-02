# Testing

## What runs, and what actually ran

| Suite | Command | Status in this repository |
|---|---|---|
| Type check (strict) | `npm run typecheck` | ✅ passes |
| Lint (ESLint 10 + typescript-eslint + react-hooks) | `npm run lint` | ✅ passes, 2 documented warnings |
| Unit + component + integration (Vitest, jsdom) | `npm run test` | ✅ **139 tests / 11 files pass** |
| Production build | `npm run build` | ✅ passes (`tsc -b && vite build`) |
| Playwright end-to-end (real Chromium, production build) | `npm run test:e2e` | ✅ **6/6 pass** (see note below) |

### How the end-to-end suite was run without Playwright's browser download

The build sandbox can reach the npm registry but **not** `cdn.playwright.dev`, so
`npx playwright install` cannot fetch a browser. Playwright does not need its own
build — it drives any Chromium over CDP — so the suite was run against a Chromium
binary obtained from npm (`@sparticuz/chromium`, extracted to `/tmp/chromium`)
with `playwright.config.ts`'s `PW_EXECUTABLE_PATH` escape hatch:

```bash
LD_LIBRARY_PATH=/tmp/al2023x/lib \
PW_EXECUTABLE_PATH=/tmp/chromium \
  npx playwright test --project=desktop-chromium
# → 6 passed
```

The tests run against `vite preview`, i.e. the real production bundle with the
service worker. On a normal machine or in CI, plain `npx playwright install
--with-deps chromium` is all that is needed and `PW_EXECUTABLE_PATH` stays unset.

Video recording needs FFmpeg, which Playwright installs alongside its browsers; in
the sandbox (no FFmpeg) video was disabled while debugging. It is enabled in the
configuration and in CI.

The GitHub Actions `e2e` job runs the same suite on every push and pull request and
publishes the HTML report. It has been observed **green in CI** (job
`Playwright (advisory)`, run 46668040609) as well as locally. It remains
`continue-on-error: true` until it has also been green against a real GitHub Pages
deployment — a Pages base path is the one environment still unverified — at which
point that flag can be removed to make it blocking.

## Coverage by requirement

| Requirement area | Where it is tested |
|---|---|
| URL validation & normalisation | `src/lib/url.test.ts` (schemes, credentials, IDN, IPs, long input, normalisation) |
| Website creation / editing / deletion | `src/lib/library.test.ts`, `src/storage/repository.test.ts` |
| Favourites, collections, sorting, searching | `src/lib/library.test.ts` |
| Import / export / validation | `src/storage/backup.test.ts` (malformed records, dangerous URLs, icon sanitising, duplicate ids, merge vs replace) |
| Local persistence | `src/storage/repository.test.ts` (fake-indexeddb), `src/app.test.tsx` (reload) |
| Dashboard, cards, empty states | `src/features/library/LibraryPage.test.tsx`, `WebsiteCard.test.tsx` |
| Add / edit dialogs | `src/app.test.tsx` (full wizard), `LibraryPage.test.tsx` |
| Settings (every section) | `src/features/settings/SettingsPage.test.tsx` |
| Viewer: framing, strict sandbox, blocked fallback, external mode, missing app | `src/features/viewer/ViewerPage.test.tsx` |
| Viewer: a frame that never renders is explained, hint is dismissible | `e2e/app.spec.ts` (real browser, discard port) |
| Icons (sanitising, fallbacks, emoji, bytes) | `src/components/WebsiteIcon.test.tsx`, `src/lib/icons.test.ts` |
| Large library (120 apps) performance | `src/app.test.tsx` |
| Complete user journey (onboard → add → search → favourite → edit → reload → export → import → delete) | `src/app.test.tsx` (jsdom) and `e2e/app.spec.ts` (Chromium) |
| Generated tile colours are derived per app and accents agree | `src/lib/library.test.ts`, `src/app.test.tsx` |
| Responsive layouts / keyboard / palette (real browser) | `e2e/app.spec.ts` |

## Test environment notes

- `vitest.setup.ts` installs `fake-indexeddb`, `@testing-library/jest-dom` and
  stubs the few browser APIs jsdom lacks (`matchMedia`, `ResizeObserver`,
  `scrollIntoView`, pointer capture).
- Network lookups are mocked (`vi.mock('@/lib/siteInfo')`) so the suite is
  hermetic and fast.
- `src/test-utils.tsx` provides `renderWithShell` (router + providers + shell
  outlet context), `renderPlain`, `resetStore` and `resetDatabase`.

## Running everything locally

```bash
npm ci
npm run typecheck
npm run lint
npm run test            # unit + component + integration
npm run build

# Optional, needs browser binaries:
npx playwright install --with-deps chromium
npm run test:e2e
```

## Dependency security

`npm audit --omit=dev` → **0 vulnerabilities**.

`npm audit` reports 4 *dev-only* moderate advisories in the Workbox build
toolchain (`workbox-build → glob → minimatch`, a ReDoS in glob-pattern parsing).
It never ships to users — Workbox runs at build time only, and SiteDeck's glob
patterns are static. `npm audit fix --force` would downgrade
`vite-plugin-pwa` to 1.1.0, i.e. trade a build-time advisory for older, less
maintained tooling. The CI workflow therefore gates on
`npm audit --omit=dev --audit-level=high` and this decision is recorded here
rather than hidden.

## Code-quality warnings we accept

1. `react-hooks/incompatible-library` in `WebsiteFormDialog` — React Compiler
   cannot memoise React Hook Form's `watch()`; the component is intentionally
   skipped by the compiler and works correctly.
2. `react-refresh/only-export-components` on `ui/Toast.tsx` — the provider and its
   hook live together by design; Fast Refresh reloads the whole module instead of
   patching it.
