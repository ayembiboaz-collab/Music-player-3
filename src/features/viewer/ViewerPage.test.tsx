import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WebsiteEntry } from '@/types';
import { ViewerPage } from './ViewerPage';
import { useLibraryStore } from '@/store/useLibraryStore';
import { createWebsiteEntry } from '@/lib/library';
import { renderWithShell, resetStore, resetDatabase } from '@/test-utils';

const NOW = 1_700_000_000_000;

function makeEntry(overrides: Partial<WebsiteEntry> = {}): WebsiteEntry {
  return {
    ...createWebsiteEntry({ url: 'https://blocked.example.com', name: 'Blocked Site' }, { now: NOW, id: 'app-1' }),
    ...overrides,
  };
}

beforeEach(async () => {
  await resetDatabase();
  resetStore();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function renderViewer() {
  return renderWithShell(<ViewerPage />, { route: '/app/app-1', path: '/app/:id' });
}

describe('ViewerPage', () => {
  it('renders the site in a sandboxed frame with a title and controls', () => {
    useLibraryStore.setState({ entries: [makeEntry()] });
    const { container } = renderViewer();

    const frame = container.querySelector('iframe');
    expect(frame).not.toBeNull();
    expect(frame).toHaveAttribute('src', 'https://blocked.example.com');
    expect(frame).toHaveAttribute('title', 'Blocked Site');
    // Same-origin is allowed by default so logins work…
    expect(frame?.getAttribute('sandbox')).toContain('allow-same-origin');
    expect(frame?.getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin');

    expect(screen.getByRole('button', { name: /back to library/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /open in a new tab/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /open in browser/i })).toBeInTheDocument();
  });

  it('drops allow-same-origin in strict privacy mode', () => {
    const entry = makeEntry();
    useLibraryStore.setState({
      entries: [{ ...entry, preferences: { ...entry.preferences, strictSandbox: true } }],
    });
    const { container } = renderViewer();
    const sandbox = container.querySelector('iframe')?.getAttribute('sandbox') ?? '';
    expect(sandbox).not.toContain('allow-same-origin');
    expect(sandbox).toContain('allow-scripts');
    expect(screen.getByText(/strict privacy/i)).toBeInTheDocument();
  });

  it('explains a blocked embed and offers a real way out', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    useLibraryStore.setState({ entries: [makeEntry()] });
    renderViewer();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9500);
    });

    expect(await screen.findByText(/won’t load inside sitedeck/i)).toBeInTheDocument();
    expect(screen.getByText(/frame-ancestors/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /open blocked\.example\.com/i })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /try again/i })).toBeInTheDocument();

    // The viewer remembers the outcome so future launches skip the frame.
    await waitFor(() =>
      expect(useLibraryStore.getState().entries[0]!.preferences.lastEmbedOutcome).toBe('blocked'),
    );
  });

  it('marks a framed site as loadable once the frame fires load', async () => {
    useLibraryStore.setState({ entries: [makeEntry()] });
    const { container } = renderViewer();
    const frame = container.querySelector('iframe')!;
    await act(async () => {
      frame.dispatchEvent(new Event('load'));
    });
    await waitFor(() =>
      expect(useLibraryStore.getState().entries[0]!.preferences.lastEmbedOutcome).toBe('framed'),
    );
  });

  it('shows an external launch screen for apps set to open in a tab', () => {
    const entry = makeEntry();
    useLibraryStore.setState({
      entries: [{ ...entry, preferences: { ...entry.preferences, openMode: 'external' } }],
    });
    const { container } = renderViewer();
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByText(/set to open in a browser tab/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /open blocked\.example\.com/i })).toBeInTheDocument();
  });

  it('handles a deleted or unknown app gracefully', async () => {
    renderViewer();
    expect(await screen.findByText(/no longer in your library/i)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /back to library/i }));
    expect(screen.getByTestId('fallback-route')).toBeInTheDocument();
  });
});
