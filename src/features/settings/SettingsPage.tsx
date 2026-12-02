import {
  ArrowLeft,
  Database,
  Globe,
  Info,
  LayoutGrid,
  Palette,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Wordmark } from '@/components/Logo';
import { IconButton } from '@/components/ui/Button';
import { GeneralSection } from './GeneralSection';
import { AppearanceSection } from './AppearanceSection';
import { LibrarySection } from './LibrarySection';
import { BrowserSection } from './BrowserSection';
import { PrivacySection } from './PrivacySection';
import { StorageSection } from './StorageSection';
import { AboutSection } from './AboutSection';
import { cn } from '@/lib/cn';

const SECTIONS = [
  { id: 'general', label: 'General', icon: SlidersHorizontal, Component: GeneralSection },
  { id: 'appearance', label: 'Appearance', icon: Palette, Component: AppearanceSection },
  { id: 'library', label: 'Library', icon: LayoutGrid, Component: LibrarySection },
  { id: 'browser', label: 'Browser', icon: Globe, Component: BrowserSection },
  { id: 'privacy', label: 'Privacy', icon: ShieldCheck, Component: PrivacySection },
  { id: 'storage', label: 'Storage', icon: Database, Component: StorageSection },
  { id: 'about', label: 'About', icon: Info, Component: AboutSection },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

export function SettingsPage() {
  const { section } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const active = (SECTIONS.find((item) => item.id === section) ?? SECTIONS[0]) as (typeof SECTIONS)[number];
  const ActiveComponent = active.Component;

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-8 sm:px-6 lg:px-10 lg:pt-8">
      <div className="mb-5 flex items-center gap-2 lg:hidden">
        <IconButton label="Back to library" onClick={() => navigate('/library')}>
          <ArrowLeft className="size-4.5" />
        </IconButton>
        <Wordmark size={26} />
      </div>

      <div className="mb-5 hidden lg:block">
        <p className="text-eyebrow">SiteDeck</p>
        <h1 className="text-display mt-1 text-[30px] text-ink">Settings</h1>
      </div>

      <div className="flex flex-col gap-5 lg:flex-row lg:gap-7">
        <nav
          aria-label="Settings sections"
          className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 lg:sticky lg:top-6 lg:mx-0 lg:w-56 lg:shrink-0 lg:flex-col lg:overflow-visible lg:px-0"
        >
          {SECTIONS.map(({ id, label, icon: Icon }) => {
            const isActive = id === active.id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(`/settings/${id}`)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors lg:w-full',
                  isActive
                    ? 'bg-surface-solid/80 text-ink shadow-glass-sm'
                    : 'text-ink-soft hover:bg-surface-soft hover:text-ink',
                )}
              >
                <Icon className={cn('size-4', isActive ? 'text-accent' : 'text-ink-muted')} />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1">
          <h2 className="text-display mb-3 hidden text-[18px] text-ink lg:block">{active.label}</h2>
          <ActiveComponent />
        </div>
      </div>
    </div>
  );
}

export type { SectionId };
