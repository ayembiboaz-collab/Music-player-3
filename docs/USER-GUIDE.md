# Using SiteDeck

## First run

SiteDeck opens with a three-step introduction: what it does, how you want it to
look, and how to install it. Nothing is created until you add your first website.
There is no account, no email and no sign-in.

## Adding a website

1. Tap **Add website** (the "+" in the phone nav, the button in the sidebar on
   desktop, or `⌘N` / `Ctrl+N`).
2. Paste any address — `open.spotify.com` is enough, `https://` is added for you.
   Only `http` and `https` are accepted; credentials embedded in a URL are refused.
3. SiteDeck looks up the site's icon and, if the site allows it, its title.
   Many sites block this, in which case a name is derived from the domain — you can
   change both.
4. Choose an icon: the site's own favicon, initials, an emoji or your own image
   (downscaled to 256 px), plus a background gradient and an accent colour.
5. Optional: description, launch URL, collections, opening behaviour, strict
   privacy, keep-awake, page zoom, private notes.
6. **Add to library.** It appears immediately and survives a reload.

You can add the same website more than once — for example "Spotify Work" and
"Spotify Personal". They share the browser's cookie jar, so signing in to one signs
in to the other; that limitation is stated in the app rather than hidden.

## Opening an app

- **Embedded viewer** — SiteDeck frames the site with its own toolbar: back to the
  library, reload, open in a new tab, fullscreen (where supported) and a menu with
  per-app options.
- **Blank or blocked sites** — some sites refuse to be framed, and an offline network
  looks the same. SiteDeck shows a "blank page?" hint with an "Open in browser" button
  (dismissible), explains the frame-ancestors rule when the frame never loads at all,
  and can remember to always open that app externally.
- **Always external** — set per app if you prefer a real browser tab.

## Organising

- **Search** (`/` focuses it on desktop): matches names, domains, descriptions,
  notes and collections.
- **Sort**: manual, A→Z, recently used, recently added.
- **Layout**: large grid, compact grid, list, or grouped by collection.
- **Collections**: Settings → Library (or the "New" chip). Drag apps between them by
  editing an app, or drag cards to reorder the library when sorting is manual.
- **Favourites**: star from any card's menu; the favourites shelf pins them to the
  top. Long-press a card on a phone, or right-click on desktop, for the same menu.

## Desktop shortcuts

| Shortcut | Action |
|---|---|
| `⌘K` / `Ctrl+K` | Command palette (apps + actions) |
| `⌘N` / `Ctrl+N` | Add a website |
| `/` | Focus search |
| `Esc` | Close a dialog / leave the viewer |

## Privacy

- Everything is stored in this browser's IndexedDB. There is no server, no
  analytics and no tracking.
- SiteDeck never asks for a website's password. Sign in inside the site's own page.
- Launch history can be turned off or cleared (Settings → Privacy).
- Exports contain your library only — never credentials, cookies or history.

## Backups

Settings → Storage → **Export backup** writes a single JSON file. Import offers
*merge* (keep what you have, add new apps) or *replace*. Import validates every
record and reports anything it skipped.

Take a backup before clearing browser data, changing devices, or using private
browsing — private windows discard everything when closed.

## Installing on iPhone

1. Open the published SiteDeck address in **Safari**.
2. Tap **Share** (the square with an arrow).
3. Choose **Add to Home Screen**.
4. Turn on **Open as Web App** if offered (iOS 17+), then **Add**.
5. Launch from the Home Screen: no Safari toolbars, its own icon, and its own
   separate storage from Safari.

The same guide is built into the app (About → Home Screen install guide), and it
adapts to whether you are on iOS, another platform, or already installed.

## Installing on desktop / Android

Use the install button in the address bar (Chrome, Edge, Brave) or the browser
menu → "Install SiteDeck". It opens in its own window with offline support for the
app shell.

## Known limitations, plainly

- Many popular sites cannot be embedded (their servers forbid framing). You get an
  explanation and a one-tap external open — never a blank screen.
- SiteDeck cannot control a framed site's back/forward history, audio or lock-screen
  controls; only the website itself or a native app can.
- There is no ad blocking and no multi-device sync.
- Offline mode covers the app shell — not the websites you open.
- Clearing site data in the browser removes the library. Keep a backup.
