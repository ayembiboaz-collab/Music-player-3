import type { Collection, ExportBundle, Settings, WebsiteEntry } from '@/types';
import {
  collectionSchema,
  coerceSettings,
  entrySchema,
  exportBundleSchema,
} from '@/types/schemas';
import { createId } from '@/lib/id';
import { normalizeUrlString } from '@/lib/url';
import { sanitizeIconSrc } from '@/lib/icons';

/**
 * Import / export.
 *
 * Exports intentionally contain no credentials of any kind — there is nothing to
 * leak because the app never stores them. Imports are treated as untrusted
 * input: every record is validated individually so one corrupt entry cannot
 * break the whole library, and the user is told exactly what was skipped.
 */

export interface ImportReport {
  ok: boolean;
  error?: string;
  entries: WebsiteEntry[];
  collections: Collection[];
  settings?: Settings;
  skippedEntries: number;
  skippedCollections: number;
  warnings: string[];
}

const MAX_BUNDLE_BYTES = 24 * 1024 * 1024;

function coerceEntry(raw: unknown, now: number): WebsiteEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const url = normalizeUrlString(typeof source.url === 'string' ? source.url : '');
  if (!url) return null;

  const iconRaw = (source.icon ?? {}) as Record<string, unknown>;
  const prefsRaw = (source.preferences ?? {}) as Record<string, unknown>;

  const candidate = {
    id: typeof source.id === 'string' && source.id.length > 0 ? source.id : createId('app'),
    name: typeof source.name === 'string' && source.name.trim() ? source.name.trim().slice(0, 80) : url,
    url,
    ...(typeof source.launchUrl === 'string' && normalizeUrlString(source.launchUrl)
      ? { launchUrl: normalizeUrlString(source.launchUrl)! }
      : {}),
    description: typeof source.description === 'string' ? source.description.slice(0, 400) : '',
    icon: {
      kind: iconRaw.kind,
      src: sanitizeIconSrc(iconRaw.src),
      letter: typeof iconRaw.letter === 'string' ? iconRaw.letter.slice(0, 3) : undefined,
      emoji: typeof iconRaw.emoji === 'string' ? iconRaw.emoji.slice(0, 8) : undefined,
      background: typeof iconRaw.background === 'string' ? iconRaw.background.slice(0, 32) : 'iris',
      foreground: typeof iconRaw.foreground === 'string' ? iconRaw.foreground.slice(0, 32) : '#ffffff',
    },
    accent: typeof source.accent === 'string' ? source.accent.slice(0, 32) : 'iris',
    favorite: Boolean(source.favorite),
    collectionIds: Array.isArray(source.collectionIds)
      ? source.collectionIds.filter((id): id is string => typeof id === 'string').slice(0, 50)
      : [],
    order: typeof source.order === 'number' && Number.isFinite(source.order) ? Math.max(0, Math.trunc(source.order)) : 0,
    createdAt:
      typeof source.createdAt === 'number' && Number.isFinite(source.createdAt)
        ? Math.trunc(source.createdAt)
        : now,
    updatedAt:
      typeof source.updatedAt === 'number' && Number.isFinite(source.updatedAt)
        ? Math.trunc(source.updatedAt)
        : now,
    ...(typeof source.lastOpenedAt === 'number' && Number.isFinite(source.lastOpenedAt)
      ? { lastOpenedAt: Math.trunc(source.lastOpenedAt) }
      : {}),
    openCount:
      typeof source.openCount === 'number' && Number.isFinite(source.openCount)
        ? Math.max(0, Math.trunc(source.openCount))
        : 0,
    preferences: {
      openMode: prefsRaw.openMode,
      lastEmbedOutcome: prefsRaw.lastEmbedOutcome,
      lastEmbedAt:
        typeof prefsRaw.lastEmbedAt === 'number' ? Math.trunc(prefsRaw.lastEmbedAt) : undefined,
      strictSandbox: Boolean(prefsRaw.strictSandbox),
      keepAwake: Boolean(prefsRaw.keepAwake),
      zoom: typeof prefsRaw.zoom === 'number' ? Math.min(200, Math.max(50, Math.trunc(prefsRaw.zoom))) : 100,
      notes: typeof prefsRaw.notes === 'string' ? prefsRaw.notes.slice(0, 2000) : '',
    },
  };

  const parsed = entrySchema.safeParse(candidate);
  return parsed.success ? (parsed.data as WebsiteEntry) : null;
}

function coerceCollection(raw: unknown, now: number): Collection | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  if (typeof source.name !== 'string' || !source.name.trim()) return null;
  const parsed = collectionSchema.safeParse({
    id: typeof source.id === 'string' && source.id ? source.id : createId('col'),
    name: source.name.trim().slice(0, 60),
    color: typeof source.color === 'string' ? source.color.slice(0, 32) : 'iris',
    emoji: typeof source.emoji === 'string' ? source.emoji.slice(0, 8) : undefined,
    order: typeof source.order === 'number' && Number.isFinite(source.order) ? Math.max(0, Math.trunc(source.order)) : 0,
    createdAt: typeof source.createdAt === 'number' ? Math.trunc(source.createdAt) : now,
    updatedAt: typeof source.updatedAt === 'number' ? Math.trunc(source.updatedAt) : now,
  });
  return parsed.success ? (parsed.data as Collection) : null;
}

