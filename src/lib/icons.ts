import type { WebsiteIcon } from '@/types';
import { initialsFor, meaningfulSubdomain, suggestName } from './url';
import { pickGradient } from './colors';

/**
 * Icon handling.
 *
 * An icon is either an image (uploaded data URL or a remote favicon), an emoji
 * or a generated letter tile. Image sources are sanitised on the way in *and*
 * on the way out, so a tampered backup file cannot inject a `javascript:` or
 * HTML data URL into an `<img src>`.
 */

const ALLOWED_DATA_URL = /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-z0-9+/=\s]+$/i;
const MAX_DATA_URL_LENGTH = 600_000; // ~450 KB binary
const REMOTE_ICON_HOSTS_ALLOWED = true;

/** Returns a safe image source, or undefined if the value is not usable. */
export function sanitizeIconSrc(src: unknown): string | undefined {
  if (typeof src !== 'string' || !src) return undefined;
  const value = src.trim();
  if (value.length > MAX_DATA_URL_LENGTH) return undefined;
  if (value.startsWith('data:')) {
    return ALLOWED_DATA_URL.test(value) ? value : undefined;
  }
  if (value.startsWith('blob:')) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
    return REMOTE_ICON_HOSTS_ALLOWED ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function makeLetterIcon(name: string, seed = name): WebsiteIcon {
  const gradient = pickGradient(seed || name || 'sitedeck');
  return {
    kind: 'letter',
    letter: initialsFor(name),
    background: gradient.id,
    foreground: gradient.foreground,
  };
}

/** A sensible starting icon for a brand-new entry, before any lookup happens. */
export function suggestIcon(url: string, name?: string): WebsiteIcon {
  const sub = meaningfulSubdomain(url);
  const label = name?.trim() || (sub ? `${suggestName(url)} ${sub}` : suggestName(url));
  return makeLetterIcon(label, url);
}

export interface ResolvedIcon {
  kind: 'image' | 'emoji' | 'letter';
  src?: string;
  emoji?: string;
  letter?: string;
  background: string;
  foreground: string;
}

export function resolveIcon(icon: WebsiteIcon | undefined, fallbackName: string): ResolvedIcon {
  const gradient = pickGradient(fallbackName);
  if (!icon) {
    return {
      kind: 'letter',
      letter: initialsFor(fallbackName),
      background: gradient.id,
      foreground: gradient.foreground,
    };
  }
  const src = icon.kind === 'upload' || icon.kind === 'favicon' ? sanitizeIconSrc(icon.src) : undefined;
  if (src) {
    return {
      kind: 'image',
      src,
      // Carried along so a failed image request can fall back to a letter tile
      // instead of rendering an empty square.
      letter: icon.letter || initialsFor(fallbackName),
      background: icon.background,
      foreground: icon.foreground,
    };
  }
  if (icon.kind === 'emoji' && icon.emoji) {
    return {
      kind: 'emoji',
      emoji: icon.emoji,
      background: icon.background,
      foreground: icon.foreground,
    };
  }
  return {
    kind: 'letter',
    letter: icon.letter || initialsFor(fallbackName),
    background: icon.background,
    foreground: icon.foreground,
  };
}

/**
 * Downscale an uploaded image to a 256px desktop icon and re-encode as PNG.
 * Keeps IndexedDB small and guarantees a decodable, non-SVG payload.
 */
export async function fileToIconSource(file: File): Promise<string> {
  const MAX_INPUT_BYTES = 8 * 1024 * 1024;
  if (!file.type.startsWith('image/')) {
    throw new Error('That file is not an image.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Images must be smaller than 8 MB.');
  }

  const bitmap = await loadBitmap(file);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot process images.');

  // Cover-fit so non-square uploads keep their subject centred.
  const scale = Math.max(size / bitmap.width, size / bitmap.height);
  const drawW = bitmap.width * scale;
  const drawH = bitmap.height * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);

  const dataUrl = canvas.toDataURL('image/png');
  if (!ALLOWED_DATA_URL.test(dataUrl)) throw new Error('That image could not be processed.');
  return dataUrl;
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through to <img> decoding (older Safari) */
    }
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('That image could not be read.'));
      img.src = objectUrl;
    });
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }
}

/** Total bytes of embedded (uploaded) icons - shown in Storage settings. */
export function estimateIconBytes(icons: WebsiteIcon[]): number {
  return icons.reduce((total, icon) => {
    const src = icon.src ?? '';
    return total + (src.startsWith('data:') ? Math.round((src.length * 3) / 4) : 0);
  }, 0);
}
