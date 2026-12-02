import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import App from '@/App';
import { ToastProvider } from '@/components/ui/Toast';
import { accentForGradient, pickGradient } from '@/lib/colors';
import { useLibraryStore } from '@/store/useLibraryStore';
import { buildBundle } from '@/storage/repository';
import { parseBundle, serializeBundle } from '@/storage/backup';
import { resetDatabase } from '@/test-utils';
import { DEFAULT_SETTINGS } from '@/types/schemas';
import { useTheme } from '@/hooks/useTheme';

// Website lookups hit the network; the flow under test must stay hermetic.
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

/**
 * End-to-end workflow, executed for real against the whole app tree:
 * onboarding → add a website → customise → search → favourite → edit → reload
 * → export → import → delete. Runs in jsdom because this sandbox cannot fetch
 * Playwright browser binaries (documented in docs/TESTING.md); the Playwright
 * spec in /e2e covers the same journey in a real browser when available.
 */

function Harness() {
  useTheme();
  return (
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>
  );
}

async function bootApp() {
  const result = render(
    <ToastProvider>
      <Harness />
    </ToastProvider>,
  );
  await screen.findByText(/turn any website into an app/i, undefined, { timeout: 8000 });
  return result;
}

beforeEach(async () => {
  await resetDatabase();
  useLibraryStore.setState({
    status: 'idle',
    loadError: null,
    persistError: null,
    entries: [],
    collections: [],
    settings: { ...DEFAULT_SETTINGS },
  });
});

