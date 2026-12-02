import { beforeEach, describe, expect, it } from 'vitest';
import type { Collection, WebsiteEntry } from '@/types';
import * as repo from '@/storage/repository';
import { getDB } from '@/storage/db';
import { createWebsiteEntry } from '@/lib/library';
import { resetDatabase } from '@/test-utils';

const NOW = 1_700_000_000_000;

function makeEntry(name: string, order: number): WebsiteEntry {
  return createWebsiteEntry(
    { url: `https://${name.toLowerCase()}.com`, name },
    { now: NOW, order, id: `id-${name}` },
  );
}

const collection: Collection = {
  id: 'col-1',
  name: 'Music',
  color: 'rose',
  emoji: '🎵',
  order: 0,
  createdAt: NOW,
  updatedAt: NOW,
};

beforeEach(async () => {
  await resetDatabase();
});

describe('entries', () => {
  it('persists and reads back an entry', async () => {
    const entry = makeEntry('Spotify', 0);
    await repo.putEntry(entry);
    const all = await repo.listEntries();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ id: 'id-Spotify', name: 'Spotify', url: 'https://spotify.com' });
  });

  it('returns entries ordered by their order index', async () => {
    await repo.putEntries([makeEntry('B', 2), makeEntry('A', 0), makeEntry('C', 1)]);
    const all = await repo.listEntries();
    expect(all.map((entry) => entry.name)).toEqual(['A', 'C', 'B']);
  });

  it('deletes an entry', async () => {
    await repo.putEntry(makeEntry('A', 0));
    await repo.deleteEntry('id-A');
    expect(await repo.listEntries()).toHaveLength(0);
  });

  it('skips malformed rows instead of failing the whole read', async () => {
    const db = await getDB();
    await db.put('entries', { id: 'bad', name: '', url: 'javascript:alert(1)' } as unknown as WebsiteEntry);
    await repo.putEntry(makeEntry('Good', 0));
    const all = await repo.listEntries();
    expect(all).toHaveLength(1);
    expect(all[0]!.name).toBe('Good');
  });

  it('rejects invalid entries on write', async () => {
    await expect(
      repo.putEntry({ ...makeEntry('X', 0), url: 'javascript:alert(1)' }),
    ).rejects.toBeTruthy();
    expect(await repo.listEntries()).toHaveLength(0);
  });
});

describe('collections', () => {
  it('persists, lists and deletes collections', async () => {
    await repo.putCollection(collection);
    expect((await repo.listCollections())[0]!.name).toBe('Music');
    await repo.deleteCollection('col-1');
    expect(await repo.listCollections()).toHaveLength(0);
  });
});

describe('settings', () => {
  it('creates default settings on first read', async () => {
    const settings = await repo.loadSettings();
    expect(settings.theme).toBe('system');
    expect(settings.schemaVersion).toBe(1);
  });

  it('persists updated settings', async () => {
    const settings = await repo.loadSettings();
    await repo.saveSettings({ ...settings, theme: 'dark', accent: 'mint' });
    const reloaded = await repo.loadSettings();
    expect(reloaded.theme).toBe('dark');
    expect(reloaded.accent).toBe('mint');
  });
});

describe('bulk operations', () => {
  it('replaces all data atomically', async () => {
    await repo.putEntry(makeEntry('Old', 0));
    await repo.replaceAllData({
      entries: [makeEntry('New', 0)],
      collections: [collection],
      settings: { ...(await repo.loadSettings()), theme: 'light' },
    });
    const entries = await repo.listEntries();
    expect(entries.map((entry) => entry.name)).toEqual(['New']);
    expect(await repo.listCollections()).toHaveLength(1);
    expect((await repo.loadSettings()).theme).toBe('light');
  });

  it('clears everything', async () => {
    await repo.putEntry(makeEntry('Old', 0));
    await repo.putCollection(collection);
    await repo.clearAllData();
    expect(await repo.listEntries()).toHaveLength(0);
    expect(await repo.listCollections()).toHaveLength(0);
  });
});

describe('helpers', () => {
  it('builds an export bundle with the right envelope', async () => {
    const bundle = repo.buildBundle([makeEntry('A', 0)], [collection], await repo.loadSettings());
    expect(bundle.app).toBe('sitedeck');
    expect(bundle.formatVersion).toBe(1);
    expect(bundle.entries).toHaveLength(1);
    expect(new Date(bundle.exportedAt).getTime()).toBeGreaterThan(0);
  });

  it('names backups by date', () => {
    expect(repo.backupFilename(new Date('2026-03-04T10:00:00Z'))).toBe('sitedeck-backup-2026-03-04.json');
  });

  it('estimates embedded icon bytes', async () => {
    const withIcon: WebsiteEntry = {
      ...makeEntry('A', 0),
      icon: { kind: 'upload', src: `data:image/png;base64,${'A'.repeat(4000)}`, background: 'iris', foreground: '#fff' },
    };
    const estimate = await repo.estimateStorage([withIcon]);
    expect(estimate.iconBytes).toBeGreaterThan(2500);
    expect(estimate.iconBytes).toBeLessThan(3500);
  });
});
