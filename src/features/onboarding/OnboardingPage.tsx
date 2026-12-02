import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Lock, Monitor, Smartphone, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AccentName, ThemeMode } from '@/types';
import { AmbientBackground } from '@/components/AmbientBackground';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/Button';
import { ACCENTS } from '@/lib/colors';
import { useLibraryStore } from '@/store/useLibraryStore';
import { detectIOS, detectStandalone } from '@/lib/platform';
import { cn } from '@/lib/cn';

const STEPS = ['Welcome', 'Look', 'Ready'] as const;

export function OnboardingPage() {
  const navigate = useNavigate();
  const settings = useLibraryStore((state) => state.settings);
  const updateSettings = useLibraryStore((state) => state.updateSettings);
  const [step, setStep] = useState(0);
  const [finishing, setFinishing] = useState(false);

  const finish = async (options?: { addFirst?: boolean }) => {
    setFinishing(true);
    try {
      await updateSettings({ onboardedAt: Date.now() });
      navigate(options?.addFirst ? '/library?add=1' : '/library', { replace: true });
    } finally {
      setFinishing(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-8">
      <AmbientBackground />

      <div className="mb-6 flex items-center gap-3">
        <Logo size={40} />
        <div>
          <p className="text-display text-[20px] leading-none text-ink">SiteDeck</p>
          <p className="mt-1 text-[11.5px] text-ink-muted">Your web apps, in one place</p>
        </div>
      </div>

      <div className="glass-strong w-full max-w-[520px] overflow-hidden rounded-[28px]">
        <div className="flex gap-1.5 px-6 pt-5">
          {STEPS.map((label, index) => (
            <div
              key={label}
              className={cn(
                'h-1 flex-1 rounded-full transition-colors duration-400',
                index <= step ? 'bg-accent' : 'bg-stroke-strong/50',
              )}
            />
          ))}
        </div>

        <div className="min-h-[336px] px-6 py-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
            >
              {step === 0 && (
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent">
                    <Sparkles className="size-3" />
                    No account needed
                  </span>
                  <h1 className="text-display mt-3 text-[25px] leading-tight text-ink">
                    Turn any website into an app
                  </h1>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
                    Add a music player, a chat app, a dashboard — anything with an address. SiteDeck
                    gives each one a name, an icon and a place you can tap.
                  </p>

                  <ul className="mt-5 space-y-2.5">
                    {[
                      { icon: <Lock className="size-3.5" />, text: 'Stored on this device only — no server, no sync' },
                      { icon: <Smartphone className="size-3.5" />, text: 'Works on iPhone and desktop, installable to the Home Screen' },
                      { icon: <Monitor className="size-3.5" />, text: 'Sign in to each site the way you normally would' },
                    ].map((item) => (
                      <li key={item.text} className="flex items-start gap-2.5 text-[12.5px] text-ink-soft">
                        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-surface-soft text-accent">
                          {item.icon}
                        </span>
                        {item.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {step === 1 && (
                <div>
                  <h1 className="text-display text-[23px] leading-tight text-ink">Make it yours</h1>
                  <p className="mt-1.5 text-[13px] text-ink-muted">
                    Both themes are built for long sessions. You can change this any time.
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {(
                      [
                        { value: 'light', label: 'Light' },
                        { value: 'dark', label: 'Dark' },
                        { value: 'system', label: 'System' },
                      ] as Array<{ value: ThemeMode; label: string }>
                    ).map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => void updateSettings({ theme: option.value })}
                        aria-pressed={settings.theme === option.value}
                        className={cn(
                          'rounded-2xl border p-2 text-left transition',
                          settings.theme === option.value
                            ? 'border-accent/60 ring-2 ring-accent/25'
                            : 'border-stroke-soft hover:border-stroke-strong',
                        )}
                      >
                        <div
                          className={cn(
                            'mb-1.5 h-14 rounded-xl border',
                            option.value === 'dark'
                              ? 'border-white/10 bg-[#0b0b12]'
                              : option.value === 'light'
                                ? 'border-black/10 bg-[#f2f3f9]'
                                : 'border-stroke-soft bg-[linear-gradient(110deg,#f2f3f9_50%,#0b0b12_50%)]',
                          )}
                        >
                          <div className="flex h-full items-end gap-1 p-1.5">
                            <span className="size-3 rounded-[4px] bg-accent/80" />
                            <span className="size-3 rounded-[4px] bg-accent/40" />
                          </div>
                        </div>
                        <span className="text-[11.5px] font-medium text-ink">{option.label}</span>
                      </button>
                    ))}
                  </div>

                  <p className="mt-5 mb-2 text-[12px] font-medium text-ink-soft">Accent colour</p>
                  <div className="flex flex-wrap gap-2">
                    {ACCENTS.map((accent) => (
                      <button
                        key={accent.id}
                        type="button"
                        aria-label={accent.label}
                        aria-pressed={settings.accent === accent.id}
                        onClick={() => void updateSettings({ accent: accent.id as AccentName })}
                        className={cn(
                          'size-9 rounded-full transition-transform',
                          settings.accent === accent.id
                            ? 'ring-2 ring-ink/50 ring-offset-2 ring-offset-[var(--surface-solid)]'
                            : 'hover:scale-105',
                        )}
                        style={{ background: accent.swatch }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div>
                  <h1 className="text-display text-[23px] leading-tight text-ink">You’re ready</h1>
                  <p className="mt-1.5 text-[13px] text-ink-muted">
                    Two things worth doing before you start.
                  </p>

                  <div className="mt-4 space-y-2.5">
                    <div className="rounded-2xl border border-stroke-soft bg-surface-soft p-3.5">
                      <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                        <Smartphone className="size-4 text-accent" />
                        Add SiteDeck to your Home Screen
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                        {detectIOS()
                          ? 'In Safari: tap Share → Add to Home Screen → Add. It opens full-screen with its own icon.'
                          : 'Use your browser’s install button in the address bar to get a standalone window.'}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-stroke-soft bg-surface-soft p-3.5">
                      <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                        <Check className="size-4 text-ok" />
                        Your data stays here
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                        Export a backup from Settings → Storage whenever you add a batch of apps. It is a
                        single JSON file you own.
                      </p>
                    </div>
                  </div>

                  {detectStandalone() && (
                    <p className="mt-3 text-[11.5px] text-ink-muted">
                      You are already running SiteDeck as an installed app.
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-stroke-soft bg-surface-soft/40 px-6 py-4">
          <button
            type="button"
            onClick={() => void finish()}
            className="text-[12px] font-medium text-ink-muted transition hover:text-ink"
          >
            Skip
          </button>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button variant="ghost" onClick={() => setStep((current) => current - 1)}>
                Back
              </Button>
            )}
            {step < 2 ? (
              <Button variant="primary" onClick={() => setStep((current) => current + 1)}>
                Continue
                <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button variant="primary" loading={finishing} onClick={() => void finish({ addFirst: true })}>
                Add my first website
              </Button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-5 max-w-sm text-center text-[11px] leading-relaxed text-ink-muted">
        SiteDeck never asks for your passwords and never uploads your library.
      </p>
    </div>
  );
}
