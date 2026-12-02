import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { EmbedOutcome } from '@/types';
import { AmbientBackground } from '@/components/AmbientBackground';
import { WebsiteIcon } from '@/components/WebsiteIcon';
import { Button, IconButton } from '@/components/ui/Button';
import { Menu } from '@/components/ui/Menu';
import { useToast } from '@/components/ui/Toast';
import { WebsiteFormDialog } from '@/features/websites/WebsiteFormDialog';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useWakeLock } from '@/hooks/useWakeLock';
import { detectIOS, detectStandalone, supportsFullscreen } from '@/lib/platform';
import { displayDomain, launchHref } from '@/lib/url';

/**
 * The website viewer.
 *
 * Reality check that shapes this screen: a web app cannot host arbitrary sites
 * the way a native WKWebView can. `frame-ancestors` / `X-Frame-Options` will
 * block many sites, third-party cookies may be unavailable, and we can never
 * read the framed document's history. So instead of faking browser chrome we:
 *   • frame the site when it works,
 *   • keep a permanent, visible escape hatch to open it properly,
 *   • detect the no-load case and explain what happened,
 *   • remember the outcome so the next launch picks the right mode.
 */
const LOAD_TIMEOUT_MS = 9000;

/**
 * A `load` that completes almost instantly did not fetch a real document — a
 * refused connection, an X-Frame-Options rejection and an empty response all
 * finish in a few milliseconds. We cannot read the framed document (it is opaque
 * either way), so this is a *hint*, never a verdict: it raises a dismissible
 * "blank page?" bar while leaving the site on screen.
 */
const FAST_LOAD_MS = 500;

