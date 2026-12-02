import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Grouped settings panel with a title, optional description and hairline dividers. */
export function SettingsGroup({
  title,
  description,
  children,
  footer,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('glass rounded-[24px] p-4 sm:p-5', className)}>
      <header className="mb-1">
        <h2 className="text-[14.5px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
        {description && (
          <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">{description}</p>
        )}
      </header>
      <div className="mt-2 divide-y divide-stroke-soft">{children}</div>
      {footer && <div className="mt-3 border-t border-stroke-soft pt-3">{footer}</div>}
    </section>
  );
}

export function Note({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'warn' }) {
  return (
    <p
      className={cn(
        'rounded-xl border px-3 py-2.5 text-[11.5px] leading-relaxed',
        tone === 'warn'
          ? 'border-warn/30 bg-warn/8 text-ink-soft'
          : 'border-stroke-soft bg-surface-soft text-ink-muted',
      )}
    >
      {children}
    </p>
  );
}

export function CapabilityRow({ label, supported, note }: { label: string; supported: boolean; note?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-[12.5px] font-medium text-ink">{label}</p>
        {note && <p className="text-[11px] leading-relaxed text-ink-muted">{note}</p>}
      </div>
      <span
        className={cn(
          'shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
          supported ? 'bg-ok/12 text-ok' : 'bg-surface-soft text-ink-muted',
        )}
      >
        {supported ? 'Supported' : 'Unavailable'}
      </span>
    </div>
  );
}
