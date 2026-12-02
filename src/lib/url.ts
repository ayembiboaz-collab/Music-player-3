/**
 * URL handling.
 *
 * Every URL that enters the app — typed, pasted, deep-linked or imported from a
 * backup — goes through `parseWebsiteUrl`. It is the single security boundary
 * for link safety: only http(s) is accepted, embedded credentials are rejected,
 * and the value stored is always the normalised form so de-duplication and
 * favicon lookups behave predictably.
 */

export const MAX_URL_LENGTH = 2048;
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

export type UrlErrorCode =
  | 'empty'
  | 'too-long'
  | 'scheme'
  | 'credentials'
  | 'host'
  | 'invalid';

export interface UrlParseSuccess {
  ok: true;
  url: URL;
  /** Canonical string form, safe to persist. */
  normalized: string;
  warnings: string[];
}

export interface UrlParseFailure {
  ok: false;
  code: UrlErrorCode;
  message: string;
}

export type UrlParseResult = UrlParseSuccess | UrlParseFailure;

const ERROR_MESSAGES: Record<UrlErrorCode, string> = {
  empty: 'Enter a website address to continue.',
  'too-long': 'That address is too long. Try the site’s main URL.',
  scheme: 'Only http and https addresses are supported.',
  credentials: 'Remove the username and password from the address.',
  host: 'That address is missing a valid domain name.',
  invalid: 'That doesn’t look like a valid website address.',
};

const GENERIC_SUBDOMAINS = new Set(['www', 'm', 'mobile', 'amp', 'web', 'app', 'open', 'go']);

/** Public suffixes made of two labels (`.co.uk`, `.com.au`, …). */
const TWO_LABEL_SUFFIXES = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'co.jp',
  'co.nz',
  'co.za',
  'co.in',
  'com.au',
  'net.au',
  'org.au',
  'com.br',
  'com.mx',
  'com.tr',
  'com.sg',
  'com.hk',
  'com.tw',
]);

function fail(code: UrlErrorCode): UrlParseFailure {
  return { ok: false, code, message: ERROR_MESSAGES[code] };
}

/**
 * Parse and validate a user-supplied website address.
 * Bare hostnames ("spotify.com") are upgraded to https.
 */
export function parseWebsiteUrl(input: string): UrlParseResult {
  const trimmed = (input ?? '').trim().replace(/^<|>$/g, '');
  if (!trimmed) return fail('empty');
  if (trimmed.length > MAX_URL_LENGTH) return fail('too-long');

  // A scheme-looking prefix that is not http(s) must be rejected outright —
  // `javascript:` and `data:` are the classic XSS vectors.
  const schemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed);
  let candidate = trimmed;
  if (schemeMatch) {
    const scheme = `${schemeMatch[1]!.toLowerCase()}:`;
    if (!ALLOWED_PROTOCOLS.has(scheme)) return fail('scheme');
  } else {
    candidate = `https://${trimmed.replace(/^\/+/, '')}`;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return fail('invalid');
  }

  if (!ALLOWED_PROTOCOLS.has(url.protocol)) return fail('scheme');
  if (url.username || url.password) return fail('credentials');

  const hostname = url.hostname.toLowerCase();
  if (!hostname || hostname.length > 253) return fail('host');

  const isIpv6 = hostname.startsWith('[') && hostname.endsWith(']');
  const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
  const isLocal = hostname === 'localhost' || hostname.endsWith('.localhost');
  const isDotless = !hostname.includes('.');

  if (!isIpv6 && !isIpv4 && !isLocal) {
    if (isDotless) return fail('host');
    if (!/^[a-z0-9.-]+$/.test(hostname)) return fail('host');
  }

  const warnings: string[] = [];
  if (url.protocol === 'http:' && !isLocal) {
    warnings.push('This address is not encrypted (http). Most sites will redirect to https.');
  }
  if (isLocal) {
    warnings.push('Local addresses only work on this device.');
  }

  // Drop a purely cosmetic trailing slash so "example.com" and "example.com/"
  // are the same entry.
  if (url.pathname === '/' && !url.search && !url.hash) {
    return { ok: true, url, normalized: `${url.protocol}//${url.host}`, warnings };
  }

  return { ok: true, url, normalized: url.toString(), warnings };
}

