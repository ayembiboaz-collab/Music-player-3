import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface SelectProps<T extends string = string> {
  value: T;
  onValueChange: (value: T) => void;
  options: Array<SelectOption<T>>;
  label: string;
  placeholder?: string;
  className?: string;
  id?: string;
}

export function Select<T extends string = string>({
  value,
  onValueChange,
  options,
  label,
  placeholder = 'Select…',
  className,
  id,
}: SelectProps<T>) {
  const selected = options.find((option) => option.value === value);
  return (
    <SelectPrimitive.Root value={value} onValueChange={(next) => onValueChange(next as T)}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={label}
        className={cn(
          'inline-flex h-11 w-full min-w-[9rem] items-center justify-between gap-2 rounded-xl border border-stroke-soft bg-surface-soft px-3.5 text-[14px] text-ink transition hover:border-stroke-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
          className,
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder}>{selected?.label}</SelectPrimitive.Value>
        <SelectPrimitive.Icon>
          <ChevronDown className="size-4 text-ink-muted" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="z-[80] max-h-[min(320px,60vh)] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-2xl border border-stroke bg-surface-solid/95 p-1.5 shadow-float backdrop-blur-xl animate-[pop_0.16s_ease-out]"
        >
          <SelectPrimitive.Viewport>
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="relative flex cursor-pointer flex-col rounded-xl px-3 py-2 pr-8 text-[13.5px] text-ink outline-none select-none data-[disabled]:opacity-40 data-[highlighted]:bg-accent-soft"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                {option.description && (
                  <span className="text-[11.5px] text-ink-muted">{option.description}</span>
                )}
                <SelectPrimitive.ItemIndicator className="absolute right-2.5 top-2.5">
                  <Check className="size-4 text-accent" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
