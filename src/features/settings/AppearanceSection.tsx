import type { AccentName, IconShape, LibraryView, ThemeMode } from '@/types';
import { Monitor, Moon, Sun } from 'lucide-react';
import { SettingRow, Switch } from '@/components/ui/Switch';
import { Segmented } from '@/components/ui/Misc';
import { SettingsGroup, Note } from './SettingsCard';
import { ACCENTS } from '@/lib/colors';
import { useLibraryStore } from '@/store/useLibraryStore';
import { cn } from '@/lib/cn';

export function AppearanceSection() {
  const settings = useLibraryStore((state) => state.settings);
  const updateSettings = useLibraryStore((state) => state.updateSettings);

  return (
    <div className="space-y-4">
      <SettingsGroup title="Theme" description="Choose how SiteDeck looks, or follow your device.">
        <SettingRow title="Appearance" stacked>
          <Segmented<ThemeMode>
            ariaLabel="Theme"
            value={settings.theme}
            onChange={(value) => void updateSettings({ theme: value })}
            options={[
              { value: 'light', label: 'Light', icon: <Sun className="size-3.5" /> },
              { value: 'dark', label: 'Dark', icon: <Moon className="size-3.5" /> },
              { value: 'system', label: 'System', icon: <Monitor className="size-3.5" /> },
            ]}
            className="w-full justify-between"
          />
        </SettingRow>

        <SettingRow title="Accent" description="Used for highlights, buttons and focus rings." stacked>
          <div className="flex flex-wrap gap-2 pt-1">
            {ACCENTS.map((accent) => (
              <button
                key={accent.id}
                type="button"
                onClick={() => void updateSettings({ accent: accent.id as AccentName })}
                aria-pressed={settings.accent === accent.id}
                aria-label={accent.label}
                className={cn(
                  'group flex items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 transition',
                  settings.accent === accent.id
                    ? 'border-transparent bg-accent-soft'
                    : 'border-stroke-soft hover:border-stroke-strong',
                )}
              >
                <span
                  className="size-5 rounded-full ring-1 ring-black/10"
                  style={{ background: accent.swatch }}
                />
                <span className="text-[12px] font-medium text-ink">{accent.label}</span>
              </button>
            ))}
          </div>
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title="Icons & layout">
        <SettingRow title="Icon shape" stacked>
          <Segmented<IconShape>
            ariaLabel="Icon shape"
            value={settings.iconShape}
            onChange={(value) => void updateSettings({ iconShape: value })}
            options={[
              { value: 'squircle', label: 'Squircle' },
              { value: 'rounded', label: 'Rounded' },
              { value: 'circle', label: 'Circle' },
            ]}
            className="w-full justify-between"
          />
        </SettingRow>

        <SettingRow title="Default library layout" stacked>
          <Segmented<LibraryView>
            ariaLabel="Library layout"
            value={settings.libraryView}
            onChange={(value) => void updateSettings({ libraryView: value })}
            options={[
              { value: 'grid-lg', label: 'Large' },
              { value: 'grid-sm', label: 'Compact' },
              { value: 'list', label: 'List' },
              { value: 'categories', label: 'Sets' },
            ]}
            className="w-full justify-between"
          />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title="Motion">
        <SettingRow
          title="Reduce motion"
          description="Removes transitions and animated highlights. Your device’s own reduced-motion setting is always respected."
        >
          <Switch
            checked={settings.reduceMotion}
            onCheckedChange={(checked) => void updateSettings({ reduceMotion: checked })}
            label="Reduce motion"
            hideLabel
          />
        </SettingRow>
      </SettingsGroup>

      <Note>
        Both themes use the same design tokens, so contrast stays AAA for body text. Glass surfaces
        are always backed by a solid layer where text sits directly on them.
      </Note>
    </div>
  );
}
