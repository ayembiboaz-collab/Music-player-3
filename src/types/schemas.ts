import { z } from 'zod';
import type { Settings } from '@/types';
import { parseWebsiteUrl } from '@/lib/url';

/**
 * Validation schemas.
 *
 * These run on every write to IndexedDB and on every import, so malformed or
 * hostile data can never reach the UI. Unknown keys are stripped, numeric
 * ranges are clamped, and URLs must pass the same parser the Add form uses.
 */

const safeUrl = z
  .string()
  .max(2048)
  .transform((value, ctx) => {
    const result = parseWebsiteUrl(value);
    if (!result.ok) {
      ctx.addIssue({ code: 'custom', message: result.message });
      return z.NEVER;
    }
    return result.normalized;
  });

export const iconSchema = z.object({
  kind: z.enum(['favicon', 'upload', 'letter', 'emoji']).default('letter'),
  src: z.string().max(600_000).optional(),
  letter: z.string().max(3).optional(),
  emoji: z.string().max(8).optional(),
  background: z.string().max(32).default('iris'),
  foreground: z.string().max(32).default('#ffffff'),
});

export const preferencesSchema = z.object({
  openMode: z.enum(['ask', 'embedded', 'external']).default('ask'),
  lastEmbedOutcome: z.enum(['unknown', 'framed', 'blocked']).default('unknown'),
  lastEmbedAt: z.number().optional(),
  strictSandbox: z.boolean().default(false),
  keepAwake: z.boolean().default(false),
  zoom: z.number().min(50).max(200).default(100),
  notes: z.string().max(2000).default(''),
});

export const entrySchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().trim().min(1).max(80),
  url: safeUrl,
  launchUrl: safeUrl.optional(),
  description: z.string().max(400).default(''),
  icon: iconSchema,
  accent: z.string().max(32).default('iris'),
  favorite: z.boolean().default(false),
  collectionIds: z.array(z.string().max(120)).max(50).default([]),
  order: z.number().int().min(0).default(0),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  lastOpenedAt: z.number().int().nonnegative().optional(),
  openCount: z.number().int().min(0).default(0),
  preferences: preferencesSchema,
});

export const collectionSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().trim().min(1).max(60),
  color: z.string().max(32).default('iris'),
  emoji: z.string().max(8).optional(),
  order: z.number().int().min(0).default(0),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

export const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  accent: z.enum(['iris', 'azure', 'mint', 'amber', 'rose', 'graphite']).default('iris'),
  iconShape: z.enum(['squircle', 'circle', 'rounded']).default('squircle'),
  libraryView: z.enum(['grid-lg', 'grid-sm', 'list', 'categories']).default('grid-lg'),
  sortMode: z.enum(['manual', 'alphabetical', 'recent', 'created']).default('manual'),
  defaultOpenMode: z.enum(['ask', 'embedded', 'external']).default('ask'),
  showRecents: z.boolean().default(true),
  showCollections: z.boolean().default(true),
  keepHistory: z.boolean().default(true),
  reduceMotion: z.boolean().default(false),
  faviconSource: z.enum(['direct', 'icon-service', 'none']).default('direct'),
  confirmDelete: z.boolean().default(true),
  showDomains: z.boolean().default(true),
  listDensity: z.enum(['comfortable', 'compact']).default('comfortable'),
  onboardedAt: z.number().int().nonnegative().optional(),
  lastBackupAt: z.number().int().nonnegative().optional(),
  schemaVersion: z.number().int().min(1).default(1),
});

export const exportBundleSchema = z.object({
  app: z.literal('sitedeck'),
  formatVersion: z.number().int().min(1).max(99),
  exportedAt: z.string().max(64),
  entries: z.array(z.unknown()).max(5000),
  collections: z.array(z.unknown()).max(500).optional().default([]),
  settings: z.unknown().optional(),
});

export const CURRENT_SCHEMA_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  accent: 'iris',
  iconShape: 'squircle',
  libraryView: 'grid-lg',
  sortMode: 'manual',
  defaultOpenMode: 'ask',
  showRecents: true,
  showCollections: true,
  keepHistory: true,
  reduceMotion: false,
  faviconSource: 'direct',
  confirmDelete: true,
  showDomains: true,
  listDensity: 'comfortable',
  schemaVersion: CURRENT_SCHEMA_VERSION,
};

/**
 * Merge unknown persisted/imported settings onto defaults, dropping anything
 * invalid instead of crashing the app on boot.
 */
export function coerceSettings(input: unknown): Settings {
  const parsed = settingsSchema.safeParse(input);
  if (parsed.success) return { ...DEFAULT_SETTINGS, ...parsed.data };
  if (input && typeof input === 'object') {
    const partial = settingsSchema.partial().safeParse(input);
    if (partial.success) {
      return { ...DEFAULT_SETTINGS, ...stripUndefined(partial.data) };
    }
  }
  return { ...DEFAULT_SETTINGS };
}

function stripUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined),
  ) as Partial<T>;
}
