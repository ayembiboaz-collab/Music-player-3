import { describe, expect, it } from 'vitest';
import type { Collection, ExportBundle, WebsiteEntry } from '@/types';
import { mergeLibraries, parseBundle, serializeBundle } from '@/storage/backup';
import { createWebsiteEntry } from '@/lib/library';

const NOW = 1_700_000_000_000;

function makeEntry(name: string, url: string, order = 0): WebsiteEntry {
  return createWebsiteEntry({ url, name }, { now: NOW, order, id: `id-${name}` });
}

function makeBundle(entries: unknown[], collections: unknown[] = []): string {
  return JSON.stringify({
    app: 'sitedeck',
    formatVersion: 1,
    exportedAt: new Date(NOW).toISOString(),
    entries,
    collections,
  });
}

describe('parseBundle — valid backups', () => {
  it('parses a complete backup', () => {
    const entry = makeEntry('Spotify', 'https://open.spotify.com');
    const collection: Collection = {
      id: 'col-1',
      name: 'Music',
      color: 'iris',
      order: 0,
      createdAt: NOW,
      updatedAt: NOW,
    };
    const report = parseBundle(makeBundle([entry], [collection]), NOW);
    expect(report.ok).toBe(true);
    expect(report.entries).toHaveLength(1);
    expect(report.entries[0]!.name).toBe('Spotify');
    expect(report.collections).toHaveLength(1);
    expect(report.skippedEntries).toBe(0);
  });

  it('round-trips through serialize → parse', () => {
    const entry = makeEntry('Example', 'https://example.com');
    const bundle: ExportBundle = {
      app: 'sitedeck',
      formatVersion: 1,
      exportedAt: new Date(NOW).toISOString(),
      entries: [entry],
      collections: [],
    };
    const report = parseBundle(serializeBundle(bundle), NOW);
    expect(report.ok).toBe(true);
    expect(report.entries[0]!.url).toBe('https://example.com');
  });

  it('accepts settings in the bundle', () => {
    const payload = JSON.parse(makeBundle([makeEntry('A', 'https://a.com')]));
    payload.settings = { theme: 'dark', accent: 'rose', libraryView: 'list' };
    const report = parseBundle(JSON.stringify(payload), NOW);
    expect(report.ok).toBe(true);
    expect(report.settings).toMatchObject({ theme: 'dark', accent: 'rose', libraryView: 'list' });
    // Missing keys fall back to defaults rather than becoming undefined.
    expect(report.settings?.showRecents).toBe(true);
  });
});

