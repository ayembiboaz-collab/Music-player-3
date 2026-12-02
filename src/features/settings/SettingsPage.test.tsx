import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { SettingsPage } from './SettingsPage';
import { useLibraryStore } from '@/store/useLibraryStore';
import { renderWithShell, resetStore, resetDatabase } from '@/test-utils';

beforeEach(async () => {
  await resetDatabase();
  resetStore();
});

describe('SettingsPage', () => {
  it('opens on the General section', async () => {
    renderWithShell(<SettingsPage />, { route: '/settings/general', path: '/settings/:section' });
    expect(await screen.findByText(/opening websites/i)).toBeInTheDocument();
    expect(screen.getByText(/when i open an app/i)).toBeInTheDocument();
  });

  it('switches to Appearance and changes the theme', async () => {
    renderWithShell(<SettingsPage />, { route: '/settings/general', path: '/settings/:section' });
    await userEvent.click(screen.getByRole('button', { name: 'Appearance' }));

    expect(await screen.findByText(/choose how sitedeck looks/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /dark/i }));
    await waitFor(() => expect(useLibraryStore.getState().settings.theme).toBe('dark'));

    await userEvent.click(screen.getByRole('radio', { name: /system/i }));
    await waitFor(() => expect(useLibraryStore.getState().settings.theme).toBe('system'));
  });

  it('changes the accent colour', async () => {
    renderWithShell(<SettingsPage />, { route: '/settings/appearance', path: '/settings/:section' });
    await userEvent.click(await screen.findByRole('button', { name: 'Mint' }));
    await waitFor(() => expect(useLibraryStore.getState().settings.accent).toBe('mint'));
  });

  it('toggles reduce motion', async () => {
    renderWithShell(<SettingsPage />, { route: '/settings/appearance', path: '/settings/:section' });
    const toggle = await screen.findByRole('switch', { name: /reduce motion/i });
    await userEvent.click(toggle);
    await waitFor(() => expect(useLibraryStore.getState().settings.reduceMotion).toBe(true));
  });

  it('shows the privacy promises on the Privacy section', async () => {
    renderWithShell(<SettingsPage />, { route: '/settings/privacy', path: '/settings/:section' });
    expect(await screen.findByText(/what sitedeck never does/i)).toBeInTheDocument();
    expect(screen.getByText(/analytics or telemetry/i)).toBeInTheDocument();
  });

  it('reports real storage actions on the Storage section', async () => {
    renderWithShell(<SettingsPage />, { route: '/settings/storage', path: '/settings/:section' });
    expect(await screen.findByRole('button', { name: /export backup/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /import backup/i })).toBeEnabled();
  });

  it('shows the detected capabilities on the Browser section', async () => {
    renderWithShell(<SettingsPage />, { route: '/settings/browser', path: '/settings/:section' });
    expect(await screen.findByText(/this browser’s capabilities/i)).toBeInTheDocument();
    expect(screen.getByText(/service worker/i)).toBeInTheDocument();
  });

  it('exposes the app version on the About section', async () => {
    renderWithShell(<SettingsPage />, { route: '/settings/about', path: '/settings/:section' });
    expect(await screen.findByText(/version/i)).toBeInTheDocument();
    expect(screen.getByText(/open-source licences/i)).toBeInTheDocument();
  });
});
