import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { WebsiteEntry } from '@/types';
import { WebsiteCard, WebsiteRow } from './WebsiteCard';
import { createWebsiteEntry } from '@/lib/library';
import { renderPlain } from '@/test-utils';

const entry: WebsiteEntry = {
  ...createWebsiteEntry(
    { url: 'https://open.spotify.com', name: 'Spotify Personal', description: 'Main account' },
    { now: 1_700_000_000_000, id: 'app-1', order: 0 },
  ),
  favorite: true,
};

function actions() {
  return {
    onOpen: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onToggleFavorite: vi.fn(),
    onDuplicate: vi.fn(),
    onCopyLink: vi.fn(),
  };
}

describe('WebsiteCard', () => {
  it('shows the name, domain and favourite marker', () => {
    renderPlain(
      <WebsiteCard entry={entry} view="grid-lg" shape="squircle" showDomain {...actions()} />,
    );
    expect(screen.getByText('Spotify Personal')).toBeInTheDocument();
    expect(screen.getByText('open.spotify.com')).toBeInTheDocument();
    expect(screen.getByLabelText('Favourite')).toBeInTheDocument();
  });

  it('calls onOpen when the tile is activated', async () => {
    const handlers = actions();
    renderPlain(<WebsiteCard entry={entry} view="grid-lg" shape="squircle" showDomain {...handlers} />);
    await userEvent.click(screen.getByRole('button', { name: /open spotify personal/i }));
    expect(handlers.onOpen).toHaveBeenCalledTimes(1);
  });

  it('opens the options menu with working actions', async () => {
    const handlers = actions();
    renderPlain(<WebsiteCard entry={entry} view="grid-lg" shape="squircle" showDomain {...handlers} />);

    await userEvent.click(screen.getByRole('button', { name: /options for spotify personal/i }));
    await waitFor(() => expect(screen.getByRole('menu')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('menuitem', { name: /edit app/i }));
    expect(handlers.onEdit).toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: /options for spotify personal/i }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /delete/i }));
    expect(handlers.onDelete).toHaveBeenCalled();
  });

  it('hides the domain in compact view', () => {
    renderPlain(
      <WebsiteCard entry={entry} view="grid-sm" shape="circle" showDomain {...actions()} />,
    );
    expect(screen.queryByText('open.spotify.com')).toBeNull();
  });
});

describe('WebsiteRow', () => {
  it('renders list details and last-opened state', () => {
    renderPlain(<WebsiteRow entry={entry} shape="squircle" {...actions()} />);
    expect(screen.getByText('Spotify Personal')).toBeInTheDocument();
    expect(screen.getByText('Main account')).toBeInTheDocument();
    expect(screen.getByText('Not opened yet')).toBeInTheDocument();
  });

  it('exposes a menu with favourite toggle', async () => {
    const handlers = actions();
    renderPlain(<WebsiteRow entry={entry} shape="squircle" {...handlers} />);
    await userEvent.click(screen.getByRole('button', { name: /options for spotify personal/i }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /remove from favourites/i }));
    expect(handlers.onToggleFavorite).toHaveBeenCalled();
  });
});
