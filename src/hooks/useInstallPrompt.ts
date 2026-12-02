import { useCallback, useEffect, useState } from 'react';
import type { InstallPromptEvent } from '@/lib/platform';

/**
 * Chromium fires `beforeinstallprompt` once, early. We keep it around so the
 * install guide can offer a real one-tap install. Safari never fires it, which
 * is why the guide also contains manual steps.
 */
let capturedEvent: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    capturedEvent = event as InstallPromptEvent;
    listeners.forEach((notify) => notify());
  });
  window.addEventListener('appinstalled', () => {
    capturedEvent = null;
    listeners.forEach((notify) => notify());
  });
}

export function useInstallPrompt() {
  const [available, setAvailable] = useState(Boolean(capturedEvent));

  useEffect(() => {
    const notify = () => setAvailable(Boolean(capturedEvent));
    listeners.add(notify);
    notify();
    return () => {
      listeners.delete(notify);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!capturedEvent) return 'unavailable';
    try {
      await capturedEvent.prompt();
      const choice = await capturedEvent.userChoice;
      capturedEvent = null;
      listeners.forEach((notify) => notify());
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }, []);

  return { available, promptInstall };
}
