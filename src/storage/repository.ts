import type { Collection, ExportBundle, Settings, StorageEstimate, WebsiteEntry } from '@/types';
import { closeDB, ensureSettings, getDB, SETTINGS_KEY } from './db';
import { collectionSchema, entrySchema, settingsSchema } from '@/types/schemas';

/**
 * Repository layer: the only module that talks to IndexedDB directly.
 * Everything above it (store, UI) works with plain objects.
 */

export async function listEntries(): Promise<WebsiteEntry[]> {
  const db = await getDB();
  const rows = await db.getAllFromIndex('entries', 'by-order');
  const valid: WebsiteEntry[] = [];
  let skipped = 0;
  for (const row of rows) {
    const parsed = entrySchema.safeParse(row);
    if (parsed.success) {
      valid.push(parsed.data as WebsiteEntry);
    } else {
      skipped += 1;
      console.warn('[storage] skipped malformed entry', row?.id, parsed.error.issues[0]?.message);
    }
  }
  if (skipped > 0) console.warn(`[storage] skipped ${skipped} malformed entr(ies)`);
  return valid;
}

export async function putEntry(entry: WebsiteEntry): Promise<void> {
  const parsed = entrySchema.parse(entry);
  const db = await getDB();
  await db.put('entries', parsed as WebsiteEntry);
}

export async function putEntries(entries: WebsiteEntry[]): Promise<void> {
  if (entries.length === 0) return;
  const db = await getDB();
  const tx = db.transaction('entries', 'readwrite');
  await Promise.all([
    ...entries.map((entry) => tx.store.put(entrySchema.parse(entry) as WebsiteEntry)),
    tx.done,
  ]);
}

export async function deleteEntry(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('entries', id);
}

export async function listCollections(): Promise<Collection[]> {
  const db = await getDB();
  const rows = await db.getAllFromIndex('collections', 'by-order');
  const valid: Collection[] = [];
  for (const row of rows) {
    const parsed = collectionSchema.safeParse(row);
    if (parsed.success) valid.push(parsed.data as Collection);
  }
  return valid;
}

export async function putCollection(collection: Collection): Promise<void> {
  const parsed = collectionSchema.parse(collection);
  const db = await getDB();
  await db.put('collections', parsed as Collection);
}

export async function deleteCollection(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('collections', id);
}

export async function loadSettings(): Promise<Settings> {
  return ensureSettings();
}

export async function saveSettings(settings: Settings): Promise<void> {
  const parsed = settingsSchema.parse(settings);
  const db = await getDB();
  await db.put('settings', parsed as Settings, SETTINGS_KEY);
}

/** Wipe everything the app owns, including the settings record. */
export async function clearAllData(): Promise<void> {
  const db = await getDB();
  await Promise.all([
    db.clear('entries'),
    db.clear('collections'),
    db.clear('settings'),
  ]);
  await closeDB();
}

export async function replaceAllData(bundle: {
  entries: WebsiteEntry[];
  collections: Collection[];
  settings?: Settings;
}): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['entries', 'collections', 'settings'], 'readwrite');
  await Promise.all([
    tx.objectStore('entries').clear(),
    tx.objectStore('collections').clear(),
  ]);
  await Promise.all([
    ...bundle.entries.map((entry) =>
      tx.objectStore('entries').put(entrySchema.parse(entry) as WebsiteEntry),
    ),
    ...bundle.collections.map((collection) =>
      tx.objectStore('collections').put(collectionSchema.parse(collection) as Collection),
    ),
    ...(bundle.settings
      ? [tx.objectStore('settings').put(settingsSchema.parse(bundle.settings) as Settings, SETTINGS_KEY)]
      : []),
    tx.done,
  ]);
}

export async function estimateStorage(entries: WebsiteEntry[]): Promise<StorageEstimate> {
  let usage = 0;
  let quota = 0;
  try {
    if (navigator.storage?.estimate) {
      const estimate = await navigator.storage.estimate();
      usage = estimate.usage ?? 0;
      quota = estimate.quota ?? 0;
    }
  } catch {
    /* unsupported - report zeros rather than guessing */
  }
  const iconBytes = entries.reduce((total, entry) => {
    const src = entry.icon.src ?? '';
    return total + (src.startsWith('data:') ? Math.round((src.length * 3) / 4) : 0);
  }, 0);
  return { usage, quota, iconBytes };
}

/** Sensible filename for exported backups. */
export function backupFilename(date = new Date()): string {
  const stamp = date.toISOString().slice(0, 10);
  return `sitedeck-backup-${stamp}.json`;
}

export function buildBundle(
  entries: WebsiteEntry[],
  collections: Collection[],
  settings?: Settings,
): ExportBundle {
  return {
    app: 'sitedeck',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    entries,
    collections,
    ...(settings ? { settings } : {}),
  };
}