export function ViewerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const entries = useLibraryStore((state) => state.entries);
  const settings = useLibraryStore((state) => state.settings);
  const setEmbedOutcome = useLibraryStore((state) => state.setEmbedOutcome);
  const toggleFavorite = useLibraryStore((state) => state.toggleFavorite);
  const recordOpen = useLibraryStore((state) => state.recordOpen);

  const entry = useMemo(() => entries.find((item) => item.id === id), [entries, id]);

  const [frameKey, setFrameKey] = useState(0);
  const [state, setState] = useState<'loading' | 'framed' | 'blocked'>('loading');
  const [blankHint, setBlankHint] = useState(false);
  const loadStartedAt = useRef(0);
  const hintTimer = useRef<number | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const timer = useRef<number | null>(null);
  const recorded = useRef<string | null>(null);

  const target = entry ? launchHref(entry) : '';
  // Only an *explicit* per-app choice switches the viewer to the external screen.
  // The learned "blocked → open in a tab" rule is applied when launching from the
  // library, never here: persisting a blocked outcome must not yank the screen the
  // user is currently looking at over to a different one.
  const externalMode = entry?.preferences.openMode === 'external';
  const keepAwake = Boolean(entry?.preferences.keepAwake);
  useWakeLock(keepAwake && !externalMode);

  // Deep links (e.g. a Home Screen shortcut) still count as a launch.
  useEffect(() => {
    if (!entry || recorded.current === entry.id) return;
    recorded.current = entry.id;
    void recordOpen(entry.id);
  }, [entry, recordOpen]);

  const startLoading = useCallback(() => {
    setState('loading');
    setBlankHint(false);
    loadStartedAt.current = performance.now();
    setFrameKey((key) => key + 1);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('blocked'), LOAD_TIMEOUT_MS);
  }, []);

  useEffect(
    () => () => {
      if (hintTimer.current) window.clearTimeout(hintTimer.current);
    },
    [],
  );

  const entryId = entry?.id;
  const embeddable = Boolean(entryId) && !externalMode;

  useEffect(() => {
    // Deliberately keyed on the entry *id* only: recording a launch updates the
    // entry object, and we must not reload the frame when that happens. The
    // timeout is armed here (not via setState) so the first paint is stable.
    if (!entryId || !embeddable) return;
    loadStartedAt.current = performance.now();
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('blocked'), LOAD_TIMEOUT_MS);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [entryId, embeddable]);

  /**
   * A `load` event does not mean the site rendered. When a server refuses framing
   * (X-Frame-Options / CSP `frame-ancestors`) or the request fails, browsers still
   * fire `load` on an empty `about:blank` document, which looks like a blank white
   * screen. A real cross-origin document is opaque (`contentDocument === null`), so
   * an *accessible, empty about:blank* is the one signal we can read without
   * touching the framed page.
   */
  const isBlankFrame = (): boolean => {
    try {
      const doc = frameRef.current?.contentDocument;
      if (!doc) return false;
      return doc.URL === 'about:blank' && (doc.body?.childElementCount ?? 0) === 0;
    } catch {
      // Any security error means a real cross-origin document is in the frame.
      return false;
    }
  };

  const handleLoad = () => {
    if (timer.current) window.clearTimeout(timer.current);
    if (isBlankFrame()) {
      setState('blocked');
      return;
    }
    setState('framed');
    if (performance.now() - loadStartedAt.current < FAST_LOAD_MS) {
      setBlankHint(true);
      if (hintTimer.current) window.clearTimeout(hintTimer.current);
      // Collapse to the usual hint after a few seconds so it never nags.
      hintTimer.current = window.setTimeout(() => setBlankHint(false), 12_000);
    }
  };

  const persistOutcome = (outcome: EmbedOutcome) => {
    if (!entry) return;
    void setEmbedOutcome(entry.id, outcome);
  };

  useEffect(() => {
    if (state === 'blocked' && entry) persistOutcome('blocked');
    // Only record a positive result once; the page may re-fire load on refresh.
    if (state === 'framed' && entry && entry.preferences.lastEmbedOutcome === 'unknown') {
      persistOutcome('framed');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, entry?.id]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') navigate('/library');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  const toggleFullscreen = async () => {
    if (!containerRef.current || !supportsFullscreen()) {
      toast.show({
        title: 'Fullscreen isn’t available',
        description: 'This browser doesn’t expose the Fullscreen API here. On iPhone, install SiteDeck to the Home Screen instead.',
      });
      return;
    }
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setFullscreen(false);
      } else {
        await containerRef.current.requestFullscreen();
        setFullscreen(true);
      }
    } catch {
      toast.error('Could not enter fullscreen');
    }
  };

  if (!entry) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <AmbientBackground />
        <div className="glass w-full max-w-sm rounded-3xl p-6 text-center">
          <p className="text-display text-[17px] text-ink">This app is no longer in your library</p>
          <p className="mt-1.5 text-[13px] text-ink-muted">It may have been deleted on this device.</p>
          <Button variant="primary" className="mt-4" fullWidth onClick={() => navigate('/library')}>
            Back to library
          </Button>
        </div>
      </div>
    );
  }

  const openExternally = () => {
    const win = window.open(target, '_blank', 'noopener,noreferrer');
    if (!win) {
      toast.error('Pop-up blocked', 'Allow pop-ups for SiteDeck, then try again.');
    }
  };

  const strict = entry.preferences.strictSandbox;
  const sandbox = strict
    ? 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation allow-downloads'
    : 'allow-scripts allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation allow-downloads allow-modals';
  const zoom = entry.preferences.zoom ?? 100;

  return (
    <div ref={containerRef} className="flex h-dvh flex-col bg-[var(--canvas)]">
      <AmbientBackground />

      <header className="relative z-20 px-2 pt-[max(0.4rem,env(safe-area-inset-top))]">
        <div className="glass-strong mx-auto flex w-full max-w-[1400px] items-center gap-2 rounded-2xl px-2 py-1.5">
          <IconButton label="Back to library" onClick={() => navigate('/library')}>
            <ArrowLeft className="size-4.5" />
          </IconButton>

          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <WebsiteIcon icon={entry.icon} name={entry.name} size={28} shape={settings.iconShape} eager />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold leading-tight text-ink">{entry.name}</p>
              <p className="truncate text-[10.5px] leading-tight text-ink-muted">
                {displayDomain(target)}
                {strict && ' · strict privacy'}
              </p>
            </div>
          </div>

          <IconButton
            label={state === 'loading' ? 'Loading' : 'Reload'}
            onClick={startLoading}
            disabled={externalMode}
          >
            {state === 'loading' ? (
              <Loader2 className="size-4.5 animate-spin" />
            ) : (
              <RotateCw className="size-4.5" />
            )}
          </IconButton>

          <IconButton label="Open in a new tab" onClick={openExternally}>
            <ArrowUpRight className="size-4.5" />
          </IconButton>

          <IconButton label="Toggle fullscreen" onClick={() => void toggleFullscreen()} className="max-sm:hidden">
            {fullscreen ? <Minimize2 className="size-4.5" /> : <Maximize2 className="size-4.5" />}
          </IconButton>

          <Menu
            align="end"
            trigger={
              <IconButton label="App options">
                <MoreHorizontal className="size-4.5" />
              </IconButton>
            }
            items={[
              { label: entry.name, heading: true },
              { label: 'Edit app', onSelect: () => setEditOpen(true) },
              {
                label: entry.favorite ? 'Remove from favourites' : 'Add to favourites',
                icon: <Star className="size-3.5" />,
                onSelect: () => void toggleFavorite(entry.id),
              },
              {
                label: 'Copy address',
                onSelect: () => {
                  navigator.clipboard
                    ?.writeText(target)
                    .then(() => toast.success('Address copied'))
                    .catch(() => toast.error('Could not copy the address'));
                },
              },
              'separator',
              ...(strict
                ? [
                    {
                      label: 'Turn off strict privacy',
                      icon: <ShieldCheck className="size-3.5" />,
                      onSelect: () => {
                        void useLibraryStore
                          .getState()
                          .setEntryPreferences(entry.id, { strictSandbox: false });
                        startLoading();
                        toast.show({ title: 'Strict privacy off', description: 'Reloading with normal cookies.' });
                      },
                    },
                  ]
                : [
                    {
                      label: 'Use strict privacy',
                      icon: <ShieldAlert className="size-3.5" />,
                      onSelect: () => {
                        void useLibraryStore
                          .getState()
                          .setEntryPreferences(entry.id, { strictSandbox: true });
                        startLoading();
                        toast.show({
                          title: 'Strict privacy on',
                          description: 'The site cannot use cookies inside the frame — sign-in will not work.',
                        });
                      },
                    },
                  ]),
            ]}
          />
        </div>
      </header>

      <main className="relative z-10 min-h-0 flex-1 p-2 sm:p-3">
        <div className="relative h-full w-full overflow-hidden rounded-2xl border border-stroke bg-white shadow-glass">
          {externalMode ? (
            <ExternalLaunch entry={entry} target={target} onBack={() => navigate('/library')} />
          ) : state === 'blocked' ? (
            <BlockedEmbed
              name={entry.name}
              domain={displayDomain(target)}
              onOpen={openExternally}
              onRetry={startLoading}
              onSetExternal={() => {
                void useLibraryStore.getState().setEntryPreferences(entry.id, { openMode: 'external' });
                toast.success('Always opens in a browser tab from now on');
              }}
              onEdit={() => setEditOpen(true)}
              offline={typeof navigator !== 'undefined' && navigator.onLine === false}
            />
          ) : (
            <>
              <iframe
                key={frameKey}
                ref={frameRef}
                src={target}
                title={entry.name}
                onLoad={handleLoad}
                sandbox={sandbox}
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write; screen-wake-lock"
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full border-0 bg-white"
                style={
                  zoom !== 100
                    ? {
                        width: `${100 / (zoom / 100)}%`,
                        height: `${100 / (zoom / 100)}%`,
                        transform: `scale(${zoom / 100})`,
                        transformOrigin: 'top left',
                      }
                    : undefined
                }
              />
              {state === 'loading' && (
                <motion.div
                  initial={{ opacity: 1 }}
                  animate={{ opacity: 1 }}
                  className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--canvas)]/95"
                >
                  <WebsiteIcon icon={entry.icon} name={entry.name} size={64} shape={settings.iconShape} eager />
                  <div className="flex items-center gap-2 text-[12.5px] text-ink-muted">
                    <Loader2 className="size-3.5 animate-spin" />
                    Opening {displayDomain(target)}…
                  </div>
                  <p className="max-w-xs px-4 text-center text-[11px] leading-relaxed text-ink-muted/80">
                    Some sites take a while, and some refuse to load in a frame.
                  </p>
                </motion.div>
              )}
            </>
          )}
        </div>

        {/* Always-available escape hatch. Never leave the user stranded. */}
        {!externalMode && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
            <div className="pointer-events-auto glass-strong flex items-center gap-3 rounded-full px-3 py-1.5 text-[11.5px] text-ink-muted">
              <span>
                {blankHint ? 'Blank page?' : 'Site not loading?'}
                <span className="hidden sm:inline">
                  {blankHint
                    ? ' Some sites refuse to be embedded.'
                    : ' We can open it in a real tab instead.'}
                </span>
              </span>
              <button
                type="button"
                onClick={openExternally}
                className="inline-flex shrink-0 items-center gap-1 font-medium text-accent hover:underline"
              >
                Open in browser
                <ExternalLink className="size-3" />
              </button>
              {blankHint && (
                <button
                  type="button"
                  onClick={() => setBlankHint(false)}
                  aria-label="Dismiss hint"
                  className="-mr-1 grid size-5 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface-soft hover:text-ink"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {detectIOS() && detectStandalone() && (
        <div className="pb-safe" aria-hidden="true" />
      )}

      <WebsiteFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        entry={entry}
      />
    </div>
  );
}

function ExternalLaunch({
  entry,
  target,
  onBack,
}: {
  entry: { name: string; icon: Parameters<typeof WebsiteIcon>[0]['icon'] };
  target: string;
  onBack: () => void;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-[var(--canvas)] px-6 text-center">
      <WebsiteIcon icon={entry.icon} name={entry.name} size={72} shape="squircle" eager />
      <div>
        <p className="text-display text-[18px] text-ink">{entry.name}</p>
        <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-ink-muted">
          This app is set to open in a browser tab. Tabs open outside SiteDeck so the site gets its
          own cookies, sessions and full browser features.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="primary"
          onClick={() => {
            const win = window.open(target, '_blank', 'noopener,noreferrer');
            if (!win) window.location.href = target;
          }}
        >
          <ExternalLink className="size-4" />
          Open {displayDomainSafe(target)}
        </Button>
        <Button variant="glass" onClick={onBack}>
          Back to library
        </Button>
      </div>
    </div>
  );
}

function displayDomainSafe(url: string): string {
  try {
    return displayDomain(url);
  } catch {
    return 'website';
  }
}

function BlockedEmbed({
  name,
  domain,
  onOpen,
  onRetry,
  onSetExternal,
  onEdit,
  offline = false,
}: {
  name: string;
  domain: string;
  onOpen: () => void;
  onRetry: () => void;
  onSetExternal: () => void;
  onEdit: () => void;
  offline?: boolean;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 overflow-y-auto bg-[var(--canvas)] px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-warn/12 text-warn">
        <ShieldAlert className="size-6" />
      </span>
      <div className="max-w-md">
        <p className="text-display text-[18px] text-ink">{name} won’t load inside SiteDeck</p>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
          {domain} either blocks being shown inside another app (a security header called{' '}
          <span className="font-medium text-ink-soft">frame-ancestors</span>) or it needs a full browser
          session. This is a browser rule SiteDeck cannot and should not bypass.
        </p>
        {offline && (
          <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
            You appear to be offline right now, so nothing can load — your library still works.
          </p>
        )}
        <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
          Opening it in its own tab works normally — your library stays exactly where you left it.
        </p>
      </div>
      <div className="flex flex-col items-center gap-2 sm:flex-row">
        <Button variant="primary" onClick={onOpen}>
          <ExternalLink className="size-4" />
          Open {domain}
        </Button>
        <Button variant="glass" onClick={onRetry}>
          <RotateCw className="size-4" />
          Try again
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11.5px]">
        <button type="button" onClick={onSetExternal} className="font-medium text-accent hover:underline">
          Always open in a tab
        </button>
        <button type="button" onClick={onEdit} className="font-medium text-ink-muted hover:text-ink">
          Edit app settings
        </button>
      </div>
    </div>
  );
}
