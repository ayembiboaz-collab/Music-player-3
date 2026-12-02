import type { OpenMode } from '@/types';
import { SettingRow } from '@/components/ui/Switch';
import { Switch } from '@/components/ui/Switch';
import { Select } from '@/components/ui/Select';
import { SettingsGroup, Note } from './SettingsCard';
import { useLibraryStore } from '@/store/useLibraryStore';

export function GeneralSection() {
  const settings = useLibraryStore((state) => state.settings);
  const updateSettings = useLibraryStore((state) => state.updateSettings);

  return (
    <div className="space-y-4">
      <SettingsGroup
        title="Opening websites"
        description="The default used whenever an app is set to “Automatic”."
      >
        <SettingRow
          title="When I open an app"
          description="Automatic embeds the site when it allows it and opens a tab when it doesn’t."
          stacked
        >
          <Select<OpenMode>
            label="Default opening behaviour"
            value={settings.defaultOpenMode}
            onValueChange={(value) => void updateSettings({ defaultOpenMode: value })}
            options={[
              { value: 'ask', label: 'Automatic (recommended)' },
              { value: 'embedded', label: 'Try embedded first' },
              { value: 'external', label: 'Always in a browser tab' },
            ]}
          />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title="Library behaviour">
        <SettingRow title="Show domains" description="Print the website address under each app name.">
          <Switch
            checked={settings.showDomains}
            onCheckedChange={(checked) => void updateSettings({ showDomains: checked })}
            label="Show domains"
            hideLabel
          />
        </SettingRow>
        <SettingRow
          title="Confirm before deleting"
          description="Ask first when removing an app from the library."
        >
          <Switch
            checked={settings.confirmDelete}
            onCheckedChange={(checked) => void updateSettings({ confirmDelete: checked })}
            label="Confirm before deleting"
            hideLabel
          />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title="Language">
        <SettingRow
          title="English"
          description="The interface currently ships in English. Dates and numbers follow your device locale."
        >
          <span className="rounded-full bg-surface-soft px-2.5 py-1 text-[11px] text-ink-muted">
            Default
          </span>
        </SettingRow>
      </SettingsGroup>

      <Note>
        SiteDeck has no account and no server. Everything you configure here is stored on this device
        only, and works offline apart from the websites themselves.
      </Note>
    </div>
  );
}
