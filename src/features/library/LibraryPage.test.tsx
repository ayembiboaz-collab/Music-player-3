import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Collection, WebsiteEntry } from '@/types';
import { LibraryPage } from './LibraryPage';
import { useLibraryStore } from '@/store/useLibraryStore';
import { createWebsiteEntry } from '@/lib/library';
import { renderWithShell, resetStore, resetDatabase } from '@/test-utils';

// The Add dialog performs a network lookup; tests must stay hermetic.
vi.mock('@/lib/siteInfo', () => ({
  lookupSiteInfo: vi.fn(async (url: string) => ({
    normalizedUrl: url,
    title: 'Mocked Site',
    icon: null,
    inspected: false,
    warnings: [],
  })),
  resolveFavicon: vi.fn(async () => null),
  provisionalName: () => 'Mocked',
}));

const NOW = 1_700_000_000_000;

function entry(name: string, url: string, order: number, extra: Partial<WebsiteEntry> = {}): WebsiteEntry {
  return { ...createWebsiteEntry({ url, name }, { now: NOW, order, id: `id-${name}` }), ...extra };
}

const spotify = entry('Spotify', 'https://open.spotify.com', 0, { favorite: true });
const youtube = entry('YouTube', 'https://youtube.com', 1);
const discord = entry('Discord', 'https://discord.com', 2, { collectionIds: ['col-chat'] });
const collection: Collection = {
  id: 'col-chat',
  name: 'Chat',
  color: 'iris',
  order: 0,
  createdAt: NOW,
  updatedAt: NOW,
};

beforeEach(async () => {
  await resetDatabase();
  resetStore();
});

describe('LibraryPage — empty state', () => {
  it('invites the user to add their first website', async () => {
    renderWithShell(<LibraryPage />);
    expect(await screen.findByText(/your library is empty/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add your first website/i })).toBeInTheDocument();
  });

  it('opens the add dialog from the empty state', async () => {
    renderWithShell(<LibraryPage />);
    await userEvent.click(screen.getByRole('button', { name: /add your first website/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText(/website address/i)).toBeInTheDocument();
  });
});

describe('LibraryPage — content and search', () => {
  beforeEach(() => {
    useLibraryStore.setState({ entries: [spotify, youtube, discord], collections: [collection] });
  });

  it('lists every app', () => {
    renderWithShell(<LibraryPage />);
    const grid = within(screen.getByRole('region', { name: 'Apps' }));
    expect(grid.getByText('Spotify')).toBeInTheDocument();
    expect(grid.getByText('YouTube')).toBeInTheDocument();
    expect(grid.getByText('Discord')).toBeInTheDocument();
    expect(screen.getByText(/3 apps/)).toBeInTheDocument();
  });

  it('shows a favourites shelf above the full library', () => {
    renderWithShell(<LibraryPage />);
    expect(screen.getByRole('region', { name: 'Favourites' })).toBeInTheDocument();
  });

  it('filters as you type and shows a friendly empty result', async () => {
    renderWithShell(<LibraryPage />);
    const search = screen.getByLabelText(/search your library/i);
    await userEvent.type(search, 'disc');
    await waitFor(() => expect(screen.queryByText('Spotify')).toBeNull());
    expect(screen.getAllByText('Discord').length).toBeGreaterThan(0);

    await userEvent.clear(search);
    await userEvent.type(search, 'zzzz');
    expect(await screen.findByText(/no apps match/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect((await screen.findAllByText('Spotify')).length).toBeGreaterThan(0);
  });

  it('filters by collection chip', async () => {
    renderWithShell(<LibraryPage />);
    await userEvent.click(screen.getByRole('button', { name: /chat/i }));
    await waitFor(() => expect(screen.queryByText('Spotify')).toBeNull());
    expect(screen.getAllByText('Discord').length).toBeGreaterThan(0);
  });

  it('sorts alphabetically when requested', async () => {
    renderWithShell(<LibraryPage />);
    await userEvent.click(screen.getByRole('button', { name: /sort apps/i }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /a → z/i }));
    await waitFor(() => expect(useLibraryStore.getState().settings.sortMode).toBe('alphabetical'));
  });

  it('opens the viewer route when a card is activated', async () => {
    renderWithShell(<LibraryPage />, {
      extraRoutes: [{ path: '/app/:id', element: <div>VIEWER</div> }],
    });
    await userEvent.click(screen.getByRole('button', { name: /open spotify/i }));
    expect(await screen.findByText('VIEWER')).toBeInTheDocument();
  });

  it('toggles a favourite from the card menu', async () => {
    renderWithShell(<LibraryPage />);
    await userEvent.click(screen.getByRole('button', { name: /options for youtube/i }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /add to favourites/i }));
    await waitFor(() =>
      expect(useLibraryStore.getState().entries.find((item) => item.id === 'id-YouTube')?.favorite).toBe(
        true,
      ),
    );
  });

  it('deletes an app after confirmation', async () => {
    renderWithShell(<LibraryPage />);
    await userEvent.click(screen.getByRole('button', { name: /options for discord/i }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /^delete$/i }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/delete discord\?/i)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: /delete app/i }));

    await waitFor(() => expect(screen.queryAllByText('Discord')).toHaveLength(0));
    expect(useLibraryStore.getState().entries).toHaveLength(2);
  });
});

describe('LibraryPage — scoped modes', () => {
  it('shows only favourites in favourites mode', () => {
    useLibraryStore.setState({ entries: [spotify, youtube], collections: [] });
    renderWithShell(<LibraryPage mode="favorites" />);
    expect(screen.getByRole('heading', { name: 'Favourites' })).toBeInTheDocument();
    expect(screen.getByText('Spotify')).toBeInTheDocument();
    expect(screen.queryByText('YouTube')).toBeNull();
  });

  it('explains an empty favourites view', () => {
    useLibraryStore.setState({ entries: [youtube], collections: [] });
    renderWithShell(<LibraryPage mode="favorites" />);
    expect(screen.getByText(/no favourites yet/i)).toBeInTheDocument();
  });

  it('scopes to a collection route', () => {
    useLibraryStore.setState({ entries: [spotify, discord], collections: [collection] });
    renderWithShell(<LibraryPage mode="collection" />, {
      route: '/collections/col-chat',
      path: '/collections/:collectionId',
    });
    expect(screen.getByRole('heading', { name: 'Chat' })).toBeInTheDocument();
    expect(screen.getByText('Discord')).toBeInTheDocument();
    expect(screen.queryByText('Spotify')).toBeNull();
  });

  it('opens the add dialog when the URL asks for it', async () => {
    renderWithShell(<LibraryPage />, { route: '/library?add=1' });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});
