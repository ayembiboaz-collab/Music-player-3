import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Modal, ConfirmDialog } from '@/components/ui/Dialog';
import { Button, IconButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useLibraryStore } from '@/store/useLibraryStore';
import { countByCollection } from '@/lib/library';
import { pluralize } from '@/lib/format';
import { cn } from '@/lib/cn';

const COLLECTION_EMOJIS = ['📁', '🎵', '🎬', '💬', '💼', '📚', '🛠️', '🤖', '🎮', '🌤️', '🛒', '✨'];

/**
 * Collection manager, used both in a dialog from the library and inline in
 * Settings → Library. Creating, renaming, recolouring and deleting are all real
 * mutations persisted to IndexedDB.
 */
export function CollectionsManager({ onDone }: { onDone?: () => void }) {
  const collections = useLibraryStore((state) => state.collections);
  const entries = useLibraryStore((state) => state.entries);
  const addCollection = useLibraryStore((state) => state.addCollection);
  const updateCollection = useLibraryStore((state) => state.updateCollection);
  const deleteCollection = useLibraryStore((state) => state.deleteCollection);
  const toast = useToast();

  const counts = countByCollection(entries);
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const create = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setAdding(true);
    try {
      const created = await addCollection({ name: trimmed });
      setName('');
      toast.success(`“${created.name}” created`);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void create();
            }
          }}
          placeholder="New collection name"
          aria-label="New collection name"
          maxLength={60}
          className="h-11"
        />
        <Button variant="primary" onClick={() => void create()} loading={adding} disabled={!name.trim()}>
          <Plus className="size-4" />
          Add
        </Button>
      </div>

      {collections.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stroke-strong/60 px-4 py-6 text-center text-[12.5px] leading-relaxed text-ink-muted">
          No collections yet. Collections are a way to group apps — for example “Work”, “Music” or
          “Reading”. An app can live in several collections at once.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {collections.map((collection) => (
            <li
              key={collection.id}
              className="group flex items-center gap-2 rounded-2xl border border-stroke-soft bg-surface-soft px-2 py-1.5"
            >
              <EmojiPicker
                value={collection.emoji ?? '📁'}
                onChange={(emoji) => void updateCollection(collection.id, { emoji })}
              />
              <Input
                defaultValue={collection.name}
                aria-label={`Rename ${collection.name}`}
                maxLength={60}
                className="h-8 flex-1 border-transparent bg-transparent px-1.5 text-[13.5px] focus:bg-surface"
                onBlur={(event) => {
                  const value = event.target.value.trim();
                  if (value && value !== collection.name) {
                    void updateCollection(collection.id, { name: value });
                  } else {
                    event.target.value = collection.name;
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                }}
              />
              <span className="shrink-0 text-[11px] text-ink-muted">
                {pluralize(counts[collection.id] ?? 0, 'app')}
              </span>
              <IconButton
                label={`Delete ${collection.name}`}
                size="sm"
                className="text-ink-muted hover:text-danger"
                onClick={() => setDeleteTarget({ id: collection.id, name: collection.name })}
              >
                <Trash2 className="size-3.5" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-[11.5px] leading-relaxed text-ink-muted">
          Deleting a collection never deletes the apps inside it.
        </p>
        {onDone && (
          <Button variant="glass" size="sm" onClick={onDone}>
            Done
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete “${deleteTarget?.name}”?`}
        description="The collection is removed and its apps stay in your library."
        confirmLabel="Delete collection"
        onConfirm={() => {
          if (deleteTarget) {
            void deleteCollection(deleteTarget.id);
            toast.success(`“${deleteTarget.name}” deleted`);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

function EmojiPicker({ value, onChange }: { value: string; onChange: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label="Change collection icon"
        aria-expanded={open}
        className="grid size-8 place-items-center rounded-lg text-[15px] transition hover:bg-surface"
      >
        {value}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="absolute top-9 left-0 z-40 grid w-[196px] grid-cols-6 gap-1 rounded-2xl border border-stroke bg-surface-solid/95 p-2 shadow-float backdrop-blur-xl">
            {COLLECTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className={cn('grid size-7 place-items-center rounded-md text-[15px] hover:bg-accent-soft')}
                onClick={() => {
                  onChange(emoji);
                  setOpen(false);
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function CollectionsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Collections"
      description="Group your apps into sets you can open quickly."
      size="md"
    >
      <CollectionsManager onDone={() => onOpenChange(false)} />
    </Modal>
  );
}
