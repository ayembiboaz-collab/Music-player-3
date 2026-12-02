# Competitor Research — website wrappers, web-app launchers and PWAs

**Research date:** 1 December 2026
**Researcher:** SiteDeck engineering
**Purpose:** understand the market before designing the product, so the feature set
is grounded in what actually exists rather than guesswork.

> **How to read this document.** Every capability listed below was taken from the
> vendor's own website, App Store listing, public repository or a public
> discussion thread at the time of writing — the URLs are given so any claim can
> be re-checked. Where a product could not be verified, it is explicitly marked
> *unverified* instead of being described from memory. Statements about what a
> browser can or cannot do come from the platform documentation listed at the end.

---

## 1. Products reviewed

### 1.1 anyPWA — Apple App Store (iPhone, iPad, Apple silicon Mac)

**What it is.** A native SwiftUI app that runs websites through WebKit and opens
them full-screen, without browser chrome. It is the closest well-documented
competitor to SiteDeck's product intent, and it is explicitly *not* a general
browser: the developer describes it as "a browser built around running websites
as standalone apps".

**Verified capabilities**
- Fullscreen website viewing with controls hidden until invoked.
- Built-in ad blocking driven by automatically updated community filter lists,
  switchable per website (including video/audio ads on YouTube, YouTube Music and
  Spotify).
- Background audio and playback with the screen locked; Picture in Picture;
  Lock Screen and Control Centre play/pause (the latter grouped under an optional
  "Media Controls" purchase).
- **Separate cookies and storage per saved web app**, so the same site can be
  added twice and stay signed in to two accounts.
- iPad: multiple windows side by side; Mac (Apple silicon): native tabs named
  after the saved entries.
- Home Screen widgets (single app, pair, favourites grid), layouts, and a
  Shortcuts-based helper (iOS 18+) to create a separate Home Screen icon with the
  website's own name and image.
- Per-website text size and page zoom; audio-only mode, video quality and
  separate Wi-Fi/cellular/background preference profiles (paid).
- Version history shows iterative polish: larger touch targets, background colour
  matching for websites, explicit Cancel on delete, recovery when a filter list
  fails to download.

**Weaknesses / limits (as observed, not assumed)**
- Commercial model restricts the product: one website free, "Unlimited Websites"
  and "Media Controls" are separate one-time purchases.
- Ad blocking and background playback require a **native** WebKit container; they
  are not reproducible in a pure web app.
- iOS/iPadOS/macOS only — nothing for Android or the open web.

**Design observations worth stealing (conceptually, not visually)**
- A library-first home screen; the website is always one tap away.
- The library card is a *launch affordance*, not a bookmark: name + icon + nothing
  else competing for attention.
- Deleting has an explicit Cancel; destructive actions are reversible or
  confirmed.
- Per-site preferences are surfaced in context (while viewing), not buried in a
  global settings screen.
- Onboarding offers curated examples ("YouTube, YouTube Music, Spotify, other")
  *and* a plain URL field.

**Sources**
- https://anypwa.app/
- https://apps.apple.com/us/app/anypwa/id6812878208
- https://www.reddit.com/r/SideProject/comments/1x2oeqf/anypwa_adfree_youtube_youtube_music_and_spotify/

---

### 1.2 WebNest — UnitVilla (iOS, free)

**What it is.** "All your web apps in one place" — a launcher that turns saved
websites into app-like shortcuts with a fullscreen browser view.

**Verified capabilities (App Store description)**
- Add any website and open it instantly; app-grid layout.
- Automatic favicon detection, with custom icon support.
- Save page state so a site reopens where you left it.
- Dedicated offline fallback page when the network is unavailable.
- Organisation: active apps, trash, quick search.
- Requires iOS 15.1+; 31.5 MB; free; listed as designed for iPad.

**Weaknesses / limits**
- No stated session isolation for duplicate entries, no ad blocking, no
  background media claims.
- On iOS, a "trash" is only meaningful if the app retains data — this is a native
  capability that a PWA can emulate only for its own records, not for the
  websites it opens.
- Very little public documentation or community feedback (single rating at time of
  review), so reliability claims cannot be verified.

**Design observations**
- Simple, icon-first grid; search is part of the primary surface.
- Offline fallback is treated as a first-class screen rather than a browser error.
- "Trash" pattern gives recovery from an accidental delete.

**Sources**
- https://apps.apple.com/us/app/webnest/id6760178634
- https://webnest.ing/

---

### 1.3 Apple's native Safari Home Screen web apps

**What it is.** The platform feature every wrapper on iOS ultimately competes
with: `Add to Home Screen` from Safari creates a standalone WebKit app instance
driven by a web app manifest.

**Verified capabilities and constraints**
- `display: standalone` is supported; the manifest's name, icons, `start_url`,
  `scope` and theme colour are honoured.
- Each Home Screen web app is a **separate app**: its own cookies, storage and
  permissions. Cookies are copied from Safari once at install time (iOS 17.2+);
  localStorage, IndexedDB, Cache API and service workers are *not* shared with
  Safari.
