import { Clock, FolderOpen, LayoutGrid, Plus, Settings2, Star, Wand2 } from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useLibraryStore } from '@/store/useLibraryStore';
import { countByCollection } from '@/lib/library';
import { pluralize } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Logo, Wordmark } from './Logo';
import { Button } from './ui/Button';

const PRIMARY = [
  { to: '/library', label: 'Library', icon: LayoutGrid },
  { to: '/favorites', label: 'Favorites', icon: Star },
  { to: '/recent', label: 'Recent', icon: Clock },
] as const;

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all duration-200',
    isActive
      ? 'bg-surface-solid/80 text-ink shadow-glass-sm'
      : 'text-ink-soft hover:bg-surface-soft hover:text-ink',
  );
}

/** Desktop rail. Floating glass panel, matching the phone nav visually. */
export function SideNav({ onAdd, onOpenPalette }: { onAdd: () => void; onOpenPalette: () => void }) {
  const collections = useLibraryStore((state) => state.collections);
  const entries = useLibraryStore((state) => state.entries);
  const counts = countByCollection(entries);
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <aside className="sticky top-0 hidden h-dvh w-[286px] shrink-0 p-3 lg:block">
      <div className="glass flex h-full flex-col overflow-hidden rounded-[26px]">
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <Wordmark />
          <button
            type="button"
            onClick={onOpenPalette}
            className="rounded-lg border border-stroke-soft px-1.5 py-1 text-[11px] font-medium text-ink-muted transition hover:text-ink"
            aria-label="Open command palette"
          >
            ⌘K
          </button>
        </div>

        <div className="px-3 pb-2">
          <Button variant="primary" fullWidth onClick={onAdd} className="h-10">
            <Plus className="size-4" />
            Add website
          </Button>
        </div>

        <nav aria-label="Primary" className="flex flex-col gap-1 px-3 py-2">
          {PRIMARY.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={navLinkClass}>
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn('size-4.5 transition-colors', isActive ? 'text-accent' : 'text-ink-muted')}
                  />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between px-4 pb-1.5">
            <p className="text-eyebrow">Collections</p>
            <button
              type="button"
              onClick={() => navigate('/settings/library')}
              className="text-[11px] font-medium text-ink-muted transition hover:text-accent"
            >
              Manage
            </button>
          </div>
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            {collections.length === 0 ? (
              <p className="px-3 text-[12px] leading-relaxed text-ink-muted">
                Group apps into collections like Work, Music or Reading.
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {collections.map((collection) => {
                  const active = location.pathname === `/collections/${collection.id}`;
                  return (
                    <li key={collection.id}>
                      <NavLink
                        to={`/collections/${collection.id}`}
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] transition-colors',
                          active
                            ? 'bg-surface-solid/70 text-ink shadow-glass-sm'
                            : 'text-ink-soft hover:bg-surface-soft hover:text-ink',
                        )}
                      >
                        <span
                          className="grid size-5 place-items-center rounded-md text-[11px]"
                          style={{ background: 'var(--surface-soft)' }}
                        >
                          {collection.emoji ?? <FolderOpen className="size-3.5 text-ink-muted" />}
                        </span>
                        <span className="flex-1 truncate">{collection.name}</span>
                        <span className="text-[11px] tabular-nums text-ink-muted">
                          {counts[collection.id] ?? 0}
                        </span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="mt-auto border-t border-stroke-soft p-3">
          <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-surface-soft px-3 py-2.5">
            <Logo size={22} />
            <div className="min-w-0">
              <p className="truncate text-[12px] font-medium text-ink">
                {pluralize(entries.length, 'app')} on this device
              </p>
              <p className="truncate text-[11px] text-ink-muted">Local-first · no account</p>
            </div>
          </div>
          <NavLink to="/settings" className={navLinkClass}>
            {({ isActive }) => (
              <>
                <Settings2
                  className={cn('size-4.5', isActive ? 'text-accent' : 'text-ink-muted')}
                />
                Settings
              </>
            )}
          </NavLink>
        </div>
      </div>
    </aside>
  );
}

const MOBILE = [
  { to: '/library', label: 'Library', icon: LayoutGrid },
  { to: '/favorites', label: 'Favorites', icon: Star },
  { to: '/recent', label: 'Recent', icon: Clock },
  { to: '/settings', label: 'Settings', icon: Settings2 },
] as const;

/** Phone navigation: floating glass bar with a lifted add button in the middle. */
export function BottomNav({ onAdd }: { onAdd: () => void }) {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="glass-strong flex w-full max-w-[460px] items-center justify-around gap-0.5 rounded-[26px] px-1.5 py-1.5">
        {MOBILE.slice(0, 2).map((item) => (
          <MobileTab key={item.to} {...item} />
        ))}

        <button
          type="button"
          onClick={onAdd}
          aria-label="Add website"
          className="relative -mt-6 grid size-[52px] shrink-0 place-items-center rounded-full bg-accent text-accent-contrast shadow-[0_14px_30px_-12px_var(--accent-glow),inset_0_1px_0_rgb(255_255_255/0.3)] transition active:scale-95"
        >
          <Plus className="size-6" strokeWidth={2.2} />
        </button>

        {MOBILE.slice(2).map((item) => (
          <MobileTab key={item.to} {...item} />
        ))}
      </div>
    </nav>
  );
}

function MobileTab({
  to,
  label,
  icon: Icon,
}: {
  to: string;
  label: string;
  icon: typeof LayoutGrid;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'flex min-w-[62px] flex-col items-center gap-1 rounded-2xl px-2 py-1.5 transition-colors',
          isActive ? 'text-accent' : 'text-ink-muted',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className="size-[21px]" strokeWidth={isActive ? 2.3 : 1.9} />
          <span className="text-[10.5px] font-medium tracking-[0.01em]">{label}</span>
        </>
      )}
    </NavLink>
  );
}

/** Small helper used by the empty state and command palette. */
export function AddAppHint() {
  return (
    <p className="flex items-center gap-1.5 text-[12px] text-ink-muted">
      <Wand2 className="size-3.5" />
      Paste any address — SiteDeck names and iconifies it for you.
    </p>
  );
}
