import { MoreHorizontal, Star } from 'lucide-react';
import type { IconShape, WebsiteEntry } from '@/types';
import { WebsiteIcon } from '@/components/WebsiteIcon';
import { ContextMenuArea, Menu, type MenuItemSpec } from '@/components/ui/Menu';
import { IconButton } from '@/components/ui/Button';
import { displayDomain } from '@/lib/url';
import { formatRelativeTime } from '@/lib/format';
import { accentHex } from '@/lib/colors';
import { cn } from '@/lib/cn';

export interface CardActions {
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
  onDuplicate: () => void;
  onCopyLink: () => void;
}

function buildMenuItems(entry: WebsiteEntry, actions: CardActions): Array<MenuItemSpec | 'separator' | { label: string; heading: true }> {
  return [
    { label: entry.name, heading: true },
    { label: 'Open app', onSelect: actions.onOpen, shortcut: '↵' },
    {
      label: entry.favorite ? 'Remove from favourites' : 'Add to favourites',
      onSelect: actions.onToggleFavorite,
    },
    'separator',
    { label: 'Edit app', onSelect: actions.onEdit },
    { label: 'Duplicate', onSelect: actions.onDuplicate },
    { label: 'Copy address', onSelect: actions.onCopyLink },
    'separator',
    { label: 'Delete', onSelect: actions.onDelete, destructive: true },
  ];
}

export interface WebsiteCardProps extends CardActions {
  entry: WebsiteEntry;
  view: 'grid-lg' | 'grid-sm';
  shape: IconShape;
  showDomain: boolean;
  dragging?: boolean;
}

/** Grid tile: icon-forward, minimal chrome, one obvious tap target. */
export function WebsiteCard({
  entry,
  view,
  shape,
  showDomain,
  dragging,
  ...actions
}: WebsiteCardProps) {
  const items = buildMenuItems(entry, { ...actions, ...{} } as CardActions);
  const large = view === 'grid-lg';

  return (
    <ContextMenuArea items={items}>
      <div
        className={cn(
          'group glass glass-interactive relative flex flex-col items-center rounded-[22px] px-2 outline-none',
          large ? 'pb-3 pt-3.5' : 'pb-2 pt-2.5',
          dragging && 'z-20 shadow-float ring-1 ring-accent/40',
        )}
      >
        {entry.favorite && (
          <span
            className="absolute left-1.5 top-1.5 text-amber-400 drop-shadow-sm"
            aria-label="Favourite"
          >
            <Star className="size-3" fill="currentColor" strokeWidth={0} />
          </span>
        )}

        <div className="absolute right-0.5 top-0.5 opacity-0 transition-opacity duration-150 focus-within:opacity-100 group-hover:opacity-100 max-lg:opacity-100">
          <Menu
            align="end"
            items={items}
            trigger={
              <IconButton
                label={`Options for ${entry.name}`}
                size="sm"
                variant="ghost"
                className="size-7 text-ink-muted"
                onClick={(event) => event.stopPropagation()}
              >
                <MoreHorizontal className="size-4" />
              </IconButton>
            }
          />
        </div>

        <button
          type="button"
          onClick={actions.onOpen}
          className="flex w-full flex-col items-center gap-2 rounded-2xl px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          aria-label={`Open ${entry.name}`}
        >
          <WebsiteIcon
            icon={entry.icon}
            name={entry.name}
            size={large ? 62 : 44}
            shape={shape}
            glow={accentHex(entry.accent)}
            className="transition-transform duration-300 ease-[var(--ease-spring)] group-hover:scale-[1.04]"
          />
          <span className="w-full">
            <span
              className={cn(
                'block truncate text-center font-medium leading-tight text-ink',
                large ? 'text-[12.5px]' : 'text-[11px]',
              )}
            >
              {entry.name}
            </span>
            {showDomain && large && (
              <span className="mt-0.5 block truncate text-center text-[10.5px] text-ink-muted">
                {displayDomain(entry.url)}
              </span>
            )}
          </span>
        </button>
      </div>
    </ContextMenuArea>
  );
}

export interface WebsiteRowProps extends CardActions {
  entry: WebsiteEntry;
  shape: IconShape;
  compact?: boolean;
}

/** List row: scannable, shows domain and last-used context. */
export function WebsiteRow({ entry, shape, compact, ...actions }: WebsiteRowProps) {
  const items = buildMenuItems(entry, actions);

  return (
    <ContextMenuArea items={items}>
      <div
        className={cn(
          'group glass glass-interactive flex items-center gap-3 rounded-2xl pr-1.5',
          compact ? 'py-1.5 pl-2.5' : 'py-2.5 pl-3',
        )}
      >
        <button
          type="button"
          onClick={actions.onOpen}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          aria-label={`Open ${entry.name}`}
        >
          <WebsiteIcon
            icon={entry.icon}
            name={entry.name}
            size={compact ? 32 : 40}
            shape={shape}
            glow={accentHex(entry.accent)}
          />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-[13.5px] font-medium text-ink">{entry.name}</span>
              {entry.favorite && (
                <Star className="size-3 shrink-0 text-amber-400" fill="currentColor" strokeWidth={0} />
              )}
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-ink-muted">
              <span className="truncate">{displayDomain(entry.url)}</span>
              {entry.description && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{entry.description}</span>
                </>
              )}
            </span>
          </span>
          {!compact && (
            <span className="hidden shrink-0 text-[11px] text-ink-muted sm:block">
              {entry.lastOpenedAt ? formatRelativeTime(entry.lastOpenedAt) : 'Not opened yet'}
            </span>
          )}
        </button>
        <Menu
          align="end"
          items={items}
          trigger={
            <IconButton label={`Options for ${entry.name}`} size="sm" variant="ghost" className="text-ink-muted">
              <MoreHorizontal className="size-4" />
            </IconButton>
          }
        />
      </div>
    </ContextMenuArea>
  );
}
