<div align="center">

# SiteDeck

**Turn any website into a personal app.**

A local-first library, launcher and viewer for the web apps you use every day.
No account, no server, no tracking — and it installs to your iPhone Home Screen.

[![CI and Deploy](https://github.com/ayembiboaz-collab/Music-player/actions/workflows/deploy.yml/badge.svg)](https://github.com/ayembiboaz-collab/Music-player/actions/workflows/deploy.yml)

</div>

---

![SiteDeck library on desktop](docs/screenshots/library-desktop.jpg)

| iPhone (dark) | Add a website | Settings (dark) |
|---|---|---|
| ![iPhone library](docs/screenshots/library-iphone-dark.jpg) | ![Add website dialog](docs/screenshots/add-website.jpg) | ![Settings](docs/screenshots/settings-dark.jpg) |

---

## What it does

- **Add any website** by URL. SiteDeck validates it, normalises it, finds the icon
  and suggests a name — you can change everything.
- **A real library**: large/compact grids, list, grouped-by-collection, search,
  four sort modes, drag-to-rearrange, favourites, recently opened, collections.
- **Per-app identity**: custom name, favicon/upload/emoji/initials icon, 12
  gradients, accent colour, description, notes.
- **A focused viewer** that frames the site when it allows it, explains plainly
  when it doesn't, remembers the outcome per app, and always offers a way out.
- **Per-app behaviour**: open embedded or externally, page zoom, keep-screen-awake,
  strict privacy sandbox (no cookies in the frame).
- **Local-first data**: IndexedDB, versioned JSON export/import with per-record
  validation, merge or replace.
- **A proper PWA**: manifest, icons, offline app shell, prompt-based updates,
  install guide, safe-area aware iPhone layout.
- **Polished UI**: a Liquid-Glass design system (tokens, light/dark, six accent
  palettes), Radix primitives, Motion animations, reduced-motion support.

Honest by design: no fake ad blocking, no fake lock-screen controls, no pretend
session isolation. See [`docs/FEATURE-COMPATIBILITY.md`](docs/FEATURE-COMPATIBILITY.md).

## Technology

React 19 · TypeScript (strict) · Vite 8 · Tailwind CSS v4 · Radix UI · Motion ·
Lucide · Zustand · IndexedDB (`idb`) · Zod · React Hook Form · vite-plugin-pwa /
Workbox · Vitest + Testing Library · Playwright · ESLint 10.

Design-system decisions and the data model are documented in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Getting started

```bash
npm ci          # install exact, locked dependencies
npm run dev     # http://localhost:5173
```

Node 22+ is required (an `.nvmrc` is included).

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server (no service worker) |
| `npm run build` | Type-check, then production build to `dist/` |
| `npm run preview` | Serve the production build, service worker included |
| `npm run typecheck` | `tsc -b` (strict) |
| `npm run lint` | ESLint over the whole project |
| `npm run test` | Vitest: unit, component and integration |
| `npm run test:coverage` | Vitest with coverage |
| `npm run test:e2e` | Playwright (needs `npx playwright install`) |
| `npm run icons:build` | Regenerate PWA icons from the built-in renderer |
| `npm run verify` | typecheck → lint → test → build |

## Publishing to GitHub Pages

1. Push this repository to GitHub.
2. **Settings → Pages → Source: GitHub Actions.**
3. Push to `main`. The workflow runs typecheck → lint → tests → build and
   deploys automatically.

Project pages are served from `https://<user>.github.io/<repo>/`; the base path is
derived from the repository name, so assets, manifest scope and the service worker
all resolve correctly. Details, custom-domain notes and rollback:
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Install on iPhone

1. Open your published address in **Safari**.
2. **Share** → **Add to Home Screen**.
3. Enable **Open as Web App** (iOS 17+), then **Add**.

Full instructions and desktop/Android equivalents: [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md).

## Testing

`npm run test` runs 139 tests across unit, validation, storage, component and
full-journey integration suites. Six Playwright specs additionally drive the real
production build in Chromium — install browsers once with
`npx playwright install --with-deps chromium`, then `npm run test:e2e`.

Current status, coverage by requirement, and the reason the Playwright suite cannot
run in the network-restricted build sandbox are documented in
[`docs/TESTING.md`](docs/TESTING.md).

## Documentation

| Document | Contents |
|---|---|
| [`docs/COMPETITOR-RESEARCH.md`](docs/COMPETITOR-RESEARCH.md) | Market research, comparison matrix, sources |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Structure, decisions, data model, error handling |
| [`docs/FEATURE-COMPATIBILITY.md`](docs/FEATURE-COMPATIBILITY.md) | Every advanced feature, classified by platform reality |
| [`docs/NATIVE-IOS-ROADMAP.md`](docs/NATIVE-IOS-ROADMAP.md) | How a SwiftUI/WKWebView companion would be built |
| [`docs/TESTING.md`](docs/TESTING.md) | Test suites, coverage, known warnings |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Pages workflow, base path, verification |
| [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md) | Day-to-day use, shortcuts, backups |

## Known limitations

- Sites that send `X-Frame-Options` / CSP `frame-ancestors` cannot be embedded.
  SiteDeck detects this and offers an external open; it never bypasses the header.
- A web app cannot read a cross-origin frame's history, audio or media session, so
  there are no back/forward, background-audio or lock-screen controls for framed
  sites. Native iOS would be required — see the roadmap.
- Duplicate entries share the browser cookie jar; no separate sessions.
- No ad blocking, no multi-device sync, no push notifications.
- Offline support covers the application shell, not third-party content.
- Clearing browser data removes the library: export a backup regularly.

## Privacy

No accounts, no analytics, no third-party SDKs, no server. The library never leaves
the device unless you export it. Site icons are fetched directly from the website;
an optional fallback icon service (off by default) sends only the domain.

## Licence

MIT — see [`LICENSE`](LICENSE). SiteDeck is an original work; no competitor code,
logos or branded assets were copied. Product names mentioned in the research
document belong to their owners and are used only for identification.
