import type {
  Collection,
  OpenMode,
  SortMode,
  WebsiteEntry,
  WebsiteIcon,
  WebsitePreferences,
} from '@/types';
import { createId } from './id';
import { displayDomain, launchHref, normalizeUrlString, suggestName } from './url';
import { accentForGradient } from './colors';
import { suggestIcon } from './icons';

/**
 * Pure library operations.
 *
 * Keeping these free of React and IndexedDB makes them trivial to unit test —
 * and they are where the interesting business rules live (ordering, search
 * ranking, duplicate handling, collection membership).
 */

export const DEFAULT_PREFERENCES: WebsitePreferences = {
  openMode: 'ask',
  lastEmbedOutcome: 'unknown',
  strictSandbox: false,
  keepAwake: false,
  zoom: 100,
  notes: '',
};

export interface CreateEntryInput {
  url: string;
  name?: string;
  description?: string;
  icon?: WebsiteIcon;
  accent?: string;
  favorite?: boolean;
  collectionIds?: string[];
  launchUrl?: string;
  preferences?: Partial<WebsitePreferences>;
}

export interface CreateEntryContext {
  /** Position to assign; defaults to the end of the library. */
  order?: number;
  now?: number;
  id?: string;
}

export function createWebsiteEntry(input: CreateEntryInput, context: CreateEntryContext = {}): WebsiteEntry {
  const normalized = normalizeUrlString(input.url) ?? input.url;
  const now = context.now ?? Date.now();
  const name = (input.name?.trim() || suggestName(normalized)).slice(0, 80);
  const launchUrl = input.launchUrl ? normalizeUrlString(input.launchUrl) ?? undefined : undefined;

  return {
    id: context.id ?? createId('app'),
    name,
    url: normalized,
    ...(launchUrl ? { launchUrl } : {}),
    description: input.description?.slice(0, 400) ?? '',
    icon: input.icon ?? suggestIcon(normalized, name),
    accent: input.accent ?? accentForGradient((input.icon ?? suggestIcon(normalized, name)).background),
    favorite: input.favorite ?? false,
    collectionIds: Array.from(new Set(input.collectionIds ?? [])),
    order: context.order ?? 0,
    createdAt: now,
    updatedAt: now,
    openCount: 0,
    preferences: { ...DEFAULT_PREFERENCES, ...input.preferences },
  };
}

export type EntryPatch = Partial<
  Pick<
    WebsiteEntry,
    | 'name'
    | 'url'
    | 'launchUrl'
    | 'description'
    | 'icon'
    | 'accent'
    | 'favorite'
    | 'collectionIds'
    | 'order'
  >
> & {
  preferences?: Partial<WebsitePreferences>;
};

export function updateWebsiteEntry(entry: WebsiteEntry, patch: EntryPatch, now = Date.now()): WebsiteEntry {
  const next: WebsiteEntry = {
    ...entry,
    ...('name' in patch && patch.name !== undefined ? { name: patch.name.trim().slice(0, 80) || entry.name } : {}),
    ...('url' in patch && patch.url ? { url: normalizeUrlString(patch.url) ?? entry.url } : {}),
    ...('description' in patch && patch.description !== undefined
      ? { description: patch.description.slice(0, 400) }
      : {}),
    ...('icon' in patch && patch.icon ? { icon: patch.icon } : {}),
    ...('accent' in patch && patch.accent ? { accent: patch.accent } : {}),
    ...('favorite' in patch && patch.favorite !== undefined ? { favorite: patch.favorite } : {}),
    ...('collectionIds' in patch && patch.collectionIds
      ? { collectionIds: Array.from(new Set(patch.collectionIds)) }
      : {}),
    ...('order' in patch && patch.order !== undefined ? { order: patch.order } : {}),
    preferences: { ...entry.preferences, ...patch.preferences },
    updatedAt: now,
  };

  if ('launchUrl' in patch) {
    const normalized = patch.launchUrl ? normalizeUrlString(patch.launchUrl) : null;
    if (normalized) {
      next.launchUrl = normalized;
    } else {
      delete next.launchUrl;
    }
  }

  return next;
}

export function duplicateWebsiteEntry(entry: WebsiteEntry, order: number, now = Date.now()): WebsiteEntry {
  return {
    ...entry,
    id: createId('app'),
    name: `${entry.name} copy`.slice(0, 80),
    order,
    favorite: false,
    openCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function nextOrder(entries: WebsiteEntry[]): number {
  return entries.reduce((max, entry) => Math.max(max, entry.order), -1) + 1;
}

export function sortEntries(entries: WebsiteEntry[], mode: SortMode): WebsiteEntry[] {
  const copy = [...entries];
  switch (mode) {
    case 'alphabetical':
      return copy.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    case 'recent':
      return copy.sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0) || a.order - b.order);
    case 'created':
      return copy.sort((a, b) => b.createdAt - a.createdAt);
    case 'manual':
    default:
      return copy.sort((a, b) => a.order - b.order);
  }
}

