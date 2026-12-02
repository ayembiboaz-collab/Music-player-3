import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  leading?: ReactNode;
  trailing?: ReactNode;
  invalid?: boolean;
}

const fieldBase =
  'w-full rounded-xl border bg-surface-soft text-[15px] text-ink transition-[border-color,background-color,box-shadow] duration-200 placeholder:text-ink-muted placeholder:font-normal hover:border-stroke-strong focus:border-accent/50 focus:bg-surface-strong focus:outline-none focus:ring-[3px] focus:ring-accent/18 disabled:opacity-50';

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, leading, trailing, invalid, ...props },
  ref,
) {
  return (
    <div className="relative flex items-center">
      {leading && (
        <span className="pointer-events-none absolute left-3 flex items-center text-ink-muted">
          {leading}
        </span>
      )}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          fieldBase,
          'h-12',
          leading ? 'pl-10' : 'pl-3.5',
          trailing ? 'pr-11' : 'pr-3.5',
          invalid ? 'border-danger/60 ring-danger/15' : 'border-stroke-soft',
          className,
        )}
        {...props}
      />
      {trailing && <span className="absolute right-2 flex items-center">{trailing}</span>}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(fieldBase, 'min-h-24 resize-none border-stroke-soft px-3.5 py-3 leading-relaxed', className)}
        {...props}
      />
    );
  },
);
