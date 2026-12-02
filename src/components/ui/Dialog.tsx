import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button, IconButton } from './Button';

/**
 * One modal primitive for the whole app.
 *
 * On phones it is a bottom sheet (thumb-reachable, respects the home indicator);
 * on >=640px it becomes a centred floating glass panel. The same animation
 * utilities handle both, so there is only one implementation to maintain.
 */

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Hide the visible title bar but keep it available to screen readers. */
  hideHeader?: boolean;
  className?: string;
  bodyClassName?: string;
  size?: 'sm' | 'md' | 'lg';
  dismissible?: boolean;
}

const SIZES = {
  sm: 'sm:max-w-[440px]',
  md: 'sm:max-w-[560px]',
  lg: 'sm:max-w-[720px]',
} as const;

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  hideHeader = false,
  className,
  bodyClassName,
  size = 'md',
  dismissible = true,
}: ModalProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[rgb(9_11_22/0.38)] backdrop-blur-[3px] dark:bg-[rgb(0_0_0/0.55)]" />
        <DialogPrimitive.Content
          data-dialog="panel"
          onInteractOutside={(event) => {
            if (!dismissible) event.preventDefault();
          }}
          onEscapeKeyDown={(event) => {
            if (!dismissible) event.preventDefault();
          }}
          className={cn(
            'dialog-panel glass-strong fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col overflow-hidden rounded-t-[28px] outline-none',
            'sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100vw-3rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px]',
            SIZES[size],
            className,
          )}
        >
          <div className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-stroke-strong/70 sm:hidden" />
          {!hideHeader && (
            <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-1 sm:px-6 sm:pt-5">
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-display text-[19px] text-ink">
                  {title}
                </DialogPrimitive.Title>
                {description ? (
                  <DialogPrimitive.Description className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                    {description}
                  </DialogPrimitive.Description>
                ) : (
                  <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
                )}
              </div>
              <DialogPrimitive.Close asChild>
                <IconButton label="Close" size="sm" variant="ghost" className="-mr-1 -mt-0.5">
                  <X className="size-4.5" />
                </IconButton>
              </DialogPrimitive.Close>
            </div>
          )}
          {hideHeader && (
            <>
              <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">
                {description ?? title}
              </DialogPrimitive.Description>
            </>
          )}

          <div
            className={cn(
              'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-4 sm:px-6',
              bodyClassName,
            )}
          >
            {children}
          </div>

          {footer && (
            <div className="shrink-0 border-t border-stroke-soft bg-surface-soft/60 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-6 sm:py-4">
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'accent';
  onConfirm: () => void;
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  loading,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      size="sm"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="glass" onClick={() => onOpenChange(false)} fullWidth className="sm:w-auto">
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
            fullWidth
            className="sm:w-auto"
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="pb-2" />
    </Modal>
  );
}

export const DialogClose = DialogPrimitive.Close;
