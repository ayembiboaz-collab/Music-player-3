import type { OpenMode } from '@/types';
import { SettingRow } from '@/components/ui/Switch';
import { Select } from '@/components/ui/Select';
import { SettingsGroup, Note, CapabilityRow } from './SettingsCard';
import { useLibraryStore } from '@/store/useLibraryStore';
import {
  canUseServiceWorker,
  detectStandalone,
  supportsFullscreen,
  supportsMediaSession,
  supportsShare,
  supportsWakeLock,
} from '@/lib/platform';

export function BrowserSection() {
  const settings = useLibraryStore((state) => state.settings);
  const entries = useLibraryStore((state) => state.entries);
  const updateSettings = useLibraryStore((state) => state.updateSettings);

  const embeddedReady = entries.filter((entry) => entry.preferences.lastEmbedOutcome === 'framed').length;
  const blocked = entries.filter((entry) => entry.preferences.lastEmbedOutcome === 'blocked').length;

  return (
    <div className="space-y-4">
      <SettingsGroup
        title="How apps open"
        description="Each app can override this from its own edit screen."
      >
        <SettingRow title="Default behaviour" stacked>
          <Select<OpenMode>
            label="Default opening behaviour"
            value={settings.defaultOpenMode}
            onValueChange={(value) => void updateSettings({ defaultOpenMode: value })}
            options={[
              { value: 'ask', label: 'Automatic — embed when allowed' },
              { value: 'embedded', label: 'Prefer embedded' },
              { value: 'external', label: 'Prefer a browser tab' },
            ]}
          />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title="What the embedded viewer can and cannot do">
        <div className="space-y-3 py-3 text-[12px] leading-relaxed text-ink-soft">
          <p>
            SiteDeck shows a website inside a sandboxed frame. That is the same mechanism any web app
            has — there is no way around a site’s own <code className="text-ink">frame-ancestors</code>{' '}
            or <code className="text-ink">X-Frame-Options</code> policy, and SiteDeck will not try to
            bypass it.
          </p>
          <ul className="list-disc space-y-1.5 pl-4 text-ink-muted">
            <li>Pages that allow framing load and behave normally, including sign-in.</li>
            <li>
              Pages that refuse framing show an explanation with a one-tap “open in a tab” action, and
              SiteDeck remembers the result for next time.
            </li>
            <li>
              Browser chrome inside the frame (tabs, back/forward) cannot be controlled by SiteDeck, so
              the viewer provides back-to-library, reload and open-externally instead of fake controls.
            </li>
            <li>
              Downloads, pop-ups and fullscreen are allowed through the frame where the browser permits
              them.
            </li>
          </ul>
        </div>
        <div className="flex flex-wrap gap-2 py-3">
          <span className="rounded-full bg-ok/12 px-2.5 py-1 text-[11px] font-medium text-ok">
            {embeddedReady} {embeddedReady === 1 ? 'app loads' : 'apps load'} embedded
          </span>
          <span className="rounded-full bg-surface-soft px-2.5 py-1 text-[11px] font-medium text-ink-muted">
            {blocked} {blocked === 1 ? 'app opens' : 'apps open'} externally
          </span>
        </div>
      </SettingsGroup>

      <SettingsGroup title="This browser’s capabilities">
        <CapabilityRow label="Service worker / offline shell" supported={canUseServiceWorker()} />
        <CapabilityRow label="Installed as an app" supported={detectStandalone()} />
        <CapabilityRow label="Fullscreen API" supported={supportsFullscreen()} />
        <CapabilityRow label="Screen Wake Lock" supported={supportsWakeLock()} note="Used by “keep screen awake”." />
        <CapabilityRow label="Media Session" supported={supportsMediaSession()} note="Exposed by the browser, not by SiteDeck." />
        <CapabilityRow label="Web Share" supported={supportsShare()} />
      </SettingsGroup>

      <Note tone="warn">
        SiteDeck cannot block ads, filter network requests or control another website’s audio from the
        outside. Those need a native app — see <code>docs/FEATURE-COMPATIBILITY.md</code> in the
        repository for the exact breakdown.
      </Note>
    </div>
  );
}
