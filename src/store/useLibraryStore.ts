import { create } from 'zustand';
import type {
  Collection,
  EmbedOutcome,
  LibraryView,
  Settings,
  SortMode,
  WebsiteEntry,
  WebsitePreferences,
} from '@/types';
import { DEFAULT_SETTINGS } from '@/types/schemas';
import * as repo from '@/storage/repository';
import {
  createWebsiteEntry,
  duplicateWebsiteEntry,
  moveEntry,
  nextOrder,
  renumber,
  updateWebsiteEntry,
  type CreateEntryInput,
  type EntryPatch,
} from '@/lib/library';
import { createId } from '@/lib/id';
import type { ImportReport } from '@/storage/backup';
import { mergeLibraries } from '@/storage/backup';

/**
 * The library store is the single in-memory projection of IndexedDB.
 *
 * Reads happen once at boot; every mutation updates state first (so the UI is
 * instant) and then writes through to the database. Failures surface as
 * `persistError` instead of throwing away the user's action.
 */

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface LibraryState {
  status: LoadStatus;
  loadError: string | null;
  persistError: string | null;
  entries: WebsiteEntry[];
  collections: Collection[];
  settings: Settings;

  initialize: () => Promise<void>;
  clearPersistError: () => void;

  addEntry: (input: CreateEntryInput) => Promise<WebsiteEntry>;
  updateEntry: (id: string, patch: EntryPatch) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  duplicateEntry: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  recordOpen: (id: string) => Promise<void>;
  setEmbedOutcome: (id: string, outcome: EmbedOutcome) => Promise<void>;
  setEntryPreferences: (id: string, patch: Partial<WebsitePreferences>) => Promise<void>;
  reorderEntries: (sourceId: string, targetId: string) => Promise<void>;
  applyOrder: (orderedIds: string[]) => Promise<void>;

  addCollection: (input: { name: string; color?: string; emoji?: string }) => Promise<Collection>;
  updateCollection: (id: string, patch: Partial<Pick<Collection, 'name' | 'color' | 'emoji'>>) => Promise<void>;
  deleteCollection: (id: string) => Promise<void>;
  toggleEntryCollection: (entryId: string, collectionId: string) => Promise<void>;
  clearHistory: () => Promise<void>;

  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  setView: (view: LibraryView) => Promise<void>;
  setSortMode: (mode: SortMode) => Promise<void>;

  importLibrary: (report: ImportReport, mode: 'merge' | 'replace') => Promise<{ added: number; skipped: number }>;
  restoreSampleLibrary: (count: number) => Promise<void>;
  clearLibrary: () => Promise<void>;
  resetAll: () => Promise<void>;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong while saving.';
}

