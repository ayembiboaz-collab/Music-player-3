import { z } from 'zod';
import { parseWebsiteUrl } from '@/lib/url';

/**
 * Form schema for adding and editing a saved app.
 *
 * The form is flat (easy for React Hook Form + multi-step validation) and is
 * converted to/from the domain model at the boundaries.
 */

const urlField = z
  .string()
  .min(1, 'Enter a website address.')
  .superRefine((value, ctx) => {
    const result = parseWebsiteUrl(value);
    if (!result.ok) ctx.addIssue({ code: 'custom', message: result.message });
  });

export const websiteFormSchema = z.object({
  url: urlField,
  name: z
    .string()
    .trim()
    .min(1, 'Give this app a name.')
    .max(80, 'Keep the name under 80 characters.'),
  launchUrl: z
    .string()
    .optional()
    // Optional, but if present it must be a safe http(s) address — otherwise the
    // user thinks they saved a deep link that was actually dropped.
    .refine((value) => !value || !value.trim() || parseWebsiteUrl(value).ok, {
      message: 'Enter a full http or https address, or leave this empty.',
    }),
  description: z.string().max(400, 'Descriptions are limited to 400 characters.').optional(),
  accent: z.string().min(1),
  favorite: z.boolean(),
  collectionIds: z.array(z.string()),
  iconKind: z.enum(['favicon', 'upload', 'letter', 'emoji']),
  iconSrc: z.string().optional(),
  iconEmoji: z.string().optional(),
  iconGradient: z.string().min(1),
  openMode: z.enum(['ask', 'embedded', 'external']),
  strictSandbox: z.boolean(),
  keepAwake: z.boolean(),
  zoom: z.number().min(50).max(150),
  notes: z.string().max(2000, 'Notes are limited to 2000 characters.').optional(),
});

export type WebsiteFormValues = z.infer<typeof websiteFormSchema>;

export const EMPTY_FORM: WebsiteFormValues = {
  url: '',
  name: '',
  launchUrl: '',
  description: '',
  accent: 'iris',
  favorite: false,
  collectionIds: [],
  iconKind: 'letter',
  iconSrc: '',
  iconEmoji: '',
  iconGradient: 'iris',
  openMode: 'ask',
  strictSandbox: false,
  keepAwake: false,
  zoom: 100,
  notes: '',
};

/** Quick-start examples. Any URL is supported — these simply save typing. */
export const EXAMPLE_SITES = [
  { label: 'Spotify', url: 'https://open.spotify.com' },
  { label: 'YouTube Music', url: 'https://music.youtube.com' },
  { label: 'YouTube', url: 'https://www.youtube.com' },
  { label: 'Discord', url: 'https://discord.com/app' },
  { label: 'ChatGPT', url: 'https://chatgpt.com' },
  { label: 'Gmail', url: 'https://mail.google.com' },
  { label: 'Reddit', url: 'https://www.reddit.com' },
  { label: 'Notion', url: 'https://www.notion.so' },
];
