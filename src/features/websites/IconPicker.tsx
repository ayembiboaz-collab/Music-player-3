import { ImagePlus, Loader2, Smile, Type, Sparkles } from 'lucide-react';
import { useRef, useState } from 'react';
import type { WebsiteFormValues } from './websiteFormSchema';
import { WebsiteIcon } from '@/components/WebsiteIcon';
import { ICON_EMOJIS, ICON_GRADIENTS } from '@/lib/colors';
import { fileToIconSource, sanitizeIconSrc } from '@/lib/icons';
import { cn } from '@/lib/cn';
import { useToast } from '@/components/ui/Toast';

interface IconPickerProps {
  values: WebsiteFormValues;
  onChange: (patch: Partial<WebsiteFormValues>) => void;
}

const SOURCES = [
  { kind: 'favicon' as const, label: 'Site icon', icon: Sparkles },
  { kind: 'letter' as const, label: 'Initials', icon: Type },
  { kind: 'emoji' as const, label: 'Emoji', icon: Smile },
  { kind: 'upload' as const, label: 'Upload', icon: ImagePlus },
];

/**
 * Icon designer: choose the site's own icon, initials, an emoji or an upload,
 * then tune the background gradient. The preview is the real component used by
 * the library, so what you see here is exactly what gets saved.
 */
export function IconPicker({ values, onChange }: IconPickerProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const hasFavicon = Boolean(sanitizeIconSrc(values.iconSrc));

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const src = await fileToIconSource(file);
      onChange({ iconKind: 'upload', iconSrc: src });
    } catch (error) {
      toast.error('Could not use that image', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <WebsiteIcon
          icon={{
            kind: values.iconKind,
            src: values.iconSrc || undefined,
            emoji: values.iconEmoji || undefined,
            background: values.iconGradient,
            foreground:
              ICON_GRADIENTS.find((gradient) => gradient.id === values.iconGradient)?.foreground ??
              '#ffffff',
          }}
          name={values.name || 'New app'}
          size={76}
          shape="squircle"
          eager
        />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] leading-relaxed text-ink-muted">
            {values.iconKind === 'favicon' && !hasFavicon
              ? 'No icon was found for this address — use initials, an emoji or upload one.'
              : 'This is exactly how the app will appear in your library.'}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SOURCES.map(({ kind, label, icon: Icon }) => {
              const disabled = kind === 'favicon' && !hasFavicon;
              return (
                <button
                  key={kind}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    if (kind === 'upload') {
                      fileInput.current?.click();
                      return;
                    }
                    onChange({ iconKind: kind });
                  }}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition',
                    values.iconKind === kind
                      ? 'border-transparent bg-accent-soft text-accent'
                      : 'border-stroke-soft text-ink-soft hover:text-ink',
                    disabled && 'cursor-not-allowed opacity-40',
                  )}
                >
                  {busy && kind === 'upload' ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Icon className="size-3.5" />
                  )}
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        className="sr-only"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />

      {values.iconKind === 'emoji' && (
        <div className="grid grid-cols-8 gap-1.5 rounded-2xl border border-stroke-soft bg-surface-soft p-2">
          {ICON_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={`Use ${emoji}`}
              aria-pressed={values.iconEmoji === emoji}
              onClick={() => onChange({ iconEmoji: emoji, iconKind: 'emoji' })}
              className={cn(
                'grid aspect-square place-items-center rounded-lg text-[18px] transition',
                values.iconEmoji === emoji ? 'bg-accent-soft' : 'hover:bg-surface',
              )}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      <div>
        <p className="mb-2 text-[12px] font-medium text-ink-soft">Background</p>
        <div className="flex flex-wrap gap-2">
          {ICON_GRADIENTS.map((gradient) => (
            <button
              key={gradient.id}
              type="button"
              aria-label={`${gradient.label} background`}
              aria-pressed={values.iconGradient === gradient.id}
              onClick={() =>
                onChange({ iconGradient: gradient.id })
              }
              className={cn(
                'size-8 rounded-full transition-all duration-200',
                values.iconGradient === gradient.id
                  ? 'ring-2 ring-accent ring-offset-2 ring-offset-[var(--surface-solid)]'
                  : 'hover:scale-105',
              )}
              style={{
                background: `linear-gradient(145deg, ${gradient.from}, ${gradient.to})`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
