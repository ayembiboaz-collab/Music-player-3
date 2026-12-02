# Feature compatibility

Every advanced capability, classified by what the **web platform** actually
allows. `✅ Fully implemented` means it works in SiteDeck today;
`◐ Partial / site-dependent` means it works only in some conditions;
`✗ Not possible in a PWA` means it needs native code.

| Feature | Status | Detail |
|---|---|---|
| Add any website by URL | ✅ | `http`/`https` only, normalised, credentials rejected. |
| Automatic name suggestion | ✅ | Derived from the hostname (no hardcoded brand list). |
| Website title detection | ◐ | Only when the site sends CORS headers; otherwise the hostname is used. |
| Favicon detection | ✅ | `/apple-touch-icon.png` → `/apple-touch-icon-precomposed.png` → `/favicon.ico`, loaded same-origin, no third party. |
| Optional icon service | ✅ | Opt-in in Settings → Privacy; sends only the domain to DuckDuckGo/Google. |
| Custom icon upload | ✅ | Downscaled to 256 px PNG in-browser, stored as a data URL. |
| Custom icon (emoji / initials / gradient) | ✅ | 12 gradients, 24 emoji, initials derived from the name. |
| Multiple entries for one site | ✅ | Different name/icon/launch URL/preferences. |
| Independent login sessions per entry | ✗ | Requires separate native data stores. Duplicates share the browser cookie jar — stated in the UI. |
| Embedded website viewer | ◐ | Works when the site permits framing. |
| Handling `X-Frame-Options` / CSP `frame-ancestors` | ✅ (handled, not bypassed) | 9 s watchdog, blank-document check, "blank page?" hint when a load finishes instantly, one-tap external open; outcome remembered per app. SiteDeck never attempts to bypass security headers. |
| In-frame back / forward | ✗ | A cross-origin frame's history is unreadable. The viewer offers back-to-library and reload instead of fake controls. |
| Reload the embedded site | ✅ | Remounts the frame. |
| Open in a new tab | ✅ | `window.open` with `noopener,noreferrer`. |
| Strict privacy sandbox per app | ✅ | Drops `allow-same-origin`; cookies/storage unavailable inside the frame (breaks sign-in). |
| Page zoom per app | ✅ | CSS transform on the frame. |
| Keep screen awake | ◐ | Screen Wake Lock API, feature-detected (works on Chromium/Android and recent Safari; older iOS lacks it). |
| Fullscreen viewer | ◐ | Fullscreen API where exposed; not available on iPhone Safari (no fullscreen element support), documented in the UI. |
| Background audio of a framed site | ✗ | The wrapper cannot access the frame's audio element. The site's own Media Session may still appear in the OS — that is the browser's doing, not SiteDeck's. |
| Lock Screen / Control Centre controls | ✗ | Native-only (see the iOS roadmap). |
| Picture in Picture of a framed video | ◐ | Depends on the site and browser; the frame is granted `picture-in-picture` permission. |
| Ad / tracker blocking of framed sites | ✗ | A web app cannot install a network filter for other origins. No toggle is shown. |
| Request interception / custom headers | ✗ | Impossible for cross-origin frames. |
| Offline application shell | ✅ | Workbox precache, update prompt, safe reload. |
| Offline browsing of third-party sites | ✗ | Their content is not ours to cache. Documented in Settings → Storage. |
| Install to Home Screen (iOS) | ◐ | Manual via Share → Add to Home Screen; step-by-step guide in-app. |
| Install prompt (Chromium) | ✅ | `beforeinstallprompt` captured and offered in the guide. |
| Standalone / display-mode detection | ✅ | `display-mode: standalone` + `navigator.standalone`. |
| Home Screen widgets | ✗ | Native-only. |
| Shortcuts / automation integration | ✗ | Native-only. |
| Import / export backup | ✅ | Versioned JSON, per-record validation, merge or replace. |
| Password / cookie backup | ✗ by design | SiteDeck never stores credentials, so there is nothing to export. |
| Multi-device sync | ✗ by design | No server. Export a file and import it on the other device. |
| Push notifications | ✗ | Not implemented; would require a server for Web Push. |
| Badging | ✗ | Not applicable — no unread state. |
| System-wide content blocking | ✗ | Native-only. |
| Launch at login / background refresh | ✗ | Not available to web apps. |

## Platform notes that affect the feature set

- **iOS**: no `beforeinstallprompt`; separate storage per Home Screen web app;
  cookies copied from Safari once at install; no background sync; fullscreen API
  not exposed on iPhone. EU behaviour has changed repeatedly since the DMA.
- **Safari**: third-party cookie restrictions can break sign-in *inside a frame*
  even when the site itself allows framing. The fallback is "open in browser".
- **Chromium**: the most permissive environment for embedded viewing and install
  prompts; frame-blocked pages are common on large consumer sites regardless.
- **Firefox**: tracking protection may block third-party frames more aggressively.

## What would require native iOS (summary)

Separate cookie stores per app, background audio with Now Playing metadata,
Lock Screen/Control Centre controls, reliable PiP, content blocking, widgets,
Shortcuts intents, and true per-app process isolation. See
[`NATIVE-IOS-ROADMAP.md`](./NATIVE-IOS-ROADMAP.md).