- No `beforeinstallprompt` on iOS — installation is manual through the Share
  menu. Since iOS 26 any site can be added, even without a manifest.
- No background sync, no Web Bluetooth, no automatic install prompt, no true
  fullscreen API; status bar always visible, safe-area insets required.
- EU-specific behaviour around Home Screen web apps has changed more than once
  since the DMA; the behaviour in the user's region should be re-verified at
  deployment time rather than assumed.

**What this means for SiteDeck.** The Home Screen web app *is* the distribution
vehicle for the PWA. SiteDeck therefore has to be excellent at being an installed
web app: safe-area handling, no reliance on `beforeinstallprompt`, own storage,
own navigation controls, and an explicit install guide.

**Sources**
- https://progressivewebapps.com/platforms/ios-safari/
- https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide
- https://salivity.github.io/safari/article/i-os-storage-isolation-safari-vs-home-screen-web-apps

---

### 1.4 "WebApp for iOS" / iOS web-app wrappers (category)

Searches for this category return a mixture of three different things, which is
worth separating:

1. **Swift wrapper templates** — e.g. `xtools-at/iOS-PWA-Wrapper`
   (https://github.com/xtools-at/iOS-PWA-Wrapper, MIT, AppCache-era) and
   `f2er/WebAppWrapper-iOS` (https://github.com/f2er/WebAppWrapper-iOS). These wrap
   *one* web app in a native shell; they are not launchers, and the older ones rely
   on deprecated AppCache or require you to build with Xcode.
2. **Commercial "website → native app" services** — WebViewGold
   (https://www.webviewgold.com/), Wrapely (https://wrapely.com/), Onside
   (https://docs.onside.io/console/wrap-your-site-as-app). They compile a signed
   IPA/APK for a single site, usually with push notifications, offline mode and
   native APIs. They are distribution tooling, not a personal launcher.
3. **Personal launcher apps** — the anyPWA/WebNest category above.

**Relevant risk learned from this group:** a bare wrapper is the most common
App Store rejection under Apple's minimum-functionality rules, e.g. "apps that are
simply web sites bundled as apps" (guideline text quoted on
https://stackoverflow.com/questions/5319459). A future native SiteDeck must add
genuine native value (multiple containers, per-app data stores, content blocking,
Now Playing) rather than being a thin shell.

### 1.5 Beryllium — status: **unverified**

The brief listed "Beryllium" as an iOS website-wrapper product. Searches on
1 December 2026 surfaced (a) a macOS/iOS "Beryllium" device-eligibility flag in
Apple firmware documentation, and (b) an unrelated security-testing product. No
public product page, App Store listing or repository for a *website-wrapper*
called Beryllium could be found. **It is therefore deliberately excluded from the
comparison matrix** rather than described from assumption. If the intended product
is identified later, it should be added here with sources.

### 1.6 Also considered

- **PWABuilder / Capacitor** (packaging ecosystems): PWABuilder generates a Swift
  `WKWebView` project from a manifest; Capacitor exposes native plugins around a
  web build. Both are relevant to the native roadmap, not to the PWA itself.
- **Chrome/Edge "Install app" (`beforeinstallprompt`)**: the desktop/Android
  equivalent of Add to Home Screen, and what SiteDeck's install guide targets on
  non-Apple platforms.

---

## 2. Feature comparison matrix

Legend: ✅ fully available · ◐ partial / conditional · ✗ not offered · n/a not
applicable to that platform.

| Capability | anyPWA (native iOS) | WebNest (native iOS) | Safari Home Screen web app | **SiteDeck (PWA)** |
|---|---|---|---|---|
| Add any website by URL | ✅ | ✅ | ◐ one site per icon | ✅ |
| Own name / icon per entry | ✅ | ✅ | ◐ name only, icon from site | ✅ (name, icon, gradient, emoji, upload) |
| Multiple entries for the same site | ✅ separate cookie stores | ◐ duplicates likely share the WebKit store | ✗ | ✅ (shared session — documented honestly) |
| Separate login sessions per entry | ✅ | ✗ | ✗ | ✗ (web platform limit) |
| Library grid / list / collections | ◐ grid + favourites + widgets | ◐ grid + trash + search | ✗ | ✅ grid (2 sizes), list, grouped-by-collection, collections, search, 4 sort modes, drag reorder |
| Recently opened | ◐ favourites/widgets | ◐ "active apps" | ✗ | ✅ |
| Fullscreen, chrome-free viewing | ✅ | ✅ | ◐ standalone window | ◐ embedded viewer + fullscreen API where available |
| Frames arbitrary sites reliably | ✅ (native webview) | ✅ | n/a | ✗ — `frame-ancestors` blocks many sites (handled with fallback) |
| Ad blocking | ✅ native filter lists | ✗ | ✗ | ✗ (impossible in a PWA; documented) |
| Background audio / lock screen controls | ✅ | ✗ | ◐ site's own Media Session | ✗ for embedded sites (documented) |
| Picture in Picture | ✅ | ✗ | ◐ site-dependent | ◐ site-dependent inside the frame |
| Offline app shell | n/a native | ◐ offline page | ✅ service worker | ✅ service worker + update prompt |
| Data export/import | ◐ not advertised | ✗ | ✗ | ✅ JSON backup with validation |
| Per-site preferences (zoom, notes, sandbox) | ✅ zoom, text size, media profile | ✗ | ✗ | ✅ zoom, open mode, strict sandbox, keep-awake, notes |
| Installable without an App Store | App Store required | App Store required | ✅ | ✅ |
| Account required | ✗ | ✗ | ✗ | ✗ |
| Price | Free tier + one-time IAPs | Free | Free | Free, open source |
| Platforms | iOS/iPadOS/macOS | iOS | Apple platforms | Any modern browser (iOS, iPadOS, Android, desktop) |

---

## 3. What the research changed in our design

1. **The library, not the browser, is the product.** anyPWA and WebNest both lead
   with a grid of apps. SiteDeck leads with the library, and the viewer is a
   route that can always be left in one tap.
2. **Do not fake the browser.** Native competitors can show a "back" button that
   works because they own the webview's history. A web app cannot read a
   cross-origin frame's history. SiteDeck therefore ships *back-to-library*,
   *reload* and *open externally* — every control does exactly what it says.
3. **Learn from the blocked-embed reality.** Because framing is unreliable, the
   viewer must never dead-end. It detects the no-load case, explains it in plain
   language, remembers the outcome per app, and offers "always open in a tab".
4. **Duplicate entries are a first-class feature**, but the session-isolation claim
   is not copied. SiteDeck allows duplicates and says plainly that they share the
   browser's cookie jar.
5. **Per-site preferences in context.** Zoom, privacy mode and notes live on the
   app, reachable from the viewer's menu — matching how native competitors expose
   them while viewing.
6. **Install guidance is part of the product.** Without `beforeinstallprompt` on
   iOS, a well-designed guide is the only reliable installation path, so it is a
   polished sheet rather than a line of text.
7. **Backups matter more in a PWA.** Native apps get iCloud/App Store persistence;
   a PWA's IndexedDB can be evicted. Export/import with validation is therefore a
   primary feature, not an afterthought.

## 4. Features we deliberately did **not** build

| Feature | Why not |
|---|---|
| Ad/tracker blocking for framed sites | A web app cannot install a network filter for other origins. anyPWA does it because it owns a native WebKit process. Adding a toggle that claims otherwise would be dishonest. |
| Background audio + lock-screen control of a third-party site | The wrapper has no access to the framed page's media element. The site's own Media Session may still appear, which we document rather than impersonate. |
| Separate cookie stores per duplicate entry | Requires distinct native data stores (`WKWebsiteDataStore`). Not reachable from a web page. |
| A "browser" with tabs, history, ad-block rules | Not our product. The library + focused viewer is the scope. |
| System-wide / cross-app blocking, widgets, Shortcuts | Native-only capabilities; listed in the iOS roadmap. |

## 5. Sources (all accessed 1 December 2026)

- anyPWA product site — https://anypwa.app/
- anyPWA App Store listing (US) — https://apps.apple.com/us/app/anypwa/id6812878208
- anyPWA developer discussion — https://www.reddit.com/r/SideProject/comments/1x2oeqf/
- WebNest App Store listing — https://apps.apple.com/us/app/webnest/id6760178634
- WebNest product site — https://webnest.ing/
- PWAs on iOS/iPadOS: Home Screen web apps — https://progressivewebapps.com/platforms/ios-safari/
- iOS PWA limitations overview — https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide
- iOS storage isolation between Safari and Home Screen apps — https://salivity.github.io/safari/article/i-os-storage-isolation-safari-vs-home-screen-web-apps
- iOS PWA + Web Push limits — https://muhittincamdali.com/en/blog/ios-pwa-web-push-gercek-sinirlar/
- iOS-PWA-Wrapper (open source) — https://github.com/xtools-at/iOS-PWA-Wrapper
- WebAppWrapper-iOS (open source) — https://github.com/f2er/WebAppWrapper-iOS
- WebViewGold — https://www.webviewgold.com/
- Wrapely — https://wrapely.com/
- Onside PWA wrapper docs — https://docs.onside.io/console/wrap-your-site-as-app
- "Can a website be wrapped in a native container?" (App Store review discussion) — https://stackoverflow.com/questions/5319459

### Research limitations (stated honestly)

- App Store descriptions are marketing copy; capability claims were not verified
  by installing each app.
- Pricing and version numbers change; the figures above reflect the listings on the
  research date.
- Beryllium could not be identified as a website-wrapper product (see §1.5).
- The EU Digital Markets Act has repeatedly changed Home Screen web app behaviour;
  verify region-specific behaviour before relying on it.
