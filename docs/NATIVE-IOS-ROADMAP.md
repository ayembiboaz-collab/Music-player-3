# Native iOS roadmap (SwiftUI + WKWebView)

SiteDeck's web app is the product. This document explains **how a native
companion would be built** and what each capability requires — it does not
pretend a GitHub Pages deployment can produce an `.ipa`.

> Nothing here is implemented. No Swift source is included because untested
> sample code would imply more than it delivers. Everything below is a technical
> plan referencing Apple's public APIs.

## 1. Why a native companion at all

A PWA can manage a library and launch sites, but cannot:

- guarantee an isolated cookie/storage jar per saved app,
- keep audio playing with the screen locked and expose Now Playing metadata,
- intercept network requests for content blocking,
- show Home Screen widgets or respond to Shortcuts,
- control a webview's history or media element.

Each of those maps to a specific Apple API. The table at the end lists them.

## 2. Architecture

```
SiteDeck (SwiftUI)
├── LibraryView              – grid / list, collections, search, drag reorder
├── WebsiteView              – WKWebView container, custom chrome, progress
├── SettingsView             – mirrors the web settings, stored in UserDefaults
├── WebsiteStore (SwiftData) – one record per saved app (shared with the PWA via export)
└── ContainerPool            – one WKWebsiteDataStore per saved app
```

### 2.1 Website containers

- Each saved app gets its **own `WKWebsiteDataStore`** (default or
  non-persistent) held in a pool keyed by the app's UUID.
  `WKWebsiteDataStore(forIdentifier:)` (iOS 17+) creates persistent, named stores,
  which is exactly what "separate accounts for the same site" needs.
- `WKWebViewConfiguration` per store: `allowsInlineMediaPlayback = true`,
  `mediaTypesRequiringUserActionForPlayback = []` for audio, a
  `WKUserContentController` for injected CSS (text size, zoom, hide elements).
- `WKNavigationDelegate` provides real back/forward/reload, progress and error
  states — everything the PWA cannot do.
- The web project's exported JSON is the migration path: import the backup into
  the native app (same schema) and reuse the icons.

### 2.2 Background media and Now Playing

- Configure the `audio` background mode in *Signing & Capabilities*.
- `AVAudioSession` category `.playback`, and
  `MPNowPlayingInfoCenter` + `MPRemoteCommandCenter` for Lock Screen and Control
  Centre controls.
- Because the media element lives inside the site's own page, metadata must be
  read from the page (via a `WKScriptMessageHandler` bridge that observes
  `navigator.mediaSession.metadata` and `<video>`/`<audio>` elements) or accepted
  from the page's own Media Session integration. A native container can do this;
  a cross-origin iframe cannot.
- Picture in Picture: `AVPictureInPictureController` with a
  `WKWebView`-backed `AVPlayerLayer` is only reliable for `<video>` playback the
  app owns. For arbitrary sites, PiP remains best-effort.
- Legal note: none of this may be used to bypass ads, DRM or subscription rules.

### 2.3 Content blocking

- `WKContentRuleList` (Safari content-blocker JSON syntax) compiled with
  `WKContentRuleListStore` and attached to each `WKUserContentController`.
  Rule lists can block loads by URL pattern and hide elements by CSS selector.
- Community filter lists can be downloaded and converted; updates should be
  signed/versioned and cached.
- This is the only legitimate route to ad filtering on iOS and it is
  App-Store-review sensitive: the app must remain useful without it.

### 2.4 Data model parity

Keep the same JSON schema as `docs/ARCHITECTURE.md`. SwiftData models mirror
`WebsiteEntry`, `Collection` and `Settings`; the export format stays versioned so a
user can move between the PWA and the native app in both directions.

### 2.5 Widgets and Shortcuts

- **WidgetKit**: a `TimelineProvider` reading the shared store from an App Group
  container. Small (single favourite), medium (four favourites), large (grid).
  Deep links via `widgetURL` / `Link` to a custom URL scheme
  (`sitedeck://app/<uuid>`).
- **App Intents**: `OpenWebsiteIntent`, `AddWebsiteIntent` expose Shortcuts
  actions and the iOS 18 Control Centre controls.

### 2.6 Distribution

- App Store requires a paid Apple Developer account and review. A thin wrapper is
  rejected under the minimum-functionality rule, so the native app must ship the
  real differentiators (per-app data stores, content blocking, Now Playing,
  widgets) on day one.
- Alternatives: TestFlight for personal use, or a self-signed build with a 7-day
  (free account) / 1-year (paid) provisioning profile. Do not describe either as a
  public distribution method.

## 3. Capability → API map

| Capability | Apple API | Web equivalent today |
|---|---|---|
| Per-app cookie/storage isolation | `WKWebsiteDataStore(forIdentifier:)` | ✗ |
| Real back/forward/reload | `WKWebView` + `WKNavigationDelegate` | ✗ (cross-origin frame) |
| Reliable embedding | `WKWebView` (no `frame-ancestors` restriction) | ✗ for many sites |
| Background audio | `AVAudioSession` + `UIBackgroundModes: audio` | ✗ |
| Now Playing / Lock Screen | `MPNowPlayingInfoCenter`, `MPRemoteCommandCenter` | ✗ |
| Picture in Picture | `AVPictureInPictureController` | ◐ site-dependent |
| Content blocking | `WKContentRuleList` | ✗ |
| Home Screen widgets | WidgetKit | ✗ |
| Shortcuts / automation | App Intents | ✗ |
| Local notifications | `UNUserNotificationCenter` | ◐ Web Push needs a server |
| Share sheet | `UIActivityViewController` | ✅ Web Share API (partial) |
| Offline shell | bundled assets | ✅ service worker |

## 4. Suggested phases

1. **Parity** — library, collections, viewer with real navigation, import of the
   PWA's JSON backup, settings. No new claims.
2. **Isolation** — per-app `WKWebsiteDataStore`, duplicate entries advertised as
   separate sessions *only* once verified on device.
3. **Media** — AVAudioSession, Now Playing, native PiP.
4. **Privacy** — `WKContentRuleList` with opt-in filter lists.
5. **System integration** — widgets, App Intents, Handoff.

## 5. Apple documentation to consult

- WebKit — `WKWebView`, `WKWebsiteDataStore`, `WKContentRuleListStore`,
  `WKUserContentController` (developer.apple.com/documentation/webkit)
- AVFoundation — `AVAudioSession`, `AVPictureInPictureController`
- MediaPlayer — `MPNowPlayingInfoCenter`, `MPRemoteCommandCenter`
- WidgetKit, App Intents, Background Tasks
- App Store Review Guidelines §4.2 (minimum functionality)
