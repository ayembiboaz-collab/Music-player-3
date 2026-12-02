import { Check, Copy, MonitorDown, Share, Smartphone, SquarePlus } from 'lucide-react';
import { useState } from 'react';
import { Modal } from './ui/Dialog';
import { Button } from './ui/Button';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { detectIOS, detectStandalone, detectSafari } from '@/lib/platform';
import { useToast } from './ui/Toast';

/** Numbered instruction row with a soft glass numeral. */
function Step({ index, title, children }: { index: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-[11.5px] font-semibold text-accent">
        {index}
      </span>
      <div className="min-w-0">
        <p className="text-[13.5px] font-medium text-ink">{title}</p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-muted">{children}</p>
      </div>
    </li>
  );
}

export function InstallGuide({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { available, promptInstall } = useInstallPrompt();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const ios = detectIOS();
  const standalone = detectStandalone();
  const safari = detectSafari();

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + import.meta.env.BASE_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy', 'Copy the address from your browser’s address bar instead.');
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Add SiteDeck to the Home Screen"
      description={
        standalone
          ? 'SiteDeck is already running as an installed web app.'
          : 'Installing gives you a full-screen window, its own icon and offline access to your library.'
      }
      size="md"
    >
      {standalone ? (
        <div className="flex items-start gap-3 rounded-2xl bg-surface-soft p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ok/15 text-ok">
            <Check className="size-4.5" />
          </span>
          <div>
            <p className="text-[13.5px] font-medium text-ink">You’re all set</p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-muted">
              This window is the installed app. Your library is stored locally and will still be here
              when you reopen it from the Home Screen.
            </p>
          </div>
        </div>
      ) : ios ? (
        <ol className="space-y-4">
          <Step index={1} title="Open SiteDeck in Safari">
            {safari
              ? 'You are in Safari — carry on to the next step.'
              : 'Home Screen web apps can only be added from Safari on iPhone and iPad.'}
          </Step>
          <Step index={2} title="Tap the Share button">
            <span className="inline-flex items-center gap-1">
              <Share className="inline size-3.5" /> The square with an arrow, in the toolbar.
            </span>
          </Step>
          <Step index={3} title="Choose “Add to Home Screen”">
            <span className="inline-flex items-center gap-1">
              <SquarePlus className="inline size-3.5" /> Scroll the share sheet if you cannot see it.
            </span>
          </Step>
          <Step index={4} title="Turn on “Open as Web App” where offered, then tap Add">
            On iOS 17 and later this opens SiteDeck without Safari’s toolbars.
          </Step>
        </ol>
      ) : (
        <ol className="space-y-4">
          <Step index={1} title="Use an installable browser">
            Chrome, Edge or Brave on desktop and Android show an install button in the address bar.
          </Step>
          <Step index={2} title="Install">
            Look for the install icon in the address bar, or open the browser menu and choose
            “Install SiteDeck” / “Add to Home screen”.
          </Step>
          <Step index={3} title="Launch from your dock or app list">
            The installed app opens in its own window with an offline application shell.
          </Step>
        </ol>
      )}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        {available && (
          <Button
            variant="primary"
            onClick={async () => {
              const outcome = await promptInstall();
              if (outcome === 'accepted') toast.success('Installing SiteDeck');
            }}
            fullWidth
          >
            <MonitorDown className="size-4" />
            Install now
          </Button>
        )}
        <Button variant="glass" onClick={copyLink} fullWidth>
          {copied ? <Check className="size-4 text-ok" /> : <Copy className="size-4" />}
          {copied ? 'Link copied' : 'Copy app link'}
        </Button>
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-stroke-soft p-3">
        <Smartphone className="mt-0.5 size-4 shrink-0 text-ink-muted" />
        <p className="text-[11.5px] leading-relaxed text-ink-muted">
          On iPhone the installed app keeps its own storage and cookies, separate from Safari. That
          means websites you sign in to inside SiteDeck stay signed in there, not in Safari.
        </p>
      </div>
    </Modal>
  );
}
