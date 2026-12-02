/**
 * Core domain types for SiteDeck.
 *
 * The library is a local-first dataset: every entry lives on the device and is
 * only ever serialised when the user explicitly exports a backup.
 */

export type ThemeMode = 'system' | 'light' | 'dark';

export type AccentName = 'iris' | 'azure' | 'mint' | 'amber' | 'rose' | 'graphite';

/** How the library renders the saved apps. */
export type LibraryView = 'grid-lg' | 'grid-sm' | 'list' | 'categories';

export type SortMode = 'manual' | 'alphabetical' | 'recent' | 'created';

/** What happens when a saved app is launched. */
export type OpenMode = 'ask' | 'embedded' | 'external';

export type IconShape = 'squircle' | 'circle' | 'rounded';

export type IconKind = 'favicon' | 'upload' | 'letter' | 'emoji';

/** Result of the last attempt to render a site inside the embedded viewer. */
export type EmbedOutcome = 'unknown' | 'framed' | 'blocked';

export interface WebsiteIcon {
  kind: IconKind;
  /** Data URL (uploaded, downscaled) or a remote favicon URL. */
  src?: string;
  /** Single glyph used when no image is available. */
  letter?: string;
  emoji?: string;
  /** Gradient token id from `ICON_GRADIENTS`. */
  background: string;
  foreground: string;
}

export interface WebsitePreferences {
  /** Per-app launch behaviour, overriding the global default. */
  openMode: OpenMode;
  /** Honest record of what actually happened last time, used to pick a default. */
  lastEmbedOutcome: EmbedOutcome;
  lastEmbedAt?: number;
  /**
   * Strict sandbox drops `allow-same-origin`, so the framed document cannot use
   * cookies or storage. Great for read-only reference sites, breaks logins.
   */
  strictSandbox: boolean;
  /** Screen Wake Lock while the viewer is open (best effort, feature-detected). */
  keepAwake: boolean;
  /** CSS zoom applied to the embedded frame, 50–150 %. */
  zoom: number;
  notes: string;
}

export interface WebsiteEntry {
  id: string;
  name: string;
  /** Canonical, validated https/http URL. */
  url: string;
  /** Optional alternative URL used when launching (deep link, path, query). */
  launchUrl?: string;
  description: string;
  icon: WebsiteIcon;
  /** Accent token used for highlights on the card. */
  accent: string;
  favorite: boolean;
  collectionIds: string[];
  /** Manual sort position; lower comes first. */
  order: number;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt?: number;
  openCount: number;
  preferences: WebsitePreferences;
}

export interface Collection {
  id: string;
  name: string;
  /** One of the accent palette names. */
  color: string;
  emoji?: string;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface Settings {
  theme: ThemeMode;
  accent: AccentName;
  iconShape: IconShape;
  libraryView: LibraryView;
  sortMode: SortMode;
  /** Global default used by apps that are set to "ask". */
  defaultOpenMode: OpenMode;
  /** Show the "Recently opened" shelf on the library screen. */
  showRecents: boolean;
  /** Show collections rail. */
  showCollections: boolean;
  /** Keep a local record of launches (never leaves the device). */
  keepHistory: boolean;
  /** Reduce motion, independent of the OS setting. */
  reduceMotion: boolean;
  /** Where favicons are resolved from. */
  faviconSource: 'direct' | 'icon-service' | 'none';
  /** Confirm before deleting an app. */
  confirmDelete: boolean;
  /** Show the domain under each app name in the grid. */
  showDomains: boolean;
  /** Density of the list view rows. */
  listDensity: 'comfortable' | 'compact';
  onboardedAt?: number;
  lastBackupAt?: number;
  schemaVersion: number;
}

export interface ExportBundle {
  app: 'sitedeck';
  formatVersion: number;
  exportedAt: string;
  entries: WebsiteEntry[];
  collections: Collection[];
  /** Settings are opt-in: the user may export the library without preferences. */
  settings?: Omit<Settings, 'onboardedAt'>;
}

export interface StorageEstimate {
  usage: number;
  quota: number;
  iconBytes: number;
}
