import { BookOpen, Code2, HeartHandshake, ShieldCheck } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import type { AppShellContext } from '@/components/AppShell';
import { Button } from '@/components/ui/Button';
import { Wordmark } from '@/components/Logo';
import { SettingsGroup, Note } from './SettingsCard';
import { detectIOS, detectStandalone } from '@/lib/platform';

const REPO_URL = 'https://github.com/ayembiboaz-collab/Music-player';

const STACK = [
  'React 19 + TypeScript (strict)',
  'Vite build + Workbox service worker',
  'Tailwind CSS v4 design tokens',
  'Radix UI primitives, Motion animations',
  'IndexedDB via idb, Zod validation',
  'Vitest + React Testing Library',
];

const LICENSES = [
  { name: 'React', license: 'MIT' },
  { name: 'Radix UI', license: 'MIT' },
  { name: 'Motion', license: 'MIT' },
  { name: 'Tailwind CSS', license: 'MIT' },
  { name: 'idb', license: 'ISC' },
  { name: 'Zod', license: 'MIT' },
  { name: 'Lucide icons', license: 'ISC' },
  { name: 'React Hook Form', license: 'MIT' },
  { name: 'Zustand', license: 'MIT' },
  { name: 'Workbox', license: 'MIT' },
];

export function AboutSection() {
  const shell = useOutletContext<AppShellContext>();

  return (
    <div className="space-y-4">
      <SettingsGroup title="About SiteDeck">
        <div className="flex flex-col gap-3 py-4">
          <Wordmark size={38} />
          <p className="text-[12.5px] leading-relaxed text-ink-soft">
            A local-first library, launcher and viewer for the websites you use every day. Add any
            address, give it a name and an icon, and open it like an app.
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-muted">
            <span>Version {__APP_VERSION__}</span>
            <span>·</span>
            <span>{detectIOS() ? 'iOS' : 'Desktop'} build</span>
            <span>·</span>
            <span>{detectStandalone() ? 'Installed' : 'Browser tab'}</span>
          </div>
        </div>
      </SettingsGroup>

      <SettingsGroup title="Built with">
        <ul className="grid gap-1.5 py-3 sm:grid-cols-2">
          {STACK.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[12px] text-ink-soft">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" />
              {item}
            </li>
          ))}
        </ul>
      </SettingsGroup>

      <SettingsGroup title="Open-source licences" description="SiteDeck is an original work built on these projects.">
        <ul className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-2">
          {LICENSES.map((item) => (
            <li key={item.name} className="flex justify-between gap-2 text-[12px] text-ink-soft">
              <span>{item.name}</span>
              <span className="text-ink-muted">{item.license}</span>
            </li>
          ))}
        </ul>
      </SettingsGroup>

      <SettingsGroup title="Privacy">
        <div className="flex items-start gap-3 py-3">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-ok/12 text-ok">
            <ShieldCheck className="size-4" />
          </span>
          <p className="text-[12px] leading-relaxed text-ink-muted">
            No accounts, no analytics, no tracking and no server. Your library is not uploaded
            anywhere. Sign in to third-party websites through those websites — SiteDeck never sees or
            stores your passwords.
          </p>
        </div>
      </SettingsGroup>

      <div className="flex flex-wrap gap-2">
        <Button variant="glass" onClick={shell.openInstallGuide}>
          <HeartHandshake className="size-4" />
          Home Screen install guide
        </Button>
        <Button variant="glass" asChild>
          <a href={`${REPO_URL}#readme`} target="_blank" rel="noreferrer noopener">
            <BookOpen className="size-4" />
            Documentation
          </a>
        </Button>
        <Button variant="glass" asChild>
          <a href={REPO_URL} target="_blank" rel="noreferrer noopener">
            <Code2 className="size-4" />
            Source
          </a>
        </Button>
      </div>

      <Note>
        SiteDeck is a web app. Some capabilities (ad blocking, background audio, lock-screen controls,
        separate cookie stores per app) require a native iOS app and are documented as roadmap items
        rather than faked here.
      </Note>
    </div>
  );
}
