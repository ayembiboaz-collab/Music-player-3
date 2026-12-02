import type { LibraryView, SortMode } from '@/types';
import { useNavigate } from 'react-router-dom';
import { SettingRow, Switch } from '@/components/ui/Switch';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { SettingsGroup, Note } from './SettingsCard';
import { useLibraryStore } from '@/store/useLibraryStore';
import { CollectionsManager } from '@/features/collections/CollectionsDialog';
import { favoriteEntries } from '@/lib/library';
import { pluralize } from '@/lib/format';

export function LibrarySection() {
  const navigate = useNavigate();
  const settings = useLibraryStore((state) => state.settings);
  const entries = useLibraryStore((state) => state.entries);
  const updateSettings = useLibraryStore((state) => state.updateSettings);

  return (
    <div className="space-y-4">
      <SettingsGroup title="Defaults" description="Applied whenever you open the library.">
        <SettingRow title="Default layout" stacked>
          <Select<LibraryView>
            label="Default layout"
            value={settings.libraryView}
            onValueChange={(value) => void updateSettings({ libraryView: value })}
            options={[
              { value: 'grid-lg', label: 'Large icon grid' },
              { value: 'grid-sm', label: 'Compact icon grid' },
              { value: 'list', label: 'List' },
              { value: 'categories', label: 'Grouped by collection' },
            ]}
          />
        </SettingRow>
        <SettingRow title="Default sorting" stacked>
          <Select<SortMode>
            label="Default sorting"
            value={settings.sortMode}
            onValueChange={(value) => void updateSettings({ sortMode: value })}
            options={[
              { value: 'manual', label: 'Manual order (drag to arrange)' },
              { value: 'alphabetical', label: 'Alphabetical' },
              { value: 'recent', label: 'Recently used' },
              { value: 'created', label: 'Recently added' },
            ]}
          />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title="Shelves">
        <SettingRow title="Show recently opened" description="A shortcut row of the apps you used last.">
          <Switch
            checked={settings.showRecents}
            onCheckedChange={(checked) => void updateSettings({ showRecents: checked })}
            label="Show recently opened"
            hideLabel
          />
        </SettingRow>
        <SettingRow title="Show collections" description="Displays the collection filter row in your library.">
          <Switch
            checked={settings.showCollections}
            onCheckedChange={(checked) => void updateSettings({ showCollections: checked })}
            label="Show collections"
            hideLabel
          />
        </SettingRow>
        <SettingRow
          title="Favourites"
          description={`${pluralize(favoriteEntries(entries).length, 'app')} starred.`}
        >
          <Button variant="glass" size="sm" onClick={() => navigate('/favorites')}>
            View favourites
          </Button>
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title="Collections" description="Group apps into sets such as Work, Music or Reading.">
        <div className="pt-3">
          <CollectionsManager />
        </div>
      </SettingsGroup>

      <Note>
        Dragging to rearrange is only available with manual sorting. Any other sort is applied live
        to the whole library without changing the stored order.
      </Note>
    </div>
  );
}
