# Architecture

SiteDeck is a local-first React PWA. There is no server, no account and no
synchronisation: the browser is the backend.

```
┌─────────────────────────────────────────────────────────────────────┐
│ UI (React 19, strict TS)                                            │
│   features/library · features/websites · features/viewer            │
│   features/collections · features/settings · features/onboarding    │
├─────────────────────────────────────────────────────────────────────┤
│ components/ui — design-system primitives (Radix + Tailwind tokens)  │
├─────────────────────────────────────────────────────────────────────┤
│ store/useLibraryStore (Zustand) — single in-memory projection       │
│   optimistic mutations → write-through to IndexedDB                 │
├─────────────────────────────────────────────────────────────────────┤
│ lib/ — pure domain logic (URLs, ordering, search, icons, backups)   │
│ storage/ — repository, schema validation, import/export             │
├─────────────────────────────────────────────────────────────────────┤
│ IndexedDB (idb)   ·   Service worker (Workbox, app shell only)      │
└─────────────────────────────────────────────────────────────────────┘
```

## Key decisions

### Local-first with IndexedDB, not localStorage
Websites, collections, icons (as data URLs) and preferences form a real dataset:
structured records, indexes and multi-megabyte icon payloads. `localStorage` is
synchronous, string-only and 5 MB. IndexedDB gives us transactions, indexes
(`by-order`, `by-updated`) and room to grow. `idb` wraps it in promises without a
framework.

IndexedDB is the **source of truth**; the Zustand store is an in-memory projection
loaded once at boot. Mutations update state immediately (instant UI) and then
write through. A failed write surfaces as a toast, and the user's action is never
silently discarded.

### A single validation boundary
`parseWebsiteUrl` is the only way a URL enters the app — typed, pasted, imported
or restored from storage. It accepts `http`/`https` only, rejects embedded
credentials, normalises the host and rejects over-long input. Zod schemas
(`src/types/schemas.ts`) validate every record on the way into IndexedDB and on
the way out of a backup file, so a corrupt or hostile JSON file cannot put a
`javascript:` URL or an HTML data URL into an `<img src>`.

### One modal primitive, two platforms
`components/ui/Dialog.tsx` renders a bottom sheet below 640 px and a centred
glass panel above it, using the same DOM and CSS-only motion (`transform`
keyframes compose with Tailwind's `translate` property, so centring is not
broken). Radix supplies focus trapping, `aria-modal`, escape handling and
`onInteractOutside`. One implementation, both form factors.

### Design tokens instead of ad-hoc styling
`src/index.css` defines colour, radius, shadow, easing and font tokens, plus a
`@theme inline` block that maps runtime CSS variables into Tailwind utilities
(`bg-surface`, `text-ink-muted`, `ring-accent`). Themes (light/dark) and the six
accent palettes are CSS variables on `<html>`, so switching is instant and no
component needs theme-aware code. Glass is three reusable classes (`glass`,
`glass-strong`, `glass-subtle`) plus `glass-interactive` for lift/press.

### Routing: HashRouter on purpose
GitHub Pages serves static files with no rewrite rules, and an installed iOS web
app launches at `start_url` with no server available to map deep paths. A hash
router makes every route addressable (`#/settings/privacy`, `#/app/:id`) without a
404 fallback hack. Manifest shortcuts (`#/library?add=1`) work identically in a
tab and in standalone mode.

### Viewer honesty
A web page cannot read or control a cross-origin iframe: no history, no reload, no
media control, and `frame-ancestors` may block it entirely. The viewer therefore:

1. frames the site with an explicit `sandbox` list (no `allow-top-navigation`),
2. starts a 9 s watchdog; if the frame never fires `load`, shows an explainer,
3. reads the one signal that is readable — an accessible, empty `about:blank`
   document — and treats that as a refusal,
4. because a rejection can also arrive as an instant `load` on an opaque frame
   (unreadable by design), raises a dismissible "blank page?" bar whenever a load
   completes in under 500 ms, instead of pretending to detect it,
5. always exposes "open in browser", with or without the bar,
6. records the outcome per app (`framed` / `blocked`) and uses it next launch,
7. offers a real, documented privacy trade-off: "strict sandbox" drops
   `allow-same-origin`, which blocks cookies inside the frame and breaks sign-in.

### PWA lifecycle under our control
`vite-plugin-pwa` generates the Workbox service worker, but registration is
hand-written (`src/services/pwa.ts`) with `registerType: 'prompt'`. The shell is
precached; nothing from third-party websites is cached. When a new worker waits, a
glass banner offers "Reload"; accepting posts `SKIP_WAITING` and reloads on
`controllerchange`, so users cannot get stuck on a stale build.

### Boot without a flash
Theme and accent are mirrored to two `localStorage` keys purely so the inline
script in `index.html` can paint the correct colours before React mounts. The
authoritative values live in IndexedDB. `useTheme` keeps them in sync and applies
`data-accent` / `data-motion` attributes.

### Performance
- Secondary routes (Settings, Viewer, Onboarding) are `React.lazy` chunks.
- Long-lived vendor chunks (`react`, `motion`) are split so app updates do not
  invalidate them in the service-worker cache.
- Icons are `loading="lazy"`, uploaded icons are downscaled to 256 px PNG once.
- Search, sort and filtering are pure functions over an array; 120 apps render and
  filter in well under a second (covered by a test).
- Zustand selectors keep re-renders local; the ambient background is
  `pointer-events-none` and compositor-only.

## Directory map

```
src/
  app pieces     App.tsx, main.tsx, components/AppShell.tsx, Navigation.tsx
  components/ui  Button, Input, Dialog, Menu, Select, Switch, Toast, Misc
  features/      library · websites · viewer · collections · settings · onboarding
  hooks/         useTheme, useMediaQuery, useWakeLock, useLongPress, useInstallPrompt
  lib/           url, library, icons, siteInfo, colors, format, platform
  storage/       db, repository, backup
  store/         useLibraryStore
  types/         domain types + Zod schemas
  index.css      design tokens and primitives
```

## Data model (short form)

`WebsiteEntry` — id, name, url, optional launchUrl, description, icon
(`favicon | upload | letter | emoji` + gradient), accent, favourite,
collectionIds, order, timestamps, openCount, preferences (openMode, last
embed outcome, strict sandbox, keep awake, zoom, notes).

`Collection` — id, name, emoji, colour, order, timestamps.

`Settings` — theme, accent, icon shape, layout, sort, default open mode, recents,
collections, history, motion, favicon source, confirm-delete, density, onboarding
and backup timestamps.

Database version 1, with an `upgrade()` switch ready for future migrations.
`CURRENT_SCHEMA_VERSION` travels with exported backups.

## Error handling

- `ErrorBoundary` at the root renders a recovery panel instead of a white screen.
- Storage failures never throw away an action: they become `persistError` → toast.
- Import validates record-by-record and reports what was skipped.
- The viewer has four states (loading, framed, blocked, external) and a fallback
  for a deleted entry.
- Unknown routes redirect to the library.
