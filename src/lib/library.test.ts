import { describe, expect, it } from 'vitest';
import type { Collection, WebsiteEntry } from '@/types';
import { accentForGradient } from '@/lib/colors';
import {
  countByCollection,
  createWebsiteEntry,
  duplicateWebsiteEntry,
  favoriteEntries,
  filterEntries,
  moveEntry,
  newestEntries,
  nextOrder,
  recentEntries,
  renumber,
  resolveOpenMode,
  searchEntries,
  sortCollections,
  sortEntries,
  updateWebsiteEntry,
} from '@/lib/library';

const NOW = 1_700_000_000_000;

function entry(overrides: Partial<WebsiteEntry> & { name: string; order: number }): WebsiteEntry {
  return createWebsiteEntry(
    { url: `https://${overrides.name.toLowerCase().replace(/\s+/g, '')}.com`, name: overrides.name },
    { id: `id-${overrides.name}`, now: NOW, order: overrides.order },
  ) as WebsiteEntry;
}

describe('createWebsiteEntry', () => {
  it('derives a name and icon from the URL when none is given', () => {
    const created = createWebsiteEntry({ url: 'https://open.spotify.com' }, { now: NOW });
    expect(created.name).toBe('Spotify');
    expect(created.icon.kind).toBe('letter');
    expect(created.icon.letter).toBe('S');
    expect(created.url).toBe('https://open.spotify.com');
    expect(created.openCount).toBe(0);
    expect(created.favorite).toBe(false);
    expect(created.createdAt).toBe(NOW);
    expect(created.preferences).toMatchObject({ openMode: 'ask', zoom: 100, strictSandbox: false });
  });

  it('applies supplied values and normalises the URL', () => {
    const created = createWebsiteEntry(
      {
        url: 'spotify.com/',
        name: '  Spotify Personal  ',
        description: 'Main account',
        accent: 'rose',
        favorite: true,
        collectionIds: ['a', 'a', 'b'],
        launchUrl: 'https://open.spotify.com/collection/albums',
        preferences: { zoom: 80, strictSandbox: true },
      },
      { now: NOW, order: 4, id: 'fixed' },
    );
    expect(created.id).toBe('fixed');
    expect(created.name).toBe('Spotify Personal');
    expect(created.url).toBe('https://spotify.com');
    expect(created.launchUrl).toBe('https://open.spotify.com/collection/albums');
    expect(created.collectionIds).toEqual(['a', 'b']);
    expect(created.order).toBe(4);
    expect(created.preferences.zoom).toBe(80);
    expect(created.preferences.strictSandbox).toBe(true);
  });

  it('allows duplicate entries for the same domain with different ids', () => {
    const a = createWebsiteEntry({ url: 'https://open.spotify.com', name: 'Spotify Work' }, { now: NOW });
    const b = createWebsiteEntry({ url: 'https://open.spotify.com', name: 'Spotify Personal' }, { now: NOW });
    expect(a.url).toBe(b.url);
    expect(a.id).not.toBe(b.id);
    expect(a.name).not.toBe(b.name);
  });

  it('rejects an unsafe URL by falling back to the raw string rather than crashing', () => {
    // The form layer validates first; this documents the defensive behaviour.
    const created = createWebsiteEntry({ url: 'javascript:alert(1)' }, { now: NOW });
    expect(created.url).toBe('javascript:alert(1)');
  });
});

describe('updateWebsiteEntry', () => {
  it('merges preferences and bumps updatedAt', () => {
    const original = createWebsiteEntry({ url: 'https://example.com' }, { now: NOW, id: 'x' });
    const updated = updateWebsiteEntry(original, { preferences: { keepAwake: true } }, NOW + 1000);
    expect(updated.preferences.keepAwake).toBe(true);
    expect(updated.preferences.openMode).toBe('ask');
    expect(updated.updatedAt).toBe(NOW + 1000);
    expect(updated.id).toBe('x');
  });

  it('normalises a new URL and can clear launchUrl', () => {
    const original = createWebsiteEntry(
      { url: 'https://example.com', launchUrl: 'https://example.com/deep' },
      { now: NOW },
    );
    const updated = updateWebsiteEntry(original, { url: 'https://other.com/', launchUrl: '' });
    expect(updated.url).toBe('https://other.com');
    expect(updated.launchUrl).toBeUndefined();
  });

  it('ignores an empty name instead of saving a blank label', () => {
    const original = createWebsiteEntry({ url: 'https://example.com', name: 'Example' }, { now: NOW });
    const updated = updateWebsiteEntry(original, { name: '   ' });
    expect(updated.name).toBe('Example');
  });
});

