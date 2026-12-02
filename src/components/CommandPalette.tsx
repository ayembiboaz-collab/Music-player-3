import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowRight, Download, FolderOpen, Moon, Plus, Search, Settings2, Sun } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLibraryStore } from '@/store/useLibraryStore';
import { searchEntries } from '@/lib/library';
import { cn } from '@/lib/cn';
import { WebsiteIcon } from './WebsiteIcon';
import { useToast } from './ui/Toast';

interface Command {
  id: string;
  label: string;
  hint?: string;
  group: 'Apps' | 'Actions';
  icon: React.ReactNode;
  run: () => void;
}

/**
 * ⌘K / Ctrl-K palette. Desktop power feature that also works with a tap on the
 * search field in the phone header.
 */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const entries = useLibraryStore((state) => state.entries);
  const collections = useLibraryStore((state) => state.collections);
  const settings = useLibraryStore((state) => state.settings);
  const updateSettings = useLibraryStore((state) => state.updateSettings);
  const navigate = useNavigate();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);


  const commands = useMemo<Command[]>(() => {
    const appCommands: Command[] = searchEntries(entries, query)
      .slice(0, 6)
      .map((entry) => ({
        id: `app-${entry.id}`,
        label: entry.name,
        hint: new URL(entry.url).hostname,
        group: 'Apps',
        icon: <WebsiteIcon icon={entry.icon} name={entry.name} size={22} shape="squircle" />,
        run: () => {
          onOpenChange(false);
          navigate(`/app/${entry.id}`);
        },
      }));

    if (query.trim()) return appCommands;

    const actionCommands: Command[] = [
      {
        id: 'add',
        label: 'Add a website',
        hint: 'N',
        group: 'Actions',
        icon: <Plus className="size-4 text-ink-muted" />,
        run: () => {
          onOpenChange(false);
          navigate('/library?add=1');
        },
      },
      {
        id: 'settings',
        label: 'Open settings',
        group: 'Actions',
        icon: <Settings2 className="size-4 text-ink-muted" />,
        run: () => {
          onOpenChange(false);
          navigate('/settings');
        },
      },
      {
        id: 'theme',
        label: 'Toggle light / dark appearance',
        group: 'Actions',
        icon:
          settings.theme === 'dark' ? (
            <Sun className="size-4 text-ink-muted" />
          ) : (
            <Moon className="size-4 text-ink-muted" />
          ),
        run: () => {
          const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
          void updateSettings({ theme: next });
          toast.success(`Switched to ${next} appearance`);
          onOpenChange(false);
        },
      },
      {
        id: 'backup',
        label: 'Export a backup',
        group: 'Actions',
        icon: <Download className="size-4 text-ink-muted" />,
        run: () => {
          onOpenChange(false);
          navigate('/settings/storage');
        },
      },
      ...collections.map<Command>((collection) => ({
        id: `collection-${collection.id}`,
        label: `Collection: ${collection.name}`,
        group: 'Actions',
        icon: <FolderOpen className="size-4 text-ink-muted" />,
        run: () => {
          onOpenChange(false);
          navigate(`/collections/${collection.id}`);
        },
      })),
    ];

    return [...appCommands, ...actionCommands];
  }, [collections, entries, navigate, onOpenChange, query, settings.theme, toast, updateSettings]);

  const runCommand = (command: Command | undefined) => {
    if (!command) return;
    command.run();
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        // Reset before reopening so the palette always starts clean.
        if (next) {
          setQuery('');
          setActiveIndex(0);
        }
        onOpenChange(next);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay fixed inset-0 z-[85] bg-[rgb(9_11_22/0.3)] backdrop-blur-[2px] dark:bg-black/50" />
        <DialogPrimitive.Content
          className="glass-strong fixed top-[12vh] left-1/2 z-[86] w-[min(620px,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-3xl"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Search your apps or run an action
          </DialogPrimitive.Description>

          <div className="flex items-center gap-3 border-b border-stroke-soft px-4">
            <Search className="size-4.5 shrink-0 text-ink-muted" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  setActiveIndex((index) => Math.min(index + 1, commands.length - 1));
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  setActiveIndex((index) => Math.max(index - 1, 0));
                } else if (event.key === 'Enter') {
                  event.preventDefault();
                  runCommand(commands[activeIndex]);
                }
              }}
              placeholder="Search apps or run a command…"
              aria-label="Search apps or run a command"
              className="h-14 w-full bg-transparent text-[15px] text-ink placeholder:text-ink-muted focus:outline-none"
            />
            <kbd className="hidden rounded-md border border-stroke-soft px-1.5 py-0.5 text-[10.5px] text-ink-muted sm:block">
              ESC
            </kbd>
          </div>

          <div className="max-h-[52vh] overflow-y-auto p-1.5">
            {commands.length === 0 ? (
              <p className="px-3 py-6 text-center text-[13px] text-ink-muted">
                Nothing matches “{query}”.
              </p>
            ) : (
              commands.map((command, index) => (
                <button
                  key={command.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => runCommand(command)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-[13.5px] transition-colors',
                    index === activeIndex ? 'bg-accent-soft text-ink' : 'text-ink-soft',
                  )}
                >
                  <span className="grid size-6 shrink-0 place-items-center">{command.icon}</span>
                  <span className="flex-1 truncate">{command.label}</span>
                  {command.hint && (
                    <span className="hidden max-w-[40%] truncate text-[11px] text-ink-muted sm:block">
                      {command.hint}
                    </span>
                  )}
                  <ArrowRight
                    className={cn(
                      'size-3.5 shrink-0 text-ink-muted transition-opacity',
                      index === activeIndex ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                </button>
              ))
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
