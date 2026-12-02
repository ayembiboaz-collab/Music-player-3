import { AnimatePresence, Reorder, motion } from 'motion/react';
import {
  ArrowUpDown,
  Check,
  FolderOpen,
  Grid2x2,
  Grid3x3,
  Layers,
  List,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import type { LibraryView, SortMode, WebsiteEntry } from '@/types';
import type { AppShellContext } from '@/components/AppShell';
import { Button, IconButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Menu } from '@/components/ui/Menu';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { EmptyState, SectionHeader, Segmented } from '@/components/ui/Misc';
import { useToast } from '@/components/ui/Toast';
import { WebsiteIcon } from '@/components/WebsiteIcon';
import { AddAppHint } from '@/components/Navigation';
import { WebsiteFormDialog } from '@/features/websites/WebsiteFormDialog';
import { CollectionsDialog } from '@/features/collections/CollectionsDialog';
import { useLibraryStore } from '@/store/useLibraryStore';
import {
  favoriteEntries,
  filterEntries,
  recentEntries,
  resolveOpenMode,
  sortEntries,
} from '@/lib/library';
import { greeting, pluralize } from '@/lib/format';
import { launchHref } from '@/lib/url';
import { WebsiteCard, WebsiteRow, type CardActions } from './WebsiteCard';

type Mode = 'library' | 'favorites' | 'recent' | 'collection';

const VIEW_OPTIONS: Array<{ value: LibraryView; label: string; icon: React.ReactNode }> = [
  { value: 'grid-lg', label: 'Large grid', icon: <Grid2x2 className="size-3.5" /> },
  { value: 'grid-sm', label: 'Compact grid', icon: <Grid3x3 className="size-3.5" /> },
  { value: 'list', label: 'List', icon: <List className="size-3.5" /> },
  { value: 'categories', label: 'By collection', icon: <Layers className="size-3.5" /> },
];

const SORT_LABELS: Record<SortMode, string> = {
  manual: 'Manual order',
  alphabetical: 'A → Z',
  recent: 'Recently used',
  created: 'Recently added',
};

export function LibraryPage({ mode = 'library' }: { mode?: Mode }) {
  const navigate = useNavigate();
  const toast = useToast();
  const shell = useOutletContext<AppShellContext>();
  const { collectionId } = useParams<{ collectionId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const entries = useLibraryStore((state) => state.entries);
  const collections = useLibraryStore((state) => state.collections);
  const settings = useLibraryStore((state) => state.settings);
  const recordOpen = useLibraryStore((state) => state.recordOpen);
  const toggleFavorite = useLibraryStore((state) => state.toggleFavorite);
  const deleteEntry = useLibraryStore((state) => state.deleteEntry);
  const duplicateEntry = useLibraryStore((state) => state.duplicateEntry);
  const setView = useLibraryStore((state) => state.setView);
  const setSortMode = useLibraryStore((state) => state.setSortMode);

  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [activeCollection, setActiveCollection] = useState<string | null>(null);
  const [manualAddOpen, setManualAddOpen] = useState(false);
  const [editing, setEditing] = useState<WebsiteEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WebsiteEntry | null>(null);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // The Add dialog can be opened from anywhere via ?add=1 (nav FAB, PWA
  // shortcut, command palette) yet stays a pure function of the URL.
  const addParam = searchParams.get('add') === '1';
  const addOpen = addParam || manualAddOpen;
  const setAddOpen = (open: boolean) => {
    if (open) {
      setManualAddOpen(true);
      return;
    }
    setManualAddOpen(false);
    if (addParam) {
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
    }
  };

  // "/" focuses search, like a browser.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeCollectionObj = collections.find((collection) => collection.id === (mode === 'collection' ? collectionId : activeCollection));

  const scoped = useMemo(() => {
    if (mode === 'favorites') return entries.filter((entry) => entry.favorite);
    if (mode === 'recent') return entries.filter((entry) => Boolean(entry.lastOpenedAt));
    if (mode === 'collection') return entries.filter((entry) => collectionId && entry.collectionIds.includes(collectionId));
    return entries;
  }, [entries, mode, collectionId]);

  const visible = useMemo(() => {
    const filtered = filterEntries(scoped, {
      query,
      favoritesOnly: mode === 'library' ? favoritesOnly : false,
      collectionId: mode === 'library' ? activeCollection : null,
    });
    if (mode === 'recent') {
      return [...filtered].sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0));
    }
    return sortEntries(filtered, settings.sortMode);
  }, [scoped, query, favoritesOnly, mode, activeCollection, settings.sortMode]);

  const favorites = useMemo(() => favoriteEntries(entries).slice(0, 8), [entries]);
  const recents = useMemo(() => recentEntries(entries, 8), [entries]);
  const showShelves =
    mode === 'library' && !query && !favoritesOnly && !activeCollection && sortModeIsManual(settings.sortMode);

  const openApp = (entry: WebsiteEntry) => {
    const target = launchHref(entry);
    const resolved = resolveOpenMode(entry, settings.defaultOpenMode);
    if (resolved === 'external') {
      // The viewer will never mount, so the launch is recorded here.
      void recordOpen(entry.id);
      const win = window.open(target, '_blank', 'noopener,noreferrer');
      if (!win) toast.error('Pop-up blocked', 'Allow pop-ups for SiteDeck to open apps in a new tab.');
      return;
    }
    // Embedded opens are recorded by the viewer, so `openCount` never doubles.
    navigate(`/app/${entry.id}`);
  };

  const actionsFor = (entry: WebsiteEntry): CardActions => ({
    onOpen: () => openApp(entry),
    onEdit: () => setEditing(entry),
    onDelete: () => {
      if (settings.confirmDelete) setDeleteTarget(entry);
      else void removeEntry(entry);
    },
    onToggleFavorite: () => {
      void toggleFavorite(entry.id);
      toast.success(entry.favorite ? 'Removed from favourites' : 'Added to favourites');
    },
    onDuplicate: () => {
      void duplicateEntry(entry.id);
      toast.success('Duplicated', `${entry.name} copy added to your library.`);
    },
    onCopyLink: () => {
      navigator.clipboard
        ?.writeText(launchHref(entry))
        .then(() => toast.success('Address copied'))
        .catch(() => toast.error('Could not copy the address'));
    },
  });

  const removeEntry = async (entry: WebsiteEntry) => {
    setDeleteTarget(null);
    await deleteEntry(entry.id);
    toast.success(`${entry.name} deleted`, 'This cannot be undone.');
  };

  const canReorder = mode === 'library' && sortModeIsManual(settings.sortMode) && !query && !favoritesOnly;

  const title =
    mode === 'favorites'
      ? 'Favourites'
      : mode === 'recent'
        ? 'Recently opened'
        : mode === 'collection'
          ? (activeCollectionObj?.name ?? 'Collection')
          : null;

  const isEmptyLibrary = entries.length === 0;
  const totalShown = visible.length;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-6 sm:px-6 lg:px-10 lg:pt-8">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          {title ? (
            <>
              <p className="text-eyebrow">{mode === 'collection' ? 'Collection' : 'Library'}</p>
              <h1 className="text-display mt-1 flex items-center gap-2 text-[27px] leading-tight text-ink sm:text-[32px]">
                {mode === 'collection' && activeCollectionObj?.emoji ? (
                  <span>{activeCollectionObj.emoji}</span>
                ) : mode === 'favorites' ? (
                  <Star className="size-6 text-amber-400" fill="currentColor" strokeWidth={0} />
                ) : null}
                {title}
              </h1>
              <p className="mt-1 text-[12.5px] text-ink-muted">
                {pluralize(scoped.length, 'app')}
                {mode === 'collection' && (
                  <button
                    type="button"
                    onClick={() => setCollectionsOpen(true)}
                    className="ml-2 font-medium text-accent hover:underline"
                  >
                    Manage collections
                  </button>
                )}
              </p>
            </>
          ) : (
            <>
              <p className="text-eyebrow">{greeting()}</p>
              <h1 className="text-display mt-1 text-[28px] leading-tight text-ink sm:text-[34px]">
                Your library
              </h1>
              <p className="mt-1 text-[12.5px] text-ink-muted">
                {isEmptyLibrary
                  ? 'Every website you add becomes an app here.'
                  : `${pluralize(entries.length, 'app')} · ${pluralize(collections.length, 'collection')}`}
              </p>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <IconButton label="Search apps" className="lg:hidden" onClick={() => searchRef.current?.focus()}>
            <Search className="size-4.5" />
          </IconButton>
          <IconButton
            label="Change layout"
            onClick={() => {
              const index = VIEW_OPTIONS.findIndex((option) => option.value === settings.libraryView);
              const next = VIEW_OPTIONS[(index + 1) % VIEW_OPTIONS.length]!;
              void setView(next.value);
              toast.show({ title: `Layout: ${next.label}` });
            }}
          >
            {VIEW_OPTIONS.find((option) => option.value === settings.libraryView)?.icon}
          </IconButton>
          <Button variant="primary" onClick={() => setAddOpen(true)} className="hidden h-10 sm:inline-flex">
            <Plus className="size-4" />
            Add website
          </Button>
          <IconButton label="Add website" variant="primary" className="sm:hidden" onClick={() => setAddOpen(true)}>
            <Plus className="size-5" />
          </IconButton>
        </div>
      </header>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search apps, domains or notes…"
            aria-label="Search your library"
            leading={<Search className="size-4" />}
            trailing={
              query ? (
                <IconButton label="Clear search input" size="sm" onClick={() => setQuery('')} className="size-8">
                  <X className="size-3.5" />
                </IconButton>
              ) : null
            }
            className="h-11 bg-surface/70 backdrop-blur-xl"
          />
        </div>

        <div className="flex items-center gap-2">
          <Segmented
            ariaLabel="Library layout"
            value={settings.libraryView}
            onChange={(value) => void setView(value)}
            options={VIEW_OPTIONS.map(({ value, label, icon }) => ({ value, label, icon }))}
            className="hidden sm:inline-flex"
          />
          <Menu
            align="end"
            trigger={
              <Button
                variant="glass"
                size="sm"
                className="h-9"
                aria-label={`Sort apps — currently ${SORT_LABELS[settings.sortMode]}`}
              >
                <ArrowUpDown className="size-3.5" />
                <span className="hidden sm:inline">{SORT_LABELS[settings.sortMode]}</span>
              </Button>
            }
            items={[
              { label: 'Sort by', heading: true },
              ...(Object.keys(SORT_LABELS) as SortMode[]).map((key) => ({
                label: SORT_LABELS[key],
                onSelect: () => void setSortMode(key),
                ...(settings.sortMode === key ? { icon: <Check className="size-3.5" /> } : {}),
              })),
              'separator' as const,
              {
                label: favoritesOnly ? 'Show all apps' : 'Favourites only',
                onSelect: () => setFavoritesOnly((value) => !value),
              },
            ]}
          />
        </div>
      </div>

      {mode === 'library' && settings.showCollections && collections.length > 0 && (
        <div className="no-scrollbar -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1">
          <FilterChip active={!activeCollection} onClick={() => setActiveCollection(null)}>
            All
          </FilterChip>
          {collections.map((collection) => (
            <FilterChip
              key={collection.id}
              active={activeCollection === collection.id}
              onClick={() =>
                setActiveCollection((current) => (current === collection.id ? null : collection.id))
              }
            >
              {collection.emoji && <span>{collection.emoji}</span>}
              {collection.name}
            </FilterChip>
          ))}
          <FilterChip active={false} onClick={() => setCollectionsOpen(true)}>
            <Plus className="size-3" /> New
          </FilterChip>
        </div>
      )}

      {isEmptyLibrary ? (
        <EmptyLibrary onAdd={() => setAddOpen(true)} onOpenGuide={shell.openInstallGuide} />
      ) : totalShown === 0 ? (
        <EmptyState
          icon={mode === 'favorites' ? <Star className="size-6" /> : <Search className="size-6" />}
          title={
            query
              ? `No apps match “${query}”`
              : mode === 'favorites'
                ? 'No favourites yet'
                : mode === 'recent'
                  ? 'Nothing opened yet'
                  : 'Nothing here yet'
          }
          description={
            query
              ? 'Try a different name, domain or note.'
              : mode === 'favorites'
                ? 'Star an app from its menu to keep it close at hand.'
                : mode === 'recent'
                  ? 'Apps you open will appear here so you can jump back in.'
                  : 'Add apps to this collection from any app’s edit screen.'
          }
          action={
            query ? (
              <Button variant="glass" onClick={() => setQuery('')}>
                Clear search
              </Button>
            ) : mode === 'favorites' ? (
              <Button variant="glass" onClick={() => navigate('/library')}>
                Browse library
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-8">
          {showShelves && favorites.length > 0 && (
            <Shelf title="Favourites" count={favorites.length} onSeeAll={() => navigate('/favorites')}>
              {favorites.map((entry) => (
                <ShelfTile key={entry.id} entry={entry} onOpen={() => openApp(entry)} shape={settings.iconShape} />
              ))}
            </Shelf>
          )}

          {showShelves && settings.showRecents && recents.length > 0 && (
            <Shelf title="Recently opened" count={recents.length} onSeeAll={() => navigate('/recent')}>
              {recents.map((entry) => (
                <ShelfTile key={entry.id} entry={entry} onOpen={() => openApp(entry)} shape={settings.iconShape} />
              ))}
            </Shelf>
          )}

          {settings.libraryView === 'categories' ? (
            <CategorySections visible={visible} collections={collections} actionsFor={actionsFor} shape={settings.iconShape} />
          ) : (
            <section aria-label="Apps">
              <SectionHeader
                title={
                  mode === 'library'
                    ? 'All apps'
                    : mode === 'favorites'
                      ? 'All favourites'
                      : mode === 'recent'
                        ? 'Everything you opened'
                        : 'Apps in this collection'
                }
                count={totalShown}
                action={
                  canReorder ? (
                    <span className="text-[11px] text-ink-muted">Hold and drag to rearrange</span>
                  ) : undefined
                }
              />
              {settings.libraryView === 'list' ? (
                <ul className="flex flex-col gap-1.5">
                  <AnimatePresence initial={false}>
                    {visible.map((entry) => (
                      <motion.li
                        key={entry.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ duration: 0.18 }}
                      >
                        <WebsiteRow
                          entry={entry}
                          shape={settings.iconShape}
                          compact={settings.listDensity === 'compact'}
                          {...actionsFor(entry)}
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              ) : (
                <Reorder.Group
                  as="ul"
                  axis="y"
                  values={visible.map((entry) => entry.id)}
                  onReorder={(nextOrder) => {
                    if (!canReorder) return;
                    void useLibraryStore.getState().applyOrder(nextOrder as string[]);
                  }}
                  className={
                    settings.libraryView === 'grid-sm'
                      ? 'grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8'
                      : 'grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7'
                  }
                >
                  {visible.map((entry) => (
                    <Reorder.Item
                      as="li"
                      key={entry.id}
                      value={entry.id}
                      dragListener={canReorder}
                      dragMomentum={false}
                      whileDrag={{ scale: 1.04 }}
                      className="relative"
                    >
                      <WebsiteCard
                        entry={entry}
                        view={settings.libraryView === 'grid-sm' ? 'grid-sm' : 'grid-lg'}
                        shape={settings.iconShape}
                        showDomain={settings.showDomains}
                        {...actionsFor(entry)}
                      />
                    </Reorder.Item>
                  ))}
                </Reorder.Group>
              )}
            </section>
          )}
        </div>
      )}

      <WebsiteFormDialog open={addOpen} onOpenChange={setAddOpen} />
      <WebsiteFormDialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
        entry={editing}
      />
      <CollectionsDialog open={collectionsOpen} onOpenChange={setCollectionsOpen} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.name ?? 'app'}?`}
        description="The app is removed from your library on this device. The website itself is not affected."
        confirmLabel="Delete app"
        onConfirm={() => deleteTarget && void removeEntry(deleteTarget)}
      />
    </div>
  );
}

function sortModeIsManual(sortMode: SortMode): boolean {
  return sortMode === 'manual';
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        active
          ? 'inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[12px] font-medium text-canvas transition'
          : 'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-stroke-soft bg-surface-soft px-3 py-1.5 text-[12px] font-medium text-ink-soft transition hover:text-ink'
      }
    >
      {children}
    </button>
  );
}

function Shelf({
  title,
  count,
  onSeeAll,
  children,
}: {
  title: string;
  count: number;
  onSeeAll: () => void;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title}>
      <SectionHeader
        title={title}
        count={count}
        action={
          <button type="button" onClick={onSeeAll} className="text-[12px] font-medium text-accent hover:underline">
            See all
          </button>
        }
      />
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {children}
      </div>
    </section>
  );
}

function ShelfTile({
  entry,
  onOpen,
  shape,
}: {
  entry: WebsiteEntry;
  onOpen: () => void;
  shape: 'squircle' | 'circle' | 'rounded';
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="glass glass-interactive flex w-[92px] shrink-0 flex-col items-center gap-2 rounded-2xl px-2 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
    >
      <WebsiteIcon icon={entry.icon} name={entry.name} size={46} shape={shape} />
      <span className="w-full truncate text-center text-[11.5px] font-medium text-ink">{entry.name}</span>
    </button>
  );
}

function CategorySections({
  visible,
  collections,
  actionsFor,
  shape,
}: {
  visible: WebsiteEntry[];
  collections: Array<{ id: string; name: string; emoji?: string }>;
  actionsFor: (entry: WebsiteEntry) => CardActions;
  shape: 'squircle' | 'circle' | 'rounded';
}) {
  const grouped = collections
    .map((collection) => ({
      ...collection,
      entries: visible.filter((entry) => entry.collectionIds.includes(collection.id)),
    }))
    .filter((group) => group.entries.length > 0);
  const uncategorised = visible.filter((entry) => entry.collectionIds.length === 0);

  return (
    <div className="space-y-8">
      {grouped.map((group) => (
        <section key={group.id} aria-label={group.name}>
          <SectionHeader title={`${group.emoji ?? ''} ${group.name}`.trim()} count={group.entries.length} />
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
            {group.entries.map((entry) => (
              <WebsiteCard key={entry.id} entry={entry} view="grid-lg" shape={shape} showDomain {...actionsFor(entry)} />
            ))}
          </div>
        </section>
      ))}
      {uncategorised.length > 0 && (
        <section aria-label="Uncategorised">
          <SectionHeader title="Uncategorised" count={uncategorised.length} />
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
            {uncategorised.map((entry) => (
              <WebsiteCard key={entry.id} entry={entry} view="grid-lg" shape={shape} showDomain {...actionsFor(entry)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function EmptyLibrary({ onAdd, onOpenGuide }: { onAdd: () => void; onOpenGuide: () => void }) {
  return (
    <div className="glass relative overflow-hidden rounded-[28px] px-6 py-10 text-center sm:px-10 sm:py-14">
      <div className="pointer-events-none absolute -top-24 left-1/2 size-64 -translate-x-1/2 rounded-full bg-accent/25 blur-[70px]" />
      <div className="relative mx-auto flex max-w-md flex-col items-center">
        <div className="mb-5 grid grid-cols-3 gap-1.5">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <div
              key={index}
              className="squircle grid size-11 place-items-center text-[15px]"
              style={{
                background:
                  index % 3 === 0
                    ? 'linear-gradient(145deg,#8b7bff,#4a35d8)'
                    : index % 3 === 1
                      ? 'linear-gradient(145deg,#4aa8ff,#0b5fd0)'
                      : 'linear-gradient(145deg,#3ee0c6,#0a8f96)',
                opacity: 0.18 + index * 0.12,
              }}
            >
              <span className="text-white/90">{['▦', '♪', '▶', '◐', '✦', '◈'][index]}</span>
            </div>
          ))}
        </div>
        <h2 className="text-display text-[22px] text-ink">Your library is empty</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
          Add any website — a music player, a chat app, a dashboard — and SiteDeck gives it a name, an
          icon and its own place.
        </p>
        <div className="mt-5 flex flex-col items-center gap-2.5">
          <Button variant="primary" size="lg" onClick={onAdd}>
            <Plus className="size-4" />
            Add your first website
          </Button>
          <AddAppHint />
        </div>
        <button
          type="button"
          onClick={onOpenGuide}
          className="mt-6 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-muted transition hover:text-accent"
        >
          <FolderOpen className="size-3.5" />
          Install SiteDeck on your Home Screen
        </button>
      </div>
    </div>
  );
}
