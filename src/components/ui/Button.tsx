import { Slot } from '@radix-ui/react-slot';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './Misc';

type Variant = 'primary' | 'glass' | 'ghost' | 'danger' | 'plain';
type Size = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

const VARIANTS: Record<Variant, string> = {
  primary:
    'text-accent-contrast bg-accent shadow-[0_10px_26px_-14px_var(--accent-glow),inset_0_1px_0_rgb(255_255_255/0.28)] hover:brightness-[1.06] active:brightness-95',
  glass: 'glass glass-interactive text-ink',
  ghost: 'text-ink-soft hover:text-ink hover:bg-surface-soft active:bg-surface',
  danger:
    'text-white bg-danger shadow-[0_10px_26px_-14px_rgb(217_72_72/0.6)] hover:brightness-105',
  plain: 'text-ink',
};

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-[13px] gap-1.5 rounded-full',
  md: 'h-11 px-5 text-[14px] gap-2 rounded-full',
  lg: 'h-12 px-6 text-[15px] gap-2 rounded-full',
  icon: 'h-11 w-11 rounded-full justify-center',
  'icon-sm': 'h-9 w-9 rounded-full justify-center',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  asChild?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'glass',
    size = 'md',
    asChild = false,
    loading = false,
    fullWidth = false,
    disabled,
    children,
    ...props
  },
  ref,
) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      ref={ref}
      // 44px minimum touch target on phones, tightened on pointer devices.
      className={cn(
        'relative inline-flex select-none items-center justify-center font-medium whitespace-nowrap',
        'transition-[transform,box-shadow,background-color,color,filter] duration-200 ease-out',
        'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
        SIZES[size],
        VARIANTS[variant],
        fullWidth && 'w-full',
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <>
          <Spinner className="size-4" />
          <span className="sr-only">Working…</span>
          {children}
        </>
      ) : (
        children
      )}
    </Comp>
  );
});

export interface IconButtonProps extends Omit<ButtonProps, 'size' | 'children'> {
  label: string;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

/** Square-ish icon-only control with an always-present accessible name. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, className, variant = 'ghost', size = 'md', children, ...props },
  ref,
) {
  const sizes = { sm: 'icon-sm', md: 'icon', lg: 'icon' } as const;
  return (
    <Button
      ref={ref}
      aria-label={label}
      title={label}
      variant={variant}
      size={sizes[size]}
      className={cn(size === 'lg' && 'size-12', className)}
      {...props}
    >
      {children}
    </Button>
  );
});
