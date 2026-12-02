import { AlertTriangle, Download, FileUp, HardDrive, ShieldCheck, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { StorageEstimate } from '@/types';
import { Button } from '@/components/ui/Button';
import { Modal, ConfirmDialog } from '@/components/ui/Dialog';
import { Switch } from '@/components/ui/Switch';
import { SettingsGroup, Note } from './SettingsCard';
import { useToast } from '@/components/ui/Toast';
import { useLibraryStore } from '@/store/useLibraryStore';
import { buildBundle, backupFilename, estimateStorage } from '@/storage/repository';
import { requestPersistence } from '@/storage/db';
import { downloadBundle, parseBundle, serializeBundle, type ImportReport } from '@/storage/backup';
import { formatBytes, formatRelativeTime, pluralize } from '@/lib/format';

export function StorageSection() {
  const toast = useToast();
  const entries = useLibraryStore((state) => state.entries);
  const collections = useLibraryStore((state) => state.collections);
  const settings = useLibraryStore((state) => state.settings);
  const updateSettings = useLibraryStore((state) => state.updateSettings);
  const importLibrary = useLibraryStore((state) => state.importLibrary);
  const clearLibrary = useLibraryStore((state) => state.clearLibrary);
  const resetAll = useLibraryStore((state) => state.resetAll);
  const restoreSampleLibrary = useLibraryStore((state) => state.restoreSampleLibrary);

  const fileInput = useRef<HTMLInputElement>(null);
  const [includeSettings, setIncludeSettings] = useState(true);
  const [pending, setPending] = useState<ImportReport | null>(null);
  const [estimate, setEstimate] = useState<StorageEstimate | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [confirm, setConfirm] = useState<'clear' | 'reset' | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void estimateStorage(entries).then((value) => {
      if (!cancelled) setEstimate(value);
    });
    void navigator.storage
      ?.persisted?.()
      .then((value) => !cancelled && setPersisted(value))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [entries]);

  const exportLibrary = () => {
    const bundle = buildBundle(
      entries,
      collections,
      includeSettings ? settings : undefined,
    );
    downloadBundle(backupFilename(), serializeBundle(bundle));
    void updateSettings({ lastBackupAt: Date.now() });
    toast.success(
      'Backup downloaded',
      `${pluralize(entries.length, 'app')} and ${pluralize(collections.length, 'collection')} exported.`,
    );
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setWorking(true);
    try {
      const text = await file.text();
      const report = parseBundle(text);
      if (!report.ok) {
        toast.error('Import failed', report.error);
        return;
      }
      setPending(report);
    } catch {
      toast.error('Could not read that file');
    } finally {
      setWorking(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const applyImport = async (mode: 'merge' | 'replace') => {
    if (!pending) return;
    setWorking(true);
    try {
      const result = await importLibrary(pending, mode);
      setPending(null);
      const skipped = pending.skippedEntries + result.skipped;
      toast.success(
        mode === 'replace' ? 'Library replaced' : `Imported ${pluralize(result.added, 'app')}`,
        skipped > 0 ? `${skipped} duplicate or invalid ${skipped === 1 ? 'entry was' : 'entries were'} skipped.` : undefined,
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="space-y-4">
      <SettingsGroup
        title="Storage"
        description="Everything lives in this browser’s IndexedDB on this device."
      >
        <div className="grid gap-2 py-3 sm:grid-cols-3">
          <Stat label="Used by SiteDeck" value={formatBytes(estimate?.usage ?? 0)} icon={<HardDrive className="size-3.5" />} />
          <Stat label="Embedded icons" value={formatBytes(estimate?.iconBytes ?? 0)} />
          <Stat
            label="Browser quota"
            value={estimate?.quota ? formatBytes(estimate.quota) : 'Unknown'}
            hint={estimate?.quota ? `${Math.min(99, Math.round(((estimate.usage ?? 0) / estimate.quota) * 100))}% used` : undefined}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-ink">Protected storage</p>
            <p className="text-[11.5px] leading-relaxed text-ink-muted">
              {persisted
                ? 'The browser has promised not to evict SiteDeck’s data under storage pressure.'
                : 'Ask the browser to keep your library even when the device is low on space.'}
            </p>
          </div>
          <Button
            variant="glass"
            size="sm"
            disabled={persisted === true}
            onClick={async () => {
              const granted = await requestPersistence();
              setPersisted(granted);
              toast.show({
                title: granted ? 'Storage protected' : 'Not granted',
                description: granted
                  ? 'Your library is marked as persistent.'
                  : 'The browser declined. Keeping a regular backup is the safest option.',
              });
            }}
          >
            <ShieldCheck className="size-3.5" />
            {persisted ? 'Protected' : 'Protect'}
          </Button>
        </div>
        <p className="pb-2 text-[11px] text-ink-muted">
          {settings.lastBackupAt
            ? `Last backup: ${formatRelativeTime(settings.lastBackupAt)}`
            : 'You have not exported a backup yet.'}
        </p>
      </SettingsGroup>

      <SettingsGroup
        title="Backup & restore"
        description="A single JSON file with every app, collection and icon. It contains no passwords or cookies."
      >
        <div className="py-3">
          <Switch
            checked={includeSettings}
            onCheckedChange={setIncludeSettings}
            label="Include preferences"
            description="Exports theme, layout and privacy settings along with your apps."
          />
        </div>
        <div className="flex flex-wrap gap-2 py-3">
          <Button variant="primary" onClick={exportLibrary} disabled={entries.length === 0}>
            <Download className="size-4" />
            Export backup
          </Button>
          <Button variant="glass" onClick={() => fileInput.current?.click()} loading={working}>
            <FileUp className="size-4" />
            Import backup
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
        </div>
      </SettingsGroup>

      <SettingsGroup
        title="Performance check"
        description="Generate a large sample library to verify scrolling and search stay fast. Sample apps are ordinary entries — remove them with “Clear library”."
      >
        <div className="flex flex-wrap gap-2 py-3">
          <Button
            variant="glass"
            size="sm"
            onClick={async () => {
              await restoreSampleLibrary(120);
              toast.success('120 sample apps added');
            }}
          >
            <Sparkles className="size-3.5" />
            Add 120 sample apps
          </Button>
          <span className="self-center text-[11.5px] text-ink-muted">
            Current total: {pluralize(entries.length, 'app')}
          </span>
        </div>
      </SettingsGroup>

      <SettingsGroup title="Danger zone">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-ink">Clear library</p>
            <p className="text-[11.5px] text-ink-muted">Deletes every app and collection. Settings stay.</p>
          </div>
          <Button variant="glass" size="sm" className="text-danger" onClick={() => setConfirm('clear')}>
            Clear
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-ink">Reset SiteDeck</p>
            <p className="text-[11.5px] text-ink-muted">
              Deletes everything including preferences and returns to onboarding.
            </p>
          </div>
          <Button variant="glass" size="sm" className="text-danger" onClick={() => setConfirm('reset')}>
            Reset
          </Button>
        </div>
      </SettingsGroup>

      <Note tone="warn">
        <span className="inline-flex items-start gap-1.5">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          Clearing site data in your browser settings, or using private browsing, will also remove your
          library. Export a backup first.
        </span>
      </Note>

      <Modal
        open={Boolean(pending)}
        onOpenChange={(open) => !open && setPending(null)}
        title="Import this backup?"
        description={
          pending
            ? `Found ${pluralize(pending.entries.length, 'app')} and ${pluralize(
                pending.collections.length,
                'collection',
              )}.`
            : undefined
        }
        size="sm"
        footer={
          <div className="flex flex-col gap-2">
            <Button variant="primary" fullWidth loading={working} onClick={() => void applyImport('merge')}>
              Merge with my library
            </Button>
            <Button variant="glass" fullWidth loading={working} onClick={() => void applyImport('replace')}>
              Replace everything
            </Button>
            <Button variant="ghost" fullWidth onClick={() => setPending(null)}>
              Cancel
            </Button>
          </div>
        }
      >
        <div className="space-y-2 pb-2 text-[12.5px] leading-relaxed text-ink-muted">
          <p>
            <span className="font-medium text-ink">Merge</span> keeps your current apps and adds the new
            ones, skipping exact duplicates.
          </p>
          <p>
            <span className="font-medium text-ink">Replace</span> deletes the current library first.
          </p>
          {pending && pending.skippedEntries > 0 && (
            <p className="text-warn">
              {pluralize(pending.skippedEntries, 'entry', 'entries')} in this file could not be
              validated and will be skipped.
            </p>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm === 'reset' ? 'Reset SiteDeck completely?' : 'Clear your library?'}
        description={
          confirm === 'reset'
            ? 'All apps, collections, icons and preferences will be deleted from this device. This cannot be undone.'
            : 'Every app and collection will be deleted from this device. Your preferences are kept.'
        }
        confirmLabel={confirm === 'reset' ? 'Reset everything' : 'Clear library'}
        onConfirm={() => {
          if (confirm === 'reset') {
            void resetAll();
            toast.success('SiteDeck reset');
          } else {
            void clearLibrary();
            toast.success('Library cleared');
          }
          setConfirm(null);
        }}
      />
    </div>
  );
}

function Stat({ label, value, hint, icon }: { label: string; value: string; hint?: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-surface-soft px-3 py-2.5">
      <p className="flex items-center gap-1 text-[11px] text-ink-muted">
        {icon}
        {label}
      </p>
      <p className="mt-0.5 text-[15px] font-semibold text-ink">{value}</p>
      {hint && <p className="text-[10.5px] text-ink-muted">{hint}</p>}
    </div>
  );
}