describe('sorting and grouping', () => {
  const list = [
    entry({ name: 'Charlie', order: 2 }),
    entry({ name: 'alpha', order: 0 }),
    entry({ name: 'Bravo', order: 1 }),
  ];

  it('sorts manually, alphabetically, by recency and by creation', () => {
    expect(sortEntries(list, 'manual').map((item) => item.name)).toEqual(['alpha', 'Bravo', 'Charlie']);
    expect(sortEntries(list, 'alphabetical').map((item) => item.name)).toEqual([
      'alpha',
      'Bravo',
      'Charlie',
    ]);
    const recent = sortEntries(
      list.map((item, index) => ({ ...item, lastOpenedAt: NOW - index * 10 })),
      'recent',
    );
    expect(recent[0]!.name).toBe('Charlie');
    expect(sortEntries(list, 'created').length).toBe(3);
  });

  it('does not mutate the input array', () => {
    const copy = [...list];
    sortEntries(list, 'alphabetical');
    expect(list).toEqual(copy);
  });

  it('computes the next order value', () => {
    expect(nextOrder(list)).toBe(3);
    expect(nextOrder([])).toBe(0);
  });

  it('favourites and recents filter correctly', () => {
    const withFavourites = list.map((item, index) => ({ ...item, favorite: index === 1 }));
    expect(favoriteEntries(withFavourites).map((item) => item.name)).toEqual(['alpha']);

    const opened = list.map((item, index) => ({
      ...item,
      lastOpenedAt: index === 2 ? NOW : undefined,
    }));
    expect(recentEntries(opened).map((item) => item.name)).toEqual(['Bravo']);
    expect(recentEntries(opened, 0)).toEqual([]);
  });

  it('newestEntries sorts by creation date', () => {
    const a = createWebsiteEntry({ url: 'https://a.com', name: 'A' }, { now: NOW });
    const b = createWebsiteEntry({ url: 'https://b.com', name: 'B' }, { now: NOW + 5000 });
    expect(newestEntries([a, b])[0]!.name).toBe('B');
  });

  it('counts apps per collection', () => {
    const entries = [
      { ...entry({ name: 'One', order: 0 }), collectionIds: ['work', 'music'] },
      { ...entry({ name: 'Two', order: 1 }), collectionIds: ['work'] },
    ];
    expect(countByCollection(entries)).toEqual({ work: 2, music: 1 });
  });
});

describe('search and filter', () => {
  const entries = [
    { ...entry({ name: 'Spotify', order: 0 }), description: 'Music and podcasts', favorite: true },
    { ...entry({ name: 'YouTube', order: 1 }), preferences: { ...entry({ name: 'x', order: 9 }).preferences, notes: 'watch later' } },
    { ...entry({ name: 'Discord', order: 2 }), collectionIds: ['chat'] },
  ];

  it('returns everything for an empty query', () => {
    expect(searchEntries(entries, '  ')).toHaveLength(3);
  });

  it('ranks prefix matches above substring matches', () => {
    const result = searchEntries(entries, 'you');
    expect(result[0]!.name).toBe('YouTube');
  });

  it('matches descriptions, notes, domains and collection ids', () => {
    expect(searchEntries(entries, 'podcasts')[0]!.name).toBe('Spotify');
    expect(searchEntries(entries, 'watch later')[0]!.name).toBe('YouTube');
    expect(searchEntries(entries, 'discord.com')[0]!.name).toBe('Discord');
    expect(searchEntries(entries, 'chat')[0]!.name).toBe('Discord');
  });

  it('is case insensitive', () => {
    expect(searchEntries(entries, 'SPOTIFY')[0]!.name).toBe('Spotify');
  });

  it('filters by favourites and collection', () => {
    expect(filterEntries(entries, { favoritesOnly: true }).map((item) => item.name)).toEqual(['Spotify']);
    expect(filterEntries(entries, { collectionId: 'chat' }).map((item) => item.name)).toEqual(['Discord']);
    expect(filterEntries(entries, { query: 'spo', favoritesOnly: true })).toHaveLength(1);
    expect(filterEntries(entries, { query: 'nothing-here' })).toHaveLength(0);
  });
});

