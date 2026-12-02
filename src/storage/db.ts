import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Collection, Settings, WebsiteEntry } from '@/types';
import { DEFAULT_SETTINGS } from '@/types/schemas';

/**
 * IndexedDB is the single source of truth. It survives reloads, works offline,
 * and — unlike localStorage — gives us structured records, indexes and room for
 * embedded icon data.
 *
 * The schema version is bumped whenever the shape changes; `upgrade` migrates
 * older databases in place rather than dropping user data.
 */

export const DB_NAME = 'sitedeck';
export const DB_VERSION = 1;
export const SETTINGS_KEY = 'app';

interface SiteDeckDB extends DBSchema {
  entries: {
    key: string;
    value: WebsiteEntry;
    indexes: { 'by-order': number; 'by-updated': number };
  };
  collections: {
    key: string;
    value: Collection;
    indexes: { 'by-order': number };
  };
  settings: {
    key: string;
    value: Settings;
  };
}

let dbPromise: Promise<IDBPDatabase<SiteDeckDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<SiteDeckDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SiteDeckDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        // v0 → v1: initial schema.
        if (oldVersion < 1) {
          const entries = db.createObjectStore('entries', { keyPath: 'id' });
          entries.createIndex('by-order', 'order');
          entries.createIndex('by-updated', 'updatedAt');
          const collections = db.createObjectStore('collections', { keyPath: 'id' });
          collections.createIndex('by-order', 'order');
          // Settings are a single record keyed 'app'; defaults are written on
          // first read so upgrades always have a complete object.
          db.createObjectStore('settings');
        }
        // Future migrations append `if (oldVersion < 2) { … }` blocks here.
      },
      blocked() {
        // Another tab is holding an older version open - nothing to do but let
        // the user close it; reads still work against the open connection.
      },
      terminated() {
        dbPromise = null;
      },
    });
  }
  return dbPromise;
}

/** Test helper + "clear all data" support. */
export async function closeDB(): Promise<void> {
  if (!dbPromise) return;
  const db = await dbPromise;
  db.close();
  dbPromise = null;
}

export async function ensureSettings(): Promise<Settings> {
  const db = await getDB();
  const existing = await db.get('settings', SETTINGS_KEY);
  if (existing) return existing;
  const initial: Settings = { ...DEFAULT_SETTINGS };
  await db.put('settings', initial, SETTINGS_KEY);
  return initial;
}

export async function requestPersistence(): Promise<boolean> {
  // Ask the browser to avoid evicting the library under storage pressure.
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
