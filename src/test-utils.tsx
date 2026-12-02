import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { ToastProvider } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Misc';
import type { AppShellContext } from '@/components/AppShell';
import { DEFAULT_SETTINGS } from '@/types/schemas';
import { useLibraryStore } from '@/store/useLibraryStore';
import { closeDB } from '@/storage/db';
import { clearAllData } from '@/storage/repository';
import type { Settings } from '@/types';

/** Wipe IndexedDB between tests (fake-indexeddb is process-global). */
export async function resetDatabase(): Promise<void> {
  await closeDB();
  await clearAllData();
}

/** Put the store in a known, ready state without touching storage. */
export function resetStore(settings: Partial<Settings> = {}): void {
  useLibraryStore.setState({
    status: 'ready',
    loadError: null,
    persistError: null,
    entries: [],
    collections: [],
    settings: { ...DEFAULT_SETTINGS, ...settings },
  });
}

export interface ShellRenderResult extends RenderResult {
  shellContext: AppShellContext;
}

/**
 * Render a route inside the same providers the real app uses, with a layout
 * route supplying the shell context that `useOutletContext` expects.
 */
export function renderWithShell(
  ui: ReactNode,
  options: { route?: string; path?: string; extraRoutes?: Array<{ path: string; element: ReactNode }> } = {},
): ShellRenderResult {
  const { route = '/library', path = '/library', extraRoutes = [] } = options;
  const shellContext: AppShellContext = {
    openInstallGuide: vi.fn(),
    openCommandPalette: vi.fn(),
    openAddWebsite: vi.fn(),
  };

  const result = render(
    <ToastProvider>
      <TooltipProvider>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route element={<Outlet context={shellContext} />}>
              <Route path={path} element={ui} />
              {extraRoutes.map((extra) => (
                <Route key={extra.path} path={extra.path} element={extra.element} />
              ))}
              <Route path="*" element={<div data-testid="fallback-route" />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </ToastProvider>,
  );

  return Object.assign(result, { shellContext });
}

/** Render without any router-provided shell context (for leaf components). */
export function renderPlain(ui: ReactElement): RenderResult {
  return render(
    <ToastProvider>
      <TooltipProvider>{ui}</TooltipProvider>
    </ToastProvider>,
  );
}