describe('ordering operations', () => {
  const list = [entry({ name: 'A', order: 0 }), entry({ name: 'B', order: 1 }), entry({ name: 'C', order: 2 })];

  it('moves an entry to another position and renumbers densely', () => {
    const moved = moveEntry(list, 'id-C', 'id-A');
    expect(moved.map((item) => item.name)).toEqual(['C', 'A', 'B']);
    expect(moved.map((item) => item.order)).toEqual([0, 1, 2]);
  });

  it('is a no-op for unknown ids or identical source and target', () => {
    expect(moveEntry(list, 'id-A', 'id-A')).toBe(list);
    expect(moveEntry(list, 'nope', 'id-A')).toBe(list);
  });

  it('renumber closes gaps left by deletions', () => {
    const gappy = [
      { ...entry({ name: 'A', order: 0 }) },
      { ...entry({ name: 'B', order: 7 }) },
      { ...entry({ name: 'C', order: 12 }) },
    ];
    expect(renumber(gappy).map((item) => item.order)).toEqual([0, 1, 2]);
  });
});

describe('duplicates and launch mode', () => {
  it('duplicateWebsiteEntry gets a new id, suffix and reset state', () => {
    const original = createWebsiteEntry(
      { url: 'https://example.com', name: 'Example', favorite: true },
      { now: NOW, id: 'orig' },
    );
    const copy = duplicateWebsiteEntry(original, 3, NOW + 10);
    expect(copy.id).not.toBe('orig');
    expect(copy.name).toBe('Example copy');
    expect(copy.order).toBe(3);
    expect(copy.favorite).toBe(false);
    expect(copy.openCount).toBe(0);
  });

  it('resolveOpenMode honours per-app, then global, then learned behaviour', () => {
    const base = createWebsiteEntry({ url: 'https://example.com' }, { now: NOW });
    expect(resolveOpenMode(base, 'external')).toBe('external');
    expect(resolveOpenMode(base, 'ask')).toBe('embedded');
    expect(
      resolveOpenMode(
        { ...base, preferences: { ...base.preferences, lastEmbedOutcome: 'blocked' } },
        'ask',
      ),
    ).toBe('external');
    expect(
      resolveOpenMode({ ...base, preferences: { ...base.preferences, openMode: 'embedded' } }, 'external'),
    ).toBe('embedded');
  });
});

describe('generated appearance', () => {
  it('derives the tile gradient from the address, so tiles are not all identical', () => {
    const gradients = new Set(
      [
        'https://open.spotify.com',
        'https://music.youtube.com',
        'https://news.ycombinator.com',
        'https://github.com',
        'https://linear.app',
        'https://readwise.io',
      ].map((url) => createWebsiteEntry({ url }, { now: NOW }).icon.background),
    );
    expect(gradients.size).toBeGreaterThan(3);
  });

  it('keeps the accent in the same colour family as the generated icon', () => {
    const entry = createWebsiteEntry({ url: 'https://example.com' }, { now: NOW });
    expect(entry.accent).toBe(accentForGradient(entry.icon.background));
  });

  it('respects an explicit accent and icon', () => {
    const entry = createWebsiteEntry(
      { url: 'https://example.com', accent: 'rose', icon: { kind: 'emoji', emoji: '🎧', background: 'amber', foreground: '#231503' } },
      { now: NOW },
    );
    expect(entry.accent).toBe('rose');
    expect(entry.icon.kind).toBe('emoji');
  });
});

describe('collections', () => {
  it('sortCollections orders by position', () => {
    const collections: Collection[] = [
      { id: 'b', name: 'B', color: 'iris', order: 2, createdAt: NOW, updatedAt: NOW },
      { id: 'a', name: 'A', color: 'iris', order: 1, createdAt: NOW, updatedAt: NOW },
    ];
    expect(sortCollections(collections).map((item) => item.id)).toEqual(['a', 'b']);
  });
});
