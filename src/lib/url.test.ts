import { describe, expect, it } from 'vitest';
import {
  displayDomain,
  faviconCandidates,
  initialsFor,
  isSafeHttpUrl,
  launchHref,
  meaningfulSubdomain,
  normalizeUrlString,
  parseWebsiteUrl,
  registrableLabel,
  sameHost,
  suggestName,
} from '@/lib/url';

describe('parseWebsiteUrl — accepted input', () => {
  it('accepts a fully qualified https URL unchanged', () => {
    const result = parseWebsiteUrl('https://open.spotify.com');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.normalized).toBe('https://open.spotify.com');
  });

  it('upgrades a bare hostname to https', () => {
    const result = parseWebsiteUrl('spotify.com');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.normalized).toBe('https://spotify.com');
  });

  it('trims whitespace and strips angle brackets from pasted links', () => {
    const result = parseWebsiteUrl('  <https://music.youtube.com>  ');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.normalized).toBe('https://music.youtube.com');
  });

  it('normalises away a trailing slash on the root path', () => {
    expect(normalizeUrlString('https://example.com/')).toBe('https://example.com');
    expect(normalizeUrlString('https://example.com')).toBe('https://example.com');
  });

  it('keeps meaningful paths, queries and hashes', () => {
    const result = parseWebsiteUrl('https://example.com/app?tab=music#top');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.normalized).toBe('https://example.com/app?tab=music#top');
    }
  });

  it('lowercases the host but preserves path casing', () => {
    const result = parseWebsiteUrl('HTTPS://Example.COM/MyPath');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.normalized).toBe('https://example.com/MyPath');
  });

  it('accepts http with a warning about encryption', () => {
    const result = parseWebsiteUrl('http://insecure.example.com');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0]).toMatch(/not encrypted/i);
    }
  });

  it('accepts localhost and IP addresses', () => {
    expect(parseWebsiteUrl('http://localhost:3000').ok).toBe(true);
    expect(parseWebsiteUrl('192.168.1.10:8080').ok).toBe(true);
  });

  it('accepts internationalised domains', () => {
    const result = parseWebsiteUrl('münchen.de');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.url.hostname).toContain('xn--');
  });

  it('drops nothing important from a deep link', () => {
    const result = parseWebsiteUrl('https://open.spotify.com/collection/albums');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.normalized).toBe('https://open.spotify.com/collection/albums');
  });
});

describe('parseWebsiteUrl — rejected input', () => {
  it.each([
    ['javascript:alert(1)', 'scheme'],
    ['JavaScript:alert(1)', 'scheme'],
    ['data:text/html,<script>alert(1)</script>', 'scheme'],
    ['file:///etc/passwd', 'scheme'],
    ['ftp://example.com', 'scheme'],
    ['about:blank', 'scheme'],
    ['vbscript:msgbox(1)', 'scheme'],
  ])('rejects %s', (input, code) => {
    const result = parseWebsiteUrl(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe(code);
  });

  it('rejects embedded credentials', () => {
    const result = parseWebsiteUrl('https://user:secret@example.com');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('credentials');
      expect(result.message).toMatch(/username and password/i);
    }
  });

  it('rejects an empty value', () => {
    expect(parseWebsiteUrl('').ok).toBe(false);
    expect(parseWebsiteUrl('   ').ok).toBe(false);
  });

  it('rejects a dotless hostname', () => {
    const result = parseWebsiteUrl('not-a-domain');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('host');
  });

  it('rejects over-long input', () => {
    const result = parseWebsiteUrl(`https://example.com/${'a'.repeat(3000)}`);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('too-long');
  });

  it('rejects garbage that cannot be a URL', () => {
    expect(parseWebsiteUrl('https://').ok).toBe(false);
    expect(parseWebsiteUrl('http://?').ok).toBe(false);
  });
});

describe('URL helpers', () => {
  it('isSafeHttpUrl only accepts http(s)', () => {
    expect(isSafeHttpUrl('https://example.com')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl(42)).toBe(false);
  });

  it('displayDomain removes www', () => {
    expect(displayDomain('https://www.example.com/path')).toBe('example.com');
    expect(displayDomain('https://music.youtube.com')).toBe('music.youtube.com');
  });

  it('registrableLabel understands multi-part suffixes', () => {
    expect(registrableLabel('open.spotify.com')).toBe('spotify');
    expect(registrableLabel('example.com')).toBe('example');
    expect(registrableLabel('news.bbc.co.uk')).toBe('bbc');
    expect(registrableLabel('my-site.com.au')).toBe('my-site');
  });

  it('suggestName produces a friendly default', () => {
    expect(suggestName('https://open.spotify.com')).toBe('Spotify');
    // Derivation is generic by design (no hardcoded brand list): the label is
    // title-cased, and the user can rename it in the same step.
    expect(suggestName('https://music.youtube.com')).toBe('Youtube');
    expect(suggestName('http://localhost:5173')).toBe('Local app');
    expect(suggestName('https://my-cool-app.io')).toBe('My Cool App');
  });

  it('meaningfulSubdomain ignores generic prefixes', () => {
    expect(meaningfulSubdomain('https://www.example.com')).toBeNull();
    expect(meaningfulSubdomain('https://open.spotify.com')).toBeNull();
    expect(meaningfulSubdomain('https://music.youtube.com')).toBe('music');
  });

  it('initialsFor handles single words and phrases', () => {
    expect(initialsFor('Spotify')).toBe('S');
    expect(initialsFor('YouTube Music')).toBe('YM');
    expect(initialsFor('')).toBe('★');
  });

  it('launchHref prefers a valid custom URL and falls back safely', () => {
    expect(launchHref({ url: 'https://a.com', launchUrl: 'https://a.com/deep' })).toBe(
      'https://a.com/deep',
    );
    expect(launchHref({ url: 'https://a.com', launchUrl: 'javascript:alert(1)' })).toBe('https://a.com');
    expect(launchHref({ url: 'https://a.com' })).toBe('https://a.com');
  });

  it('sameHost compares displayed domains', () => {
    expect(sameHost('https://www.example.com', 'https://example.com/x')).toBe(true);
    expect(sameHost('https://example.com', 'https://other.com')).toBe(false);
  });

  it('faviconCandidates prefers same-origin icons', () => {
    const direct = faviconCandidates('https://example.com/deep/path', 'direct');
    expect(direct[0]).toBe('https://example.com/apple-touch-icon.png');
    expect(direct.every((url) => url.startsWith('https://example.com/'))).toBe(true);
    expect(faviconCandidates('https://example.com', 'none')).toEqual([]);

    const withService = faviconCandidates('https://example.com', 'icon-service');
    expect(withService.some((url) => url.includes('icons.duckduckgo.com'))).toBe(true);
  });
});