describe('parseBundle — rejected or partially valid input', () => {
  it('rejects non-JSON', () => {
    const report = parseBundle('not json at all');
    expect(report.ok).toBe(false);
    expect(report.error).toMatch(/valid JSON/i);
  });

  it('rejects JSON that is not a SiteDeck backup', () => {
    expect(parseBundle(JSON.stringify({ hello: 'world' })).ok).toBe(false);
    expect(parseBundle(JSON.stringify({ app: 'other', formatVersion: 1, entries: [] })).ok).toBe(false);
  });

  it('rejects empty input', () => {
    expect(parseBundle('').ok).toBe(false);
  });

  it('skips entries with dangerous or invalid URLs but keeps the rest', () => {
    const payload = JSON.parse(
      makeBundle([
        makeEntry('Good', 'https://good.com'),
        { id: 'bad-1', name: 'Bad', url: 'javascript:alert(1)', createdAt: NOW, updatedAt: NOW, icon: {}, preferences: {} },
        { id: 'bad-2', name: 'Bad 2', url: 'file:///etc/passwd', createdAt: NOW, updatedAt: NOW, icon: {}, preferences: {} },
        { id: 'bad-3', name: 'Bad 3', createdAt: NOW, updatedAt: NOW },
      ]),
    );
    const report = parseBundle(JSON.stringify(payload), NOW);
    expect(report.ok).toBe(true);
    expect(report.entries).toHaveLength(1);
    expect(report.entries[0]!.name).toBe('Good');
    expect(report.skippedEntries).toBe(3);
  });

  it('sanitises icon sources: HTML data URLs are dropped, images are kept', () => {
    const payload = JSON.parse(
      makeBundle([
        {
          id: 'a',
          name: 'With HTML icon',
          url: 'https://a.com',
          icon: { kind: 'upload', src: 'data:text/html;base64,PHNjcmlwdD48L3NjcmlwdD4=' },
          preferences: {},
        },
        {
          id: 'b',
          name: 'With image icon',
          url: 'https://b.com',
          icon: { kind: 'upload', src: 'data:image/png;base64,iVBORw0KGgo=' },
          preferences: {},
        },
        {
          id: 'c',
          name: 'With script icon',
          url: 'https://c.com',
          icon: { kind: 'favicon', src: 'javascript:alert(1)' },
          preferences: {},
        },
      ]),
    );
    const report = parseBundle(JSON.stringify(payload), NOW);
    expect(report.ok).toBe(true);
    expect(report.entries[0]!.icon.src).toBeUndefined();
    expect(report.entries[1]!.icon.src).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(report.entries[2]!.icon.src).toBeUndefined();
  });

  it('clamps zoom, truncates text and fills defaults for missing fields', () => {
    const payload = JSON.parse(
      makeBundle([
        {
          id: 'a',
          name: 'x'.repeat(200),
          url: 'https://a.com',
          description: 'y'.repeat(1000),
          preferences: { zoom: 900 },
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]),
    );
    const report = parseBundle(JSON.stringify(payload), NOW);
    expect(report.entries[0]!.name).toHaveLength(80);
    expect(report.entries[0]!.description).toHaveLength(400);
    expect(report.entries[0]!.preferences.zoom).toBe(200);
    expect(report.entries[0]!.favorite).toBe(false);
    expect(report.entries[0]!.openCount).toBe(0);
  });

  it('regenerates duplicate ids instead of silently overwriting', () => {
    const entry = makeEntry('Dup', 'https://dup.com');
    const report = parseBundle(makeBundle([entry, { ...entry }]), NOW);
    expect(report.entries).toHaveLength(2);
    expect(report.entries[0]!.id).not.toBe(report.entries[1]!.id);
  });

  it('prunes collection references that are not in the file', () => {
    const entry = { ...makeEntry('A', 'https://a.com'), collectionIds: ['ghost', 'real'] };
    const collection: Collection = {
      id: 'real',
      name: 'Real',
      color: 'iris',
      order: 0,
      createdAt: NOW,
      updatedAt: NOW,
    };
    const report = parseBundle(makeBundle([entry], [collection]), NOW);
    expect(report.entries[0]!.collectionIds).toEqual(['real']);
  });

  it('explains when nothing usable was found', () => {
    const report = parseBundle(makeBundle([{ id: 'x', name: 'Bad', url: 'nope' }]), NOW);
    expect(report.ok).toBe(false);
    expect(report.error).toMatch(/No usable website entries/i);
    expect(report.skippedEntries).toBe(1);
  });
});

describe('mergeLibraries', () => {
  const mine = { entries: [makeEntry('Spotify', 'https://open.spotify.com')], collections: [] };
  const theirs = {
    entries: [makeEntry('Spotify', 'https://open.spotify.com'), makeEntry('Reddit', 'https://reddit.com')],
    collections: [],
  };

  it('merge keeps existing entries and adds new ones', () => {
    const result = mergeLibraries(mine, theirs, 'merge');
    expect(result.entries).toHaveLength(2);
    expect(result.added).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.entries.map((entry) => entry.name)).toContain('Reddit');
  });

  it('merge assigns fresh order values after the existing maximum', () => {
    const result = mergeLibraries(
      { entries: [makeEntry('A', 'https://a.com', 5)], collections: [] },
      { entries: [makeEntry('B', 'https://b.com', 0)], collections: [] },
      'merge',
    );
    const added = result.entries.find((entry) => entry.name === 'B');
    expect(added?.order).toBe(6);
  });

  it('replace discards the existing library', () => {
    const result = mergeLibraries(mine, theirs, 'replace');
    expect(result.entries).toHaveLength(2);
    expect(result.added).toBe(2);
  });

  it('merge appends new collections without duplicating existing ones', () => {
    const existing: Collection = {
      id: 'c1',
      name: 'Work',
      color: 'iris',
      order: 0,
      createdAt: NOW,
      updatedAt: NOW,
    };
    const incoming: Collection = { ...existing, name: 'Work (imported)' };
    const fresh: Collection = { ...existing, id: 'c2', name: 'Music' };
    const result = mergeLibraries(
      { entries: [], collections: [existing] },
      { entries: [], collections: [incoming, fresh] },
      'merge',
    );
    expect(result.collections.map((collection) => collection.id)).toEqual(['c1', 'c2']);
  });
});
