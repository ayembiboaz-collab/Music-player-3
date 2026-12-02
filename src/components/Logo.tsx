import { cn } from '@/lib/cn';

/**
 * SiteDeck mark: three stacked glass cards with a light source behind them —
 * a literal "deck" of sites. Original vector artwork, drawn inline so it stays
 * crisp at any size and costs no extra request.
 */
export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      role="img"
      aria-label="SiteDeck"
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient id="sd-mark-a" x1="8" y1="4" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9d8cff" />
          <stop offset="0.55" stopColor="#6b5bff" />
          <stop offset="1" stopColor="#3f2bd8" />
        </linearGradient>
        <linearGradient id="sd-mark-b" x1="10" y1="10" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.08" />
        </linearGradient>
        <linearGradient id="sd-mark-gloss" x1="24" y1="6" x2="24" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="40" height="40" rx="12" fill="url(#sd-mark-a)" />
      <rect x="4" y="4" width="40" height="40" rx="12" fill="url(#sd-mark-gloss)" />
      <rect
        x="12.5"
        y="14.5"
        width="25"
        height="18"
        rx="5.5"
        fill="url(#sd-mark-b)"
        stroke="white"
        strokeOpacity="0.55"
        strokeWidth="1.1"
      />
      <rect
        x="9"
        y="19"
        width="19"
        height="14"
        rx="4.5"
        fill="#ffffff"
        fillOpacity="0.9"
        stroke="white"
        strokeOpacity="0.6"
        strokeWidth="1"
      />
      <circle cx="14" cy="24" r="1.7" fill="#6b5bff" />
      <rect x="17.5" y="23" width="7.5" height="2" rx="1" fill="#6b5bff" fillOpacity="0.5" />
      <circle cx="14" cy="28.5" r="1.7" fill="#6b5bff" fillOpacity="0.55" />
      <rect x="17.5" y="27.5" width="5" height="2" rx="1" fill="#6b5bff" fillOpacity="0.28" />
    </svg>
  );
}

export function Wordmark({ size = 30, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <Logo size={size} />
      <span className="text-display text-[17px] leading-none text-ink">SiteDeck</span>
    </span>
  );
}
