import { useCallback, useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { AmbientBackground } from './AmbientBackground';
import { BottomNav, SideNav } from './Navigation';
import { CommandPalette } from './CommandPalette';
import { InstallGuide } from './InstallGuide';
import { UpdatePrompt } from './UpdatePrompt';
import { useToast } from './ui/Toast';
import { useLibraryStore } from '@/store/useLibraryStore';

export interface AppShellContext {
  openInstallGuide: () => void;
  openCommandPalette: () => void;
  openAddWebsite: () => void;
}

/** The persistent frame: navigation, ambient light, global overlays. */
export function AppShell() {
  const navigate = useNavigate();
  const toast = useToast();
  const persistError = useLibraryStore((state) => state.persistError);
  const clearPersistError = useLibraryStore((state) => state.clearPersistError);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);

  const openAddWebsite = useCallback(() => navigate('/library?add=1'), [navigate]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
      if (meta && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        openAddWebsite();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openAddWebsite]);

  // Storage failures are surfaced once, with a clear explanation.
  useEffect(() => {
    if (!persistError) return;
    toast.error('Changes could not be saved', persistError);
    clearPersistError();
  }, [persistError, toast, clearPersistError]);

  const context: AppShellContext = {
    openInstallGuide: () => setInstallOpen(true),
    openCommandPalette: () => setPaletteOpen(true),
    openAddWebsite,
  };

  return (
    <div className="flex min-h-dvh">
      <AmbientBackground />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-surface-solid focus:px-4 focus:py-2 focus:text-[15px] focus:text-ink focus:shadow-float"
      >
        Skip to content
      </a>
      <SideNav onAdd={openAddWebsite} onOpenPalette={() => setPaletteOpen(true)} />
      <main
        id="main-content"
        className="min-w-0 flex-1 pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-0"
      >
        <Outlet context={context} />
      </main>
      <BottomNav onAdd={openAddWebsite} />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <InstallGuide open={installOpen} onOpenChange={setInstallOpen} />
      <UpdatePrompt />
    </div>
  );
}
