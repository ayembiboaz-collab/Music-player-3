import type { AccentName } from '@/types';

/** Gradient tokens used by generated app icons. */
export interface IconGradient {
  id: string;
  label: string;
  from: string;
  to: string;
  foreground: string;
}

export const ICON_GRADIENTS: IconGradient[] = [
  { id: 'iris', label: 'Iris', from: '#8b7bff', to: '#4a35d8', foreground: '#ffffff' },
  { id: 'azure', label: 'Azure', from: '#4aa8ff', to: '#0b5fd0', foreground: '#ffffff' },
  { id: 'teal', label: 'Lagoon', from: '#3ee0c6', to: '#0a8f96', foreground: '#04211f' },
  { id: 'mint', label: 'Mint', from: '#a5ef68', to: '#2c9c53', foreground: '#07220f' },
  { id: 'sunset', label: 'Sunset', from: '#ff9a6b', to: '#e2357e', foreground: '#ffffff' },
  { id: 'amber', label: 'Amber', from: '#ffd479', to: '#e08a12', foreground: '#231503' },
  { id: 'coral', label: 'Coral', from: '#ff8f9c', to: '#c92f52', foreground: '#ffffff' },
  { id: 'violet', label: 'Violet', from: '#d08bff', to: '#6a2bd9', foreground: '#ffffff' },
  { id: 'slate', label: 'Slate', from: '#7c8798', to: '#333c4a', foreground: '#ffffff' },
  { id: 'ink', label: 'Ink', from: '#3a3f52', to: '#12141d', foreground: '#ffffff' },
  { id: 'sky', label: 'Sky', from: '#b9e6ff', to: '#4b9bff', foreground: '#04203d' },
  { id: 'plum', label: 'Plum', from: '#c774d8', to: '#5b2a8a', foreground: '#ffffff' },
];

export function gradientFor(id: string): IconGradient {
  return ICON_GRADIENTS.find((g) => g.id === id) ?? ICON_GRADIENTS[0]!;
}

export function gradientCss(id: string, angle = 145): string {
  const g = gradientFor(id);
  return `linear-gradient(${angle}deg, ${g.from}, ${g.to})`;
}

/** Deterministic pick so an auto-generated icon never changes between renders. */
export function pickGradient(seed: string): IconGradient {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return ICON_GRADIENTS[hash % ICON_GRADIENTS.length]!;
}

export interface AccentOption {
  id: AccentName;
  label: string;
  swatch: string;
}

export const ACCENTS: AccentOption[] = [
  { id: 'iris', label: 'Iris', swatch: '#6b5bff' },
  { id: 'azure', label: 'Azure', swatch: '#0a7cff' },
  { id: 'mint', label: 'Mint', swatch: '#00a884' },
  { id: 'amber', label: 'Amber', swatch: '#d98a12' },
  { id: 'rose', label: 'Rose', swatch: '#e0457b' },
  { id: 'graphite', label: 'Graphite', swatch: '#4a4f63' },
];

/** Solid hex for a per-app accent (used for glows and dots). */
export function accentHex(id: string): string {
  return (ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]!).swatch;
}

/**
 * Pick the accent that belongs with an icon gradient, so a generated app tile and
 * its halo are never a clashing pair. The user can still override the accent.
 */
const GRADIENT_ACCENT: Record<string, AccentName> = {
  iris: 'iris',
  azure: 'azure',
  sky: 'azure',
  teal: 'mint',
  mint: 'mint',
  amber: 'amber',
  sunset: 'rose',
  coral: 'rose',
  violet: 'iris',
  plum: 'iris',
  slate: 'graphite',
  ink: 'graphite',
};

export function accentForGradient(gradientId: string): AccentName {
  return GRADIENT_ACCENT[gradientId] ?? 'iris';
}

/** A small, tasteful emoji palette for the icon picker. */
export const ICON_EMOJIS = [
  '🎧', '🎵', '📺', '🎬', '💬', '📮', '📊', '📝',
  '🤖', '📚', '🛒', '🎮', '🗂️', '🌤️', '💡', '🧭',
  '⚡', '🔒', '☕️', '🌊', '🚀', '🍿', '📡', '✨',
];
