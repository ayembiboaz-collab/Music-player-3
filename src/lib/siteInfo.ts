import { faviconCandidates, parseWebsiteUrl, suggestName } from './url';

/**
 * Best-effort website lookups performed entirely in the browser.
 *
 * Honest constraints:
 *  - Fetching a page's HTML cross-origin requires the site to send CORS headers.
 *    Most sites do not, so the title is usually *not* available and we fall back
 *    to a name derived from the hostname.
 *  - Favicons are resolved by loading same-origin `/apple-touch-icon.png` and
 *    `/favicon.ico` into an `Image`. That needs no CORS, leaks nothing, and
 *    simply fails quietly when the file is missing.
 *  - We never send a URL to a metadata proxy. An icon service is only used when
 *    the user explicitly opts in to it in Settings → Privacy.
 */

export interface SiteIconResult {
  src: string;
  origin: 'direct' | 'service';
}

export interface SiteInfo {
  normalizedUrl: string | null;
  title?: string;
  description?: string;
  icon?: SiteIconResult;
  /** True when the page HTML itself could be read (CORS allowed it). */
  inspected: boolean;
  warnings: string[];
}

const LOOKUP_TIMEOUT = 3500;

function loadImageSource(src: string, timeout = LOOKUP_TIMEOUT): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(false);
      return;
    }
    const img = new Image();
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      // Reject tracker pixels and 1×1 placeholders.
      resolve(ok && img.naturalWidth >= 16 && img.naturalHeight >= 16);
    };
    const timer = setTimeout(() => finish(false), timeout);
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.src = src;
  });
}

/**
 * Try each favicon candidate in order and return the first that decodes.
 * Candidates are loaded in parallel batches so a slow host cannot stall the UI,
 * with the first successful (highest-priority) candidate winning.
 */
export async function resolveFavicon(
  url: string,
  source: 'direct' | 'icon-service' | 'none' = 'direct',
): Promise<SiteIconResult | null> {
  const candidates = faviconCandidates(url, source);
  if (candidates.length === 0) return null;

  const direct = candidates.filter((c) => !c.includes('icons.duckduckgo.com') && !c.includes('google.com/s2'));
  const service = candidates.filter((c) => !direct.includes(c));

  for (const group of [direct, service]) {
    if (group.length === 0) continue;
    const results = await Promise.all(group.map((src) => loadImageSource(src)));
    const index = results.findIndex(Boolean);
    if (index !== -1) {
      return {
        src: group[index]!,
        origin: service.includes(group[index]!) ? 'service' : 'direct',
      };
    }
  }
  return null;
}

async function fetchHtml(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT);
  try {
    const response = await fetch(url, {
      mode: 'cors',
      credentials: 'omit',
      redirect: 'follow',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
      headers: { Accept: 'text/html,application/xhtml+xml' },
    });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !type.includes('text/html')) return null;
    // Guard against a pathological response.
    const text = await response.text();
    return text.length > 600_000 ? text.slice(0, 600_000) : text;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function parseMetadata(html: string): { title?: string; description?: string; icons: string[] } {
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const title =
      doc.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim() ||
      doc.querySelector('title')?.textContent?.trim() ||
      undefined;
    const description =
      doc.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() ||
      doc.querySelector('meta[property="og:description"]')?.getAttribute('content')?.trim() ||
      undefined;
    const icons = Array.from(doc.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]'))
      .map((el) => el.getAttribute('href'))
      .filter((href): href is string => Boolean(href))
      .slice(0, 4);
    return { title, description, icons };
  } catch {
    return { icons: [] };
  }
}

/**
 * Full lookup for the Add Website flow. Always resolves — partial information is
 * a normal, expected outcome, never an error the user has to recover from.
 */
export async function lookupSiteInfo(
  input: string,
  options: { faviconSource?: 'direct' | 'icon-service' | 'none' } = {},
): Promise<SiteInfo> {
  const parsed = parseWebsiteUrl(input);
  if (!parsed.ok) {
    return { normalizedUrl: null, inspected: false, warnings: [parsed.message] };
  }

  const url = parsed.normalized;
  const warnings = [...parsed.warnings];
  const source = options.faviconSource ?? 'direct';

  const [html, icon] = await Promise.all([fetchHtml(url), resolveFavicon(url, source)]);

  let title: string | undefined;
  let description: string | undefined;
  let inspected = false;
  let htmlIcon: SiteIconResult | undefined;

  if (html) {
    const meta = parseMetadata(html);
    inspected = true;
    title = meta.title;
    description = meta.description;
    for (const href of meta.icons) {
      try {
        const absolute = new URL(href, url).toString();
        if (absolute.startsWith('http') && (await loadImageSource(absolute, 2000))) {
          htmlIcon = { src: absolute, origin: 'direct' };
          break;
        }
      } catch {
        /* ignore unusable hrefs */
      }
    }
  } else if (source !== 'none') {
    warnings.push(
      'This site does not allow other sites to read its details, so the name and icon come from its address. You can change both below.',
    );
  }

  return {
    normalizedUrl: url,
    title: title?.slice(0, 80),
    description: description?.slice(0, 200),
    icon: htmlIcon ?? icon ?? undefined,
    inspected,
    warnings,
  };
}

/** Synchronous name fallback used while the lookup is still running. */
export function provisionalName(url: string): string {
  return suggestName(url);
}
