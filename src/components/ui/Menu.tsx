import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as ContextMenu from '@radix-ui/react-context-menu';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

const SURFACE =
  'z-[70] min-w-[200px] overflow-hidden rounded-2xl border border-stroke bg-surface-solid/92 p-1.5 shadow-float backdrop-blur-2xl animate-[pop_0.15s_ease-out]';
const ITEM =
  'flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] text-ink outline-none select-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-accent-soft';

export interface MenuItemSpec {
  label: string;
  icon?: ReactNode;
  onSelect?: () => void;
  shortcut?: string;
  destructive?: boolean;
  disabled?: boolean;
}

function ItemRow({ item }: { item: MenuItemSpec }) {
  return (
    <>
      {item.icon && <span className="text-ink-muted">{item.icon}</span>}
      <span className={cn('flex-1', item.destructive && 'text-danger')}>{item.label}</span>
      {item.shortcut && (
        <span className="ml-2 text-[11px] tracking-wide text-ink-muted">{item.shortcut}</span>
      )}
    </>
  );
}

/** Dropdown menu anchored to a trigger (the "…" button on cards). */
export function Menu({
  trigger,
  items,
  align = 'end',
  children,
}: {
  trigger: ReactNode;
  items?: Array<MenuItemSpec | 'separator' | { label: string; heading: true }>;
  align?: 'start' | 'center' | 'end';
  children?: ReactNode;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align={align} sideOffset={6} className={SURFACE}>
          {items?.map((item, index) => {
            if (item === 'separator') {
              return (
                <DropdownMenu.Separator
                  key={`sep-${index}`}
                  className="my-1 h-px bg-stroke-soft"
                />
              );
            }
            if ('heading' in item) {
              return (
                <DropdownMenu.Label
                  key={`label-${index}`}
                  className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-wider text-ink-muted uppercase"
                >
                  {item.label}
                </DropdownMenu.Label>
              );
            }
            return (
              <DropdownMenu.Item
                key={item.label}
                disabled={item.disabled}
                onSelect={() => item.onSelect?.()}
                className={ITEM}
              >
                <ItemRow item={item} />
              </DropdownMenu.Item>
            );
          })}
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Right-click / long-press context menu wrapper. */
export function ContextMenuArea({
  children,
  items,
}: {
  children: ReactNode;
  items: Array<MenuItemSpec | 'separator' | { label: string; heading: true }>;
}) {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className={SURFACE}>
          {items.map((item, index) => {
            if (item === 'separator') {
              return <ContextMenu.Separator key={`sep-${index}`} className="my-1 h-px bg-stroke-soft" />;
            }
            if ('heading' in item) {
              return (
                <ContextMenu.Label
                  key={`label-${index}`}
                  className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-wider text-ink-muted uppercase"
                >
                  {item.label}
                </ContextMenu.Label>
              );
            }
            return (
              <ContextMenu.Item
                key={item.label}
                disabled={item.disabled}
                onSelect={() => item.onSelect?.()}
                className={ITEM}
              >
                <ItemRow item={item} />
              </ContextMenu.Item>
            );
          })}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