/** Parse and validate a backup file. Never throws. */
export function parseBundle(text: string, now = Date.now()): ImportReport {
  const empty: ImportReport = {
    ok: false,
    entries: [],
    collections: [],
    skippedEntries: 0,
    skippedCollections: 0,
    warnings: [],
  };

  if (!text || text.length > MAX_BUNDLE_BYTES) {
    return { ...empty, error: 'That file is empty or too large to be a SiteDeck backup.' };
  }

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ...empty, error: 'That file is not valid JSON.' };
  }

  const envelope = exportBundleSchema.safeParse(json);
  if (!envelope.success) {
    return {
      ...empty,
      error: 'This does not look like a SiteDeck backup file.',
    };
  }

  const warnings: string[] = [];
  const seenIds = new Set<string>();
  const entries: WebsiteEntry[] = [];
  let skippedEntries = 0;

  for (const raw of envelope.data.entries) {
    const entry = coerceEntry(raw, now);
    if (!entry) {
      skippedEntries += 1;
      continue;
    }
    if (seenIds.has(entry.id)) {
      entry.id = createId('app');
    }
    seenIds.add(entry.id);
    entries.push(entry);
  }

  const collections: Collection[] = [];
  const seenCollections = new Set<string>();
  let skippedCollections = 0;
  for (const raw of envelope.data.collections) {
    const collection = coerceCollection(raw, now);
    if (!collection) {
      skippedCollections += 1;
      continue;
    }
    if (seenCollections.has(collection.id)) {
      collection.id = createId('col');
    }
    seenCollections.add(collection.id);
    collections.push(collection);
  }

  // Drop stale collection references so the UI can never point at a ghost.
  const validCollectionIds = new Set(collections.map((c) => c.id));
  for (const entry of entries) {
    entry.collectionIds = entry.collectionIds.filter((id) => validCollectionIds.has(id));
  }

  if (entries.length === 0) {
    return {
      ...empty,
      skippedEntries,
      skippedCollections,
      warnings,
      error:
        skippedEntries > 0
          ? 'No usable website entries were found in that file.'
          : 'That backup did not contain any websites.',
    };
  }

  return {
    ok: true,
    entries,
    collections,
    ...(envelope.data.settings ? { settings: coerceSettings(envelope.data.settings) } : {}),
    skippedEntries,
    skippedCollections,
    warnings,
  };
}

export interface MergeResult {
  entries: WebsiteEntry[];
  collections: Collection[];
  added: number;
  skipped: number;
}

/**
 * Merge an imported library with the current one.
 * `replace` swaps everything; `merge` keeps what you already have and appends
 * genuinely new apps, ignoring exact duplicates (same URL and same name).
 */
export function mergeLibraries(
  current: { entries: WebsiteEntry[]; collections: Collection[] },
  incoming: { entries: WebsiteEntry[]; collections: Collection[] },
  mode: 'merge' | 'replace',
): MergeResult {
  if (mode === 'replace') {
    return {
      entries: incoming.entries,
      collections: incoming.collections,
      added: incoming.entries.length,
      skipped: 0,
    };
  }

  const existingIds = new Set(current.entries.map((e) => e.id));
  const existingKeys = new Set(current.entries.map((e) => `${e.url}::${e.name.toLowerCase()}`));
  const collectionById = new Map(current.collections.map((c) => [c.id, c]));

  // Collections keep their incoming ids; only genuinely new ones are appended.
  const collectionIdMap = new Map<string, string>();
  const newCollections: Collection[] = [];
  for (const collection of incoming.collections) {
    if (!collectionById.has(collection.id)) newCollections.push(collection);
    collectionIdMap.set(collection.id, collection.id);
  }

  const entries: WebsiteEntry[] = [...current.entries];
  let maxOrder = entries.reduce((max, entry) => Math.max(max, entry.order), -1);
  let added = 0;
  let skipped = 0;

  for (const entry of incoming.entries) {
    const key = `${entry.url}::${entry.name.toLowerCase()}`;
    if (existingIds.has(entry.id) || existingKeys.has(key)) {
      skipped += 1;
      continue;
    }
    maxOrder += 1;
    entries.push({
      ...entry,
      id: existingIds.has(entry.id) ? createId('app') : entry.id,
      order: maxOrder,
      collectionIds: entry.collectionIds
        .map((id) => collectionIdMap.get(id))
        .filter((id): id is string => Boolean(id)),
    });
    existingKeys.add(key);
    added += 1;
  }

  return {
    entries,
    collections: [...current.collections, ...newCollections],
    added,
    skipped,
  };
}

export function serializeBundle(bundle: ExportBundle): string {
  return JSON.stringify(bundle, null, 2);
}

/** Trigger a browser download for the generated backup. */
export function downloadBundle(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
