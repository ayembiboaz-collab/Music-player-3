import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Switch, SettingRow } from '@/components/ui/Switch';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { SettingsGroup, Note, CapabilityRow } from './SettingsCard';
import { useLibraryStore } from '@/store/useLibraryStore';
import { useToast } from '@/components/ui/Toast';
import { pluralize } from '@/lib/format';

export function PrivacySection() {
  const settings = useLibraryStore((state) => state.settings);
  const entries = useLibraryStore((state) => state.entries);
  const updateSettings = useLibraryStore((state) => state.updateSettings);
  const clearHistory = useLibraryStore((state) => state.clearHistory);
  const toast = useToast();
  const [confirmClear, setConfirmClear] = useState(false);

  const withHistory = entries.filter((entry) => entry.lastOpenedAt).length;

  return (
    <div className="space-y-4">
      <SettingsGroup title="Where your data lives">
        <div className="space-y-3 py-3">
          <p className="text-[12.5px] leading-relaxed text-ink-soft">
            Your library, collections, icons and preferences are stored in this browser’s IndexedDB
            database on this device. There is no SiteDeck account, no server and no sync. Nothing
            about your library is transmitted anywhere.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-surface-soft px-3 py-2">
              <p className="text-[11px] text-ink-muted">Saved apps</p>
              <p className="text-[15px] font-semibold text-ink">{entries.length}</p>
            </div>
            <div className="rounded-xl bg-surface-soft px-3 py-2">
              <p className="text-[11px] text-ink-muted">Launch history</p>
              <p className="text-[15px] font-semibold text-ink">{withHistory}</p>
            </div>
          </div>
        </div>
      </SettingsGroup>

      <SettingsGroup title="History">
        <SettingRow
          title="Keep launch history"
          description="When off, SiteDeck still counts launches but never records when you used an app, so “Recently opened” stays empty."
        >
          <Switch
            checked={settings.keepHistory}
            onCheckedChange={(checked) => void updateSettings({ keepHistory: checked })}
            label="Keep launch history"
            hideLabel
          />
        </SettingRow>
        <SettingRow title="Clear history" description={`Removes timestamps from ${pluralize(withHistory, 'app')}.`}>
          <Button variant="glass" size="sm" disabled={withHistory === 0} onClick={() => setConfirmClear(true)}>
            <Trash2 className="size-3.5" />
            Clear
          </Button>
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup
        title="Icons"
        description="Icons are fetched directly from the website whenever possible, so nothing about your library is shared with a third party."
      >
        <SettingRow title="Icon source" stacked>
          <Select
            label="Icon source"
            value={settings.faviconSource}
            onValueChange={(value) =>
              void updateSettings({ faviconSource: value as typeof settings.faviconSource })
            }
            options={[
              { value: 'direct', label: 'Direct from the website (recommended)' },
              {
                value: 'icon-service',
                label: 'Icon service fallback',
                description: 'Sends only the domain to DuckDuckGo / Google',
              },
              { value: 'none', label: 'Never look up icons' },
            ]}
          />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title="What SiteDeck never does">
        <CapabilityRow label="Analytics or telemetry" supported={false} note="No SDKs, no beacons." />
        <CapabilityRow label="Advertising" supported={false} />
        <CapabilityRow label="Server-side library storage" supported={false} />
        <CapabilityRow label="Collecting site passwords" supported={false} note="Sign in on the site itself." />
        <CapabilityRow label="Blocking ads in framed sites" supported={false} note="Not possible in a PWA." />
      </SettingsGroup>

      <Note>
        The websites you open may still use their own cookies and trackers — SiteDeck hosts them in a
        sandboxed frame but cannot rewrite what the site itself does. Open a site in a private browser
        window if you want full isolation.
      </Note>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear launch history?"
        description="Recent timestamps and launch counts are removed. Your saved apps and collections are untouched."
        confirmLabel="Clear history"
        onConfirm={() => {
          void clearHistory();
          setConfirmClear(false);
          toast.success('Launch history cleared');
        }}
      />
    </div>
  );
}