export interface LibraryFilter {
  query?: string;
  favoritesOnly?: boolean;
  collectionId?: string | null;
}

function haystack(entry: WebsiteEntry): string {
  return [
    entry.name,
    displayDomain(entry.url),
    entry.description,
    entry.preferences.notes,
    ...entry.collectionIds,
  ]
    .join(' ')
    .toLowerCase();
}

/** Ranked search: prefix matches on the name win, then name fragments, then everything else. */
export function searchEntries(entries: WebsiteEntry[], query: string): WebsiteEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries;
  const scored: Array<{ entry: WebsiteEntry; score: number }> = [];

  for (const entry of entries) {
    const name = entry.name.toLowerCase();
    const domain = displayDomain(entry.url).toLowerCase();
    let score = -1;
    if (name.startsWith(q)) score = 4;
    else if (name.split(/\s+/).some((word) => word.startsWith(q))) score = 3;
    else if (name.includes(q)) score = 2;
    else if (domain.startsWith(q) || domain.includes(q)) score = 1;
    else if (haystack(entry).includes(q)) score = 0.5;
    if (score >= 0) scored.push({ entry, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name))
    .map((item) => item.entry);
}

export function filterEntries(entries: WebsiteEntry[], filter: LibraryFilter): WebsiteEntry[] {
  let result = entries;
  if (filter.favoritesOnly) result = result.filter((entry) => entry.favorite);
  if (filter.collectionId) {
    result = result.filter((entry) => entry.collectionIds.includes(filter.collectionId!));
  }
  if (filter.query?.trim()) result = searchEntries(result, filter.query);
  return result;
}

/** Move `sourceId` to the position of `targetId`, then renumber densely. */
export function moveEntry(entries: WebsiteEntry[], sourceId: string, targetId: string): WebsiteEntry[] {
  if (sourceId === targetId) return entries;
  const ordered = sortEntries(entries, 'manual');
  const from = ordered.findIndex((entry) => entry.id === sourceId);
  const to = ordered.findIndex((entry) => entry.id === targetId);
  if (from === -1 || to === -1) return entries;

  const next = [...ordered];
  const [moved] = next.splice(from, 1);
  if (!moved) return entries;
  next.splice(to, 0, moved);
  return next.map((entry, index) => (entry.order === index ? entry : { ...entry, order: index }));
}

/** Renumber a list (used after delete/import so orders stay dense). */
export function renumber(entries: WebsiteEntry[]): WebsiteEntry[] {
  return sortEntries(entries, 'manual').map((entry, index) =>
    entry.order === index ? entry : { ...entry, order: index },
  );
}

export function favoriteEntries(entries: WebsiteEntry[]): WebsiteEntry[] {
  return sortEntries(
    entries.filter((entry) => entry.favorite),
    'manual',
  );
}

export function recentEntries(entries: WebsiteEntry[], limit = 8): WebsiteEntry[] {
  return entries
    .filter((entry) => Boolean(entry.lastOpenedAt))
    .sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))
    .slice(0, limit);
}

export function newestEntries(entries: WebsiteEntry[], limit = 6): WebsiteEntry[] {
  return [...entries].sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
}

export function countByCollection(entries: WebsiteEntry[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const entry of entries) {
    for (const id of entry.collectionIds) counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

export function collectDomains(entries: WebsiteEntry[]): string[] {
  return Array.from(new Set(entries.map((entry) => displayDomain(entry.url)))).sort();
}

/** Decide how to open an app given its own preference and the global default. */
export function resolveOpenMode(entry: WebsiteEntry, defaultOpenMode: OpenMode): OpenMode {
  if (entry.preferences.openMode !== 'ask') return entry.preferences.openMode;
  if (defaultOpenMode !== 'ask') return defaultOpenMode;
  // Learned behaviour: a site that already refused to frame should not be
  // attempted again in an iframe on every tap.
  if (entry.preferences.lastEmbedOutcome === 'blocked') return 'external';
  return 'embedded';
}

export function navigateTarget(entry: WebsiteEntry): string {
  return launchHref(entry);
}

export function sortCollections(collections: Collection[]): Collection[] {
  return [...collections].sort((a, b) => a.order - b.order);
}