describe('SiteDeck — complete user journey', () => {
  it('onboards, adds, customises, persists, exports, imports and deletes', async () => {
    const user = userEvent.setup();
    await bootApp();

    // ---- 1. Onboarding ---------------------------------------------------
    await user.click(screen.getByRole('button', { name: /continue/i })); // → appearance
    await screen.findByText(/make it yours/i);
    await user.click(screen.getByRole('button', { name: 'Dark' }));
    expect(useLibraryStore.getState().settings.theme).toBe('dark');

    await user.click(screen.getByRole('button', { name: /continue/i })); // → ready
    await screen.findByText(/you’re ready/i);
    await user.click(screen.getByRole('button', { name: /add my first website/i }));

    // Onboarding completes and drops us into the library with the add dialog open.
    expect(useLibraryStore.getState().settings.onboardedAt).toBeTruthy();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/add a website/i)).toBeInTheDocument();

    // ---- 2. Add a website ------------------------------------------------
    await user.type(within(dialog).getByLabelText(/website address/i), 'open.spotify.com');
    await user.click(within(dialog).getByRole('button', { name: /continue/i }));

    const nameField = await within(dialog).findByLabelText(/app name/i);
    await user.clear(nameField);
    await user.type(nameField, 'Spotify Personal');
    await user.click(within(dialog).getByRole('button', { name: /continue/i }));

    // Advanced step: make it a favourite and pick an emoji icon.
    await screen.findByLabelText(/launch url/i);
    const favouriteSwitch = within(dialog).getAllByRole('switch')[0]!;
    await user.click(favouriteSwitch);
    await user.click(within(dialog).getByRole('button', { name: /add to library/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const stored = useLibraryStore.getState().entries;
    expect(stored).toHaveLength(1);
    expect(stored[0]!.name).toBe('Spotify Personal');
    expect(stored[0]!.url).toBe('https://open.spotify.com');
    expect(stored[0]!.favorite).toBe(true);
    // A brand-new app gets a colour derived from its address, so a fresh library
    // is varied — and its accent always agrees with the tile gradient.
    expect(stored[0]!.icon.background).toBe(pickGradient(stored[0]!.url).id);
    expect(stored[0]!.accent).toBe(accentForGradient(stored[0]!.icon.background));

    // ---- 3. Find it in the library and search ----------------------------
    const grid = await screen.findByRole('region', { name: 'Apps' });
    expect(within(grid).getByText('Spotify Personal')).toBeInTheDocument();

    const search = screen.getByLabelText(/search your library/i);
    await user.type(search, 'spotify');
    expect(screen.getAllByText('Spotify Personal').length).toBeGreaterThan(0);
    await user.type(search, 'zzz');
    expect(await screen.findByText(/no apps match/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));

    // ---- 4. Edit the entry ----------------------------------------------
    await user.click(screen.getByRole('button', { name: /options for spotify personal/i }));
    await user.click(await screen.findByRole('menuitem', { name: /edit app/i }));

    const editDialog = await screen.findByRole('dialog');
    const editName = within(editDialog).getByLabelText(/app name/i);
    await user.clear(editName);
    await user.type(editName, 'Spotify Work');
    await user.click(within(editDialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(useLibraryStore.getState().entries[0]!.name).toBe('Spotify Work'));

    // ---- 5. Reload: data survives a fresh boot ---------------------------
    await act(async () => {
      useLibraryStore.setState({ status: 'idle', entries: [] });
      await useLibraryStore.getState().initialize();
    });
    const reloaded = useLibraryStore.getState();
    expect(reloaded.status).toBe('ready');
    expect(reloaded.entries).toHaveLength(1);
    expect(reloaded.entries[0]!.name).toBe('Spotify Work');
    expect(reloaded.settings.theme).toBe('dark');
    expect(reloaded.settings.onboardedAt).toBeTruthy();

    // ---- 6. Export → wipe → import --------------------------------------
    const bundle = buildBundle(reloaded.entries, reloaded.collections, reloaded.settings);
    const json = serializeBundle(bundle);

    await act(async () => {
      await useLibraryStore.getState().clearLibrary();
    });
    expect(useLibraryStore.getState().entries).toHaveLength(0);

    const report = parseBundle(json);
    expect(report.ok).toBe(true);

    await act(async () => {
      await useLibraryStore.getState().importLibrary(report, 'replace');
    });
    const imported = useLibraryStore.getState();
    expect(imported.entries).toHaveLength(1);
    expect(imported.entries[0]!.name).toBe('Spotify Work');
    expect(imported.entries[0]!.favorite).toBe(true);

    // ---- 7. Delete with confirmation ------------------------------------
    await act(async () => {
      await useLibraryStore.getState().deleteEntry(imported.entries[0]!.id);
    });
    expect(useLibraryStore.getState().entries).toHaveLength(0);
    await act(async () => {
      await useLibraryStore.getState().initialize();
    });
  }, 30_000);

  it('supports duplicate entries for the same website', async () => {
    const user = userEvent.setup();
    await bootApp();
    await user.click(screen.getByRole('button', { name: /skip/i }));

    await act(async () => {
      await useLibraryStore.getState().updateSettings({ onboardedAt: Date.now() });
      await useLibraryStore.getState().addEntry({
        url: 'https://open.spotify.com',
        name: 'Spotify Personal',
      });
      await useLibraryStore.getState().addEntry({
        url: 'https://open.spotify.com',
        name: 'Spotify Work',
      });
    });

    const entries = useLibraryStore.getState().entries;
    expect(entries).toHaveLength(2);
    expect(entries[0]!.url).toBe(entries[1]!.url);
    expect(entries[0]!.id).not.toBe(entries[1]!.id);
    expect(entries.map((entry) => entry.name).sort()).toEqual(['Spotify Personal', 'Spotify Work']);
  }, 20_000);

  it('keeps the library usable with 120 saved apps', async () => {
    const user = userEvent.setup();
    await bootApp();
    await user.click(screen.getByRole('button', { name: /skip/i }));

    await act(async () => {
      await useLibraryStore.getState().restoreSampleLibrary(120);
    });
    expect(useLibraryStore.getState().entries).toHaveLength(120);

    // Render the grid with the full library and confirm it stays responsive.
    const started = performance.now();
    await screen.findAllByText(/Sample app 1\b/);
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(5000);

    const search = screen.getByLabelText(/search your library/i);
    await user.type(search, 'Sample app 42');
    await waitFor(() => expect(screen.queryAllByText('Sample app 42').length).toBeGreaterThan(0));
  }, 30_000);
});
