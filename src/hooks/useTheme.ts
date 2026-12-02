import { useEffect } from 'react';
import { useLibraryStore } from '@/store/useLibraryStore';
import { usePrefersDark } from './useMediaQuery';
import { prefersReducedMotion } from '@/lib/platform';

/**
 * Applies the theme, accent, icon shape and motion preference to the document.
 * The inline boot script in index.html paints the first frame; this keeps it in
 * sync afterwards and mirrors the choice to localStorage for that boot script.
 */
export function useTheme(): { resolvedTheme: 'light' | 'dark'; reduceMotion: boolean } {
  const theme = useLibraryStore((state) => state.settings.theme);
  const accent = useLibraryStore((state) => state.settings.accent);
  const reduceMotion = useLibraryStore((state) => state.settings.reduceMotion);
  const prefersDark = usePrefersDark();

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
  const effectiveReduceMotion = reduceMotion || prefersReducedMotion();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
    root.dataset.accent = accent;
    root.dataset.motion = effectiveReduceMotion ? 'reduced' : 'full';
    try {
      localStorage.setItem('sitedeck:theme', theme);
      localStorage.setItem('sitedeck:accent', accent);
    } catch {
      /* storage blocked — the theme still applies for this session */
    }
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');
    if (meta) meta.content = resolvedTheme === 'dark' ? '#0a0a11' : '#f5f6fb';
  }, [resolvedTheme, accent, theme, effectiveReduceMotion]);

  return { resolvedTheme, reduceMotion: effectiveReduceMotion };
}