export const useLibraryStore = create<LibraryState>()((set, get) => {
  /** Persist without letting a storage failure undo the optimistic update. */
  const persist = async (task: () => Promise<void>): Promise<void> => {
    try {
      await task();
    } catch (error) {
      console.error('[storage] write failed', error);
      set({ persistError: errorMessage(error) });
    }
  };

  const patchEntry = async (id: string, updater: (entry: WebsiteEntry) => WebsiteEntry) => {
    const entry = get().entries.find((item) => item.id === id);
    if (!entry) return;
    const next = updater(entry);
    set({ entries: get().entries.map((item) => (item.id === id ? next : item)) });
    await persist(() => repo.putEntry(next));
  };

  return {
    status: 'idle',
    loadError: null,
    persistError: null,
    entries: [],
    collections: [],
    settings: { ...DEFAULT_SETTINGS },

    initialize: async () => {
      if (get().status === 'loading' || get().status === 'ready') return;
      set({ status: 'loading', loadError: null });
      try {
        const [entries, collections, settings] = await Promise.all([
          repo.listEntries(),
          repo.listCollections(),
          repo.loadSettings(),
        ]);
        set({ status: 'ready', entries: renumber(entries), collections, settings });
      } catch (error) {
        console.error('[storage] boot failed', error);
        set({
          status: 'error',
          loadError:
            'SiteDeck could not open its local database. Private browsing and very low storage can cause this.',
        });
      }
    },

    clearPersistError: () => set({ persistError: null }),

    addEntry: async (input) => {
      const state = get();
      const entry = createWebsiteEntry(input, { order: nextOrder(state.entries) });
      set({ entries: [...state.entries, entry] });
      await persist(() => repo.putEntry(entry));
      return entry;
    },

    updateEntry: async (id, patch) => {
      await patchEntry(id, (entry) => updateWebsiteEntry(entry, patch));
    },

    deleteEntry: async (id) => {
      const renumbered = renumber(get().entries.filter((entry) => entry.id !== id));
      set({ entries: renumbered });
      await persist(async () => {
        await repo.deleteEntry(id);
        // Persist the densified order so a reload keeps the same sequence.
        await repo.putEntries(renumbered);
      });
    },

    duplicateEntry: async (id) => {
      const state = get();
      const entry = state.entries.find((item) => item.id === id);
      if (!entry) return;
      const copy = duplicateWebsiteEntry(entry, nextOrder(state.entries));
      set({ entries: [...state.entries, copy] });
      await persist(() => repo.putEntry(copy));
    },

    toggleFavorite: async (id) => {
      await patchEntry(id, (entry) => ({
        ...entry,
        favorite: !entry.favorite,
        updatedAt: Date.now(),
      }));
    },

    recordOpen: async (id) => {
      // `keepHistory` off means we still count launches but deliberately do not
      // keep a timestamp of when each app was used.
      const keepHistory = get().settings.keepHistory;
      await patchEntry(id, (entry) => ({
        ...entry,
        ...(keepHistory ? { lastOpenedAt: Date.now() } : {}),
        openCount: entry.openCount + 1,
        updatedAt: Date.now(),
      }));
    },

    setEmbedOutcome: async (id, outcome) => {
      await patchEntry(id, (entry) => ({
        ...entry,
        preferences: { ...entry.preferences, lastEmbedOutcome: outcome, lastEmbedAt: Date.now() },
      }));
    },

    setEntryPreferences: async (id, patch) => {
      await patchEntry(id, (entry) => ({
        ...entry,
        preferences: { ...entry.preferences, ...patch },
        updatedAt: Date.now(),
      }));
    },

    reorderEntries: async (sourceId, targetId) => {
      const previous = get().entries;
      const next = moveEntry(previous, sourceId, targetId);
      if (next === previous) return;
      set({ entries: next });
      await persist(() => repo.putEntries(next));
    },

    applyOrder: async (orderedIds) => {
      // Drag-and-drop hands us the full visible order; translate it into dense
      // `order` values for every entry.
      const rank = new Map(orderedIds.map((id, index) => [id, index]));
      const next = renumber(
        [...get().entries].sort(
          (a, b) => (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER),
        ),
      );
      set({ entries: next });
      await persist(() => repo.putEntries(next));
    },

    addCollection: async ({ name, color = 'iris', emoji }) => {
      const state = get();
      const now = Date.now();
      const collection: Collection = {
        id: createId('col'),
        name: name.trim().slice(0, 60),
        color,
        ...(emoji ? { emoji } : {}),
        order: state.collections.reduce((max, item) => Math.max(max, item.order), -1) + 1,
        createdAt: now,
        updatedAt: now,
      };
      set({ collections: [...state.collections, collection] });
      await persist(() => repo.putCollection(collection));
      return collection;
    },

    updateCollection: async (id, patch) => {
      const collection = get().collections.find((item) => item.id === id);
      if (!collection) return;
      const next: Collection = {
        ...collection,
        ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 60) || collection.name } : {}),
        ...(patch.color !== undefined ? { color: patch.color } : {}),
        ...(patch.emoji !== undefined ? { emoji: patch.emoji || undefined } : {}),
        updatedAt: Date.now(),
      };
      set({ collections: get().collections.map((item) => (item.id === id ? next : item)) });
      await persist(() => repo.putCollection(next));
    },

    deleteCollection: async (id) => {
      const entries = get().entries.map((entry) =>
        entry.collectionIds.includes(id)
          ? { ...entry, collectionIds: entry.collectionIds.filter((cid) => cid !== id), updatedAt: Date.now() }
          : entry,
      );
      set({ collections: get().collections.filter((item) => item.id !== id), entries });
      await persist(async () => {
        await repo.deleteCollection(id);
        await repo.putEntries(entries);
      });
    },

    toggleEntryCollection: async (entryId, collectionId) => {
      await patchEntry(entryId, (entry) => ({
        ...entry,
        collectionIds: entry.collectionIds.includes(collectionId)
          ? entry.collectionIds.filter((id) => id !== collectionId)
          : [...entry.collectionIds, collectionId],
        updatedAt: Date.now(),
      }));
    },

    clearHistory: async () => {
      // Privacy action: forget when each app was last used, keep the library.
      const next = get().entries.map((entry) => {
        const { lastOpenedAt: _drop, ...rest } = entry;
        return { ...rest, openCount: 0, updatedAt: Date.now() };
      });
      set({ entries: next });
      await persist(() => repo.putEntries(next));
    },

    updateSettings: async (patch) => {
      const next: Settings = { ...get().settings, ...patch };
      set({ settings: next });
      await persist(() => repo.saveSettings(next));
    },

    setView: async (view) => {
      await get().updateSettings({ libraryView: view });
    },

    setSortMode: async (mode) => {
      await get().updateSettings({ sortMode: mode });
    },

    importLibrary: async (report, mode) => {
      if (!report.ok) return { added: 0, skipped: 0 };
      const state = get();
      const merged = mergeLibraries(
        { entries: state.entries, collections: state.collections },
        { entries: report.entries, collections: report.collections },
        mode,
      );
      const entries = renumber(merged.entries);
      const settings = report.settings ? { ...state.settings, ...report.settings } : state.settings;
      set({ entries, collections: merged.collections, settings });
      await persist(async () => {
        await repo.replaceAllData({ entries, collections: merged.collections, settings });
      });
      return { added: merged.added, skipped: merged.skipped };
    },

    restoreSampleLibrary: async (count) => {
      // Explicit, clearly-labelled test fixtures - never mixed into real data
      // silently. Used to validate performance with a large library.
      const samples = buildSampleEntries(count);
      const existingKeys = new Set(get().entries.map((entry) => entry.url));
      const additions = samples
        .filter((sample) => !existingKeys.has(sample.url))
        .map((sample, index) => createWebsiteEntry(sample, { order: nextOrder(get().entries) + index }));
      if (additions.length === 0) return;
      set({ entries: [...get().entries, ...additions] });
      await persist(() => repo.putEntries(additions));
    },

    clearLibrary: async () => {
      set({ entries: [], collections: [] });
      await persist(() => repo.replaceAllData({ entries: [], collections: [] }));
    },

    resetAll: async () => {
      set({ entries: [], collections: [], settings: { ...DEFAULT_SETTINGS } });
      await persist(async () => {
        await repo.clearAllData();
        await repo.saveSettings({ ...DEFAULT_SETTINGS });
      });
    },
  };
});

const SAMPLE_SITES = [
  'https://open.spotify.com',
  'https://music.youtube.com',
  'https://www.youtube.com',
  'https://discord.com/app',
  'https://www.reddit.com',
  'https://mail.google.com',
  'https://drive.google.com',
  'https://chatgpt.com',
  'https://www.notion.so',
  'https://linear.app',
  'https://github.com',
  'https://www.figma.com',
  'https://calendar.google.com',
  'https://news.ycombinator.com',
  'https://www.theguardian.com',
  'https://www.netflix.com',
  'https://soundcloud.com',
  'https://www.twitch.tv',
];

function buildSampleEntries(count: number) {
  const now = Date.now();
  return Array.from({ length: count }, (_, index) => {
    const base = SAMPLE_SITES[index % SAMPLE_SITES.length]!;
    const url = `${base}/sample-${index + 1}`;
    return {
      url,
      name: `Sample app ${index + 1}`,
      description: 'Generated test entry for performance validation.',
      favorite: index % 7 === 0,
      createdAt: now - index * 1000,
    };
  });
}
