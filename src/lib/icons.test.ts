import { describe, expect, it } from 'vitest';
import { estimateIconBytes, makeLetterIcon, resolveIcon, sanitizeIconSrc, suggestIcon } from '@/lib/icons';

describe('sanitizeIconSrc', () => {
  it('accepts https and http image URLs', () => {
    expect(sanitizeIconSrc('https://example.com/icon.png')).toBe('https://example.com/icon.png');
    expect(sanitizeIconSrc('http://example.com/icon.png')).toBe('http://example.com/icon.png');
  });

  it('accepts base64 image data URLs', () => {
    const png = `data:image/png;base64,${'A'.repeat(24)}`;
    expect(sanitizeIconSrc(png)).toBe(png);
    const svg = `data:image/svg+xml;base64,${'A'.repeat(24)}`;
    expect(sanitizeIconSrc(svg)).toBe(svg);
  });

  it('rejects HTML, script and non-base64 data URLs', () => {
    expect(sanitizeIconSrc('data:text/html;base64,PHNjcmlwdD4=')).toBeUndefined();
    expect(sanitizeIconSrc('data:image/svg+xml;utf8,<svg onload="alert(1)"/>')).toBeUndefined();
    expect(sanitizeIconSrc('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeIconSrc('blob:https://example.com/123')).toBeUndefined();
  });

  it('rejects oversized payloads and non-strings', () => {
    expect(sanitizeIconSrc(`data:image/png;base64,${'A'.repeat(700_000)}`)).toBeUndefined();
    expect(sanitizeIconSrc(undefined)).toBeUndefined();
    expect(sanitizeIconSrc(12)).toBeUndefined();
  });
});

describe('icon resolution', () => {
  it('falls back to a letter tile when the icon is missing', () => {
    const resolved = resolveIcon(undefined, 'YouTube Music');
    expect(resolved.kind).toBe('letter');
    expect(resolved.letter).toBe('YM');
  });

  it('carries a letter fallback alongside a remote image', () => {
    const resolved = resolveIcon(
      { kind: 'favicon', src: 'https://example.com/i.png', background: 'iris', foreground: '#fff' },
      'Example App',
    );
    expect(resolved.kind).toBe('image');
    expect(resolved.letter).toBe('EA');
  });

  it('returns the emoji when one is set', () => {
    const resolved = resolveIcon(
      { kind: 'emoji', emoji: '🎵', background: 'mint', foreground: '#000' },
      'Music',
    );
    expect(resolved.kind).toBe('emoji');
    expect(resolved.emoji).toBe('🎵');
  });

  it('makeLetterIcon is deterministic for the same seed', () => {
    expect(makeLetterIcon('Spotify', 'spotify').background).toBe(makeLetterIcon('Spotify', 'spotify').background);
  });

  it('suggestIcon derives a label from the URL', () => {
    const icon = suggestIcon('https://open.spotify.com');
    expect(icon.kind).toBe('letter');
    expect(icon.letter).toBe('S');
  });

  it('estimates embedded icon bytes', () => {
    const bytes = estimateIconBytes([
      { kind: 'upload', src: `data:image/png;base64,${'A'.repeat(4000)}`, background: 'iris', foreground: '#fff' },
      { kind: 'letter', background: 'iris', foreground: '#fff' },
    ]);
    expect(bytes).toBeGreaterThan(2500);
    expect(bytes).toBeLessThan(3500);
  });
});
