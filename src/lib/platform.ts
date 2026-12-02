/**
 * Browser capability detection.
 *
 * Every capability is feature-detected rather than assumed, and the UI only
 * offers an affordance when the underlying API actually exists.
 */

export function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export function detectIOS(): boolean {
  if (!isBrowser()) return false;
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports a desktop Mac UA; touch points give it away.
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

export function detectStandalone(): boolean {
  if (!isBrowser()) return false;
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || iosStandalone;
}

export function detectSafari(): boolean {
  if (!isBrowser()) return false;
  const ua = navigator.userAgent;
  return /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(ua);
}

export function supportsFullscreen(): boolean {
  if (!isBrowser()) return false;
  return Boolean(document.fullscreenEnabled);
}

export function supportsWakeLock(): boolean {
  return isBrowser() && 'wakeLock' in navigator;
}

export function supportsShare(): boolean {
  return isBrowser() && typeof navigator.share === 'function';
}

export function supportsMediaSession(): boolean {
  return isBrowser() && 'mediaSession' in navigator;
}

export function prefersReducedMotion(): boolean {
  if (!isBrowser()) return false;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Hostname of a URL, or an empty string when it cannot be parsed. */
export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}

/** True when running from a `file://` URL (service workers are unavailable). */
export function isFileProtocol(): boolean {
  return isBrowser() && window.location.protocol === 'file:';
}

/** Service workers need a secure context (https or localhost). */
export function canUseServiceWorker(): boolean {
  return isBrowser() && 'serviceWorker' in navigator && window.isSecureContext;
}
