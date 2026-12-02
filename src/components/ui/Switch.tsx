import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '@/lib/cn';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  className?: string;
  /** Hide the visible text (when the row already renders its own label). */
  hideLabel?: boolean;
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  className,
  hideLabel = false,
}: SwitchProps) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      {!hideLabel && (
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-medium text-ink">{label}</p>
          {description && (
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-muted">{description}</p>
          )}
        </div>
      )}
      <SwitchPrimitive.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-label={hideLabel ? label : undefined}
        className={cn(
          'relative mt-0.5 h-[30px] w-[50px] shrink-0 cursor-pointer rounded-full border transition-colors duration-250',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
          'disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'border-transparent bg-accent' : 'border-stroke-soft bg-stroke-strong/60',
        )}
      >
        <SwitchPrimitive.Thumb
          className={cn(
            'block size-[24px] rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.28)] transition-transform duration-250 ease-[var(--ease-spring)]',
            checked ? 'translate-x-[22px]' : 'translate-x-[3px]',
          )}
        />
      </SwitchPrimitive.Root>
    </div>
  );
}

/** A grouped settings row: label, description, trailing control. */
export function SettingRow({
  title,
  description,
  children,
  className,
  stacked = false,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  stacked?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex gap-4 py-3.5',
        stacked ? 'flex-col items-stretch' : 'items-center justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-ink">{title}</p>
        {description && (
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-muted">{description}</p>
        )}
      </div>
      <div className={cn('shrink-0', stacked && 'w-full')}>{children}</div>
    </div>
  );
}