/** Convenience wrapper for imports and loose inputs: returns null instead of an error union. */
export function normalizeUrlString(input: string): string | null {
  const result = parseWebsiteUrl(input);
  return result.ok ? result.normalized : null;
}

export function isSafeHttpUrl(input: unknown): input is string {
  if (typeof input !== 'string') return false;
  return parseWebsiteUrl(input).ok;
}

/** Hostname without the `www.` prefix, used for display. */
export function displayDomain(input: string): string {
  try {
    const url = new URL(input);
    return url.hostname.replace(/^www\./, '');
  } catch {
    return input.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  }
}

/** The registrable label of a host: `open.spotify.com` → `spotify`. */
export function registrableLabel(hostname: string): string {
  const labels = hostname.split('.').filter(Boolean);
  if (labels.length <= 1) return labels[0] ?? '';
  if (labels.length === 2) return labels[0]!;
  const lastTwo = `${labels[labels.length - 2]}.${labels[labels.length - 1]}`;
  if (TWO_LABEL_SUFFIXES.has(lastTwo) && labels.length >= 3) {
    return labels[labels.length - 3] ?? lastTwo;
  }
  return labels[labels.length - 2] ?? hostname;
}

function titleCase(value: string): string {
  if (!value) return '';
  const spaced = value.replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
  return spaced
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * A friendly starting name for a new entry. Deliberately generic: it derives
 * everything from the hostname instead of shipping a hardcoded site list, and
 * the user can rename it instantly in the same step.
 */
export function suggestName(input: string): string {
  try {
    const url = new URL(input);
    const host = url.hostname.toLowerCase();
    if (host === 'localhost' || /^\d/.test(host)) return 'Local app';
    const name = titleCase(registrableLabel(host));
    return name || 'New app';
  } catch {
    return 'New app';
  }
}

/** A meaningful non-generic subdomain, e.g. `music.youtube.com` → `music`. */
export function meaningfulSubdomain(input: string): string | null {
  try {
    const labels = new URL(input).hostname.toLowerCase().split('.');
    if (labels.length < 3) return null;
    const sub = labels.slice(0, -2).join('.');
    if (!sub || GENERIC_SUBDOMAINS.has(sub)) return null;
    return sub;
  } catch {
    return null;
  }
}

export function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '★';
  if (words.length === 1) return words[0]!.slice(0, 1).toUpperCase();
  return `${words[0]!.slice(0, 1)}${words[1]!.slice(0, 1)}`.toUpperCase();
}

/**
 * Favicon candidates, tried in order. Direct same-origin URLs are preferred
 * because they leak nothing to a third party; the icon service is opt-in.
 */
export function faviconCandidates(input: string, source: 'direct' | 'icon-service' | 'none' = 'direct'): string[] {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return [];
  }
  if (source === 'none') return [];

  const origin = url.origin;
  const candidates = [
    `${origin}/apple-touch-icon.png`,
    `${origin}/apple-touch-icon-precomposed.png`,
    `${origin}/favicon.ico`,
  ];
  if (source === 'icon-service' && url.protocol === 'https:') {
    candidates.push(
      `https://icons.duckduckgo.com/ip3/${url.hostname}.ico`,
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=128`,
    );
  }
  return candidates;
}

/** The URL actually opened when a saved app launches. */
export function launchHref(entry: { url: string; launchUrl?: string }): string {
  if (entry.launchUrl && isSafeHttpUrl(entry.launchUrl)) return entry.launchUrl;
  return entry.url;
}

export function sameHost(a: string, b: string): boolean {
  try {
    return displayDomain(a) === displayDomain(b);
  } catch {
    return false;
  }
}
