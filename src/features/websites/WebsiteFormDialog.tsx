import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronLeft, Loader2, Wand2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { OpenMode, WebsiteEntry } from '@/types';
import { Modal } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Field, Slider } from '@/components/ui/Misc';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { useLibraryStore } from '@/store/useLibraryStore';
import { lookupSiteInfo, resolveFavicon } from '@/lib/siteInfo';
import { displayDomain, normalizeUrlString, parseWebsiteUrl, suggestName } from '@/lib/url';
import { accentForGradient, gradientFor, pickGradient } from '@/lib/colors';
import { cn } from '@/lib/cn';
import { IconPicker } from './IconPicker';
import { EMPTY_FORM, EXAMPLE_SITES, websiteFormSchema, type WebsiteFormValues } from './websiteFormSchema';
import type { CreateEntryInput } from '@/lib/library';
import type { EntryPatch } from '@/lib/library';

interface WebsiteFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Provide an entry to edit; omit to add a new one. */
  entry?: WebsiteEntry | null;
  /** Pre-fill the URL field (used by "add from clipboard" style entry points). */
  initialUrl?: string;
}

const STEP_LABELS = ['Address', 'Appearance', 'Behaviour'] as const;

/** Trim marketing noise out of a page title: "Spotify — Web Player" → "Spotify". */
function cleanTitle(title: string): string {
  return title.split(/\s+[—|·–-]\s+/)[0]!.trim().slice(0, 80) || title.slice(0, 80);
}

function toFormValues(entry: WebsiteEntry): WebsiteFormValues {
  return {
    url: entry.url,
    name: entry.name,
    launchUrl: entry.launchUrl ?? '',
    description: entry.description,
    accent: entry.accent,
    favorite: entry.favorite,
    collectionIds: entry.collectionIds,
    iconKind: entry.icon.kind,
    iconSrc: entry.icon.src ?? '',
    iconEmoji: entry.icon.emoji ?? '',
    iconGradient: entry.icon.background,
    openMode: entry.preferences.openMode,
    strictSandbox: entry.preferences.strictSandbox,
    keepAwake: entry.preferences.keepAwake,
    zoom: entry.preferences.zoom,
    notes: entry.preferences.notes,
  };
}

export function WebsiteFormDialog({ open, onOpenChange, entry, initialUrl }: WebsiteFormDialogProps) {
  const isEdit = Boolean(entry);
  const addEntry = useLibraryStore((state) => state.addEntry);
  const updateEntry = useLibraryStore((state) => state.updateEntry);
  const collections = useLibraryStore((state) => state.collections);
  const faviconSource = useLibraryStore((state) => state.settings.faviconSource);
  const toast = useToast();

  const [step, setStep] = useState(0);
  /** True once the user picks a gradient, so a URL lookup never overwrites it. */
  const gradientTouched = useRef(false);
  /** True once the user picks an accent, so the generated one is not substituted. */
  const accentTouched = useRef(false);
  const [looking, setLooking] = useState(false);
  const [refreshingIcon, setRefreshingIcon] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const defaultValues = useMemo<WebsiteFormValues>(
    () => (entry ? toFormValues(entry) : { ...EMPTY_FORM, ...(initialUrl ? { url: initialUrl } : {}) }),
    [entry, initialUrl],
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<WebsiteFormValues>({
    resolver: zodResolver(websiteFormSchema),
    defaultValues,
    mode: 'onTouched',
  });

  const values = watch();

  useEffect(() => {
    if (!open) return;
    reset(defaultValues);
    setStep(0);
    setWarnings([]);
    setLooking(false);
  }, [open, reset, defaultValues]);

  const patch = useCallback(
    (next: Partial<WebsiteFormValues>) => {
      (Object.entries(next) as Array<[keyof WebsiteFormValues, unknown]>).forEach(([key, value]) => {
        setValue(key, value as never, { shouldDirty: true });
      });
    },
    [setValue],
  );

  /** Look up the site's own name and icon, then move to the appearance step. */
  const handleAddressContinue = async () => {
    const valid = await trigger('url');
    if (!valid) return;
    setLooking(true);
    setWarnings([]);
    try {
      const info = await lookupSiteInfo(getValues('url'), { faviconSource });
      const currentName = getValues('name').trim();
      if (!currentName) {
        setValue('name', info.title ? cleanTitle(info.title) : suggestName(info.normalizedUrl ?? getValues('url')), {
          shouldValidate: true,
        });
      }
      if (info.icon && !getValues('iconSrc')) {
        setValue('iconKind', 'favicon');
        setValue('iconSrc', info.icon.src);
      }
      if (info.description && !getValues('description')) {
        setValue('description', info.description);
      }
      if (info.normalizedUrl) setValue('url', info.normalizedUrl);
      // Give a brand-new app a colour derived from its address, so a fresh library
      // is varied instead of twelve identical purple tiles.
      if (!isEdit && !gradientTouched.current) {
        const seed = info.normalizedUrl ?? getValues('url');
        setValue('iconGradient', pickGradient(seed).id);
      }
      setWarnings(info.warnings);
      setStep(1);
    } finally {
      setLooking(false);
    }
  };

  const refreshIcon = async () => {
    setRefreshingIcon(true);
    try {
      const result = await resolveFavicon(getValues('url'), faviconSource);
      if (result) {
        patch({ iconSrc: result.src, iconKind: 'favicon' });
        toast.success('Site icon updated');
      } else {
        toast.show({
          title: 'No icon found',
          description: 'This site doesn’t expose a usable icon. Upload one or use initials instead.',
        });
      }
    } finally {
      setRefreshingIcon(false);
    }
  };

  const onSubmit = handleSubmit(async (formValues) => {
    setSaving(true);
    try {
      // Recompute the generated colour from the *normalised* address at save time
      // so it is exactly what the record will hold (`createWebsiteEntry` normalises
      // again). A user-chosen gradient or an existing app is never overridden.
      const gradientId =
        !isEdit && !gradientTouched.current
          ? pickGradient(normalizeUrlString(formValues.url) ?? formValues.url).id
          : formValues.iconGradient;
      const gradient = gradientFor(gradientId);
      const icon = {
        kind: formValues.iconKind,
        src:
          formValues.iconKind === 'upload' || formValues.iconKind === 'favicon'
            ? formValues.iconSrc || undefined
            : undefined,
        emoji: formValues.iconKind === 'emoji' ? formValues.iconEmoji || '✨' : undefined,
        letter: undefined,
        background: gradient.id,
        foreground: gradient.foreground,
      };

      const payload = {
        url: formValues.url,
        name: formValues.name,
        description: formValues.description ?? '',
        icon,
        // A new app's accent follows its generated gradient unless the user chose one,
        // so the tile and its halo are always a deliberate pair.
        accent:
          !isEdit && !accentTouched.current
            ? accentForGradient(gradient.id)
            : formValues.accent,
        favorite: formValues.favorite,
        collectionIds: formValues.collectionIds,
        launchUrl: formValues.launchUrl?.trim() ? formValues.launchUrl.trim() : undefined,
        preferences: {
          openMode: formValues.openMode,
          strictSandbox: formValues.strictSandbox,
          keepAwake: formValues.keepAwake,
          zoom: formValues.zoom,
          notes: formValues.notes ?? '',
        },
      };

      if (entry) {
        await updateEntry(entry.id, payload as EntryPatch);
        toast.success('Changes saved', entry.name === formValues.name ? undefined : `Renamed to ${formValues.name}`);
      } else {
        await addEntry(payload as CreateEntryInput);
        toast.success(`${formValues.name} added to your library`);
      }
      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error('Could not save this app', 'Please try again.');
    } finally {
      setSaving(false);
    }
  });

  const next = async () => {
    if (step === 0) {
      await handleAddressContinue();
      return;
    }
    const valid = await trigger(step === 1 ? ['name', 'url'] : []);
    if (valid) setStep((current) => Math.min(current + 1, 2));
  };

  const footer = (
    <div className="flex items-center gap-2">
      {!isEdit && step > 0 && (
        <Button variant="ghost" onClick={() => setStep((current) => current - 1)} className="px-3">
          <ChevronLeft className="size-4" />
          Back
        </Button>
      )}
      <div className="flex-1" />
      <Button variant="ghost" onClick={() => onOpenChange(false)} className="px-3 sm:px-4">
        Cancel
      </Button>
      {!isEdit && step < 2 ? (
        <Button variant="primary" onClick={() => void next()} loading={looking}>
          Continue
        </Button>
      ) : (
        <Button variant="primary" onClick={() => void onSubmit()} loading={saving}>
          {isEdit ? 'Save changes' : 'Add to library'}
        </Button>
      )}
    </div>
  );

  const showAllSteps = isEdit;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? `Edit ${entry?.name ?? 'app'}` : 'Add a website'}
      description={
        isEdit
          ? 'Update how this app looks and how it opens.'
          : 'Paste any address. SiteDeck finds the name and icon, and you can change everything.'
      }
      footer={footer}
      size="md"
      dismissible={!saving}
    >
      {!showAllSteps && (
        <div className="mb-4 flex items-center gap-2" role="list" aria-label="Progress">
          {STEP_LABELS.map((label, index) => (
            <div key={label} className="flex flex-1 items-center gap-2">
              <div className="flex-1">
                <div
                  className={cn(
                    'h-1 rounded-full transition-colors duration-300',
                    index <= step ? 'bg-accent' : 'bg-stroke-strong/50',
                  )}
                />
                <p
                  className={cn(
                    'mt-1.5 text-[11px] font-medium transition-colors',
                    index === step ? 'text-ink' : 'text-ink-muted',
                  )}
                >
                  {label}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Step 1 — address */}
      <section className={cn('space-y-4', !showAllSteps && step !== 0 && 'hidden')}>
        <Field
          label="Website address"
          htmlFor="website-url"
          error={errors.url?.message}
          hint="Only http and https addresses are supported."
        >
          <Input
            id="website-url"
            autoFocus={!isEdit}
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="https://open.spotify.com"
            invalid={Boolean(errors.url)}
            {...register('url')}
          />
        </Field>

        <div>
          <p className="mb-2 text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            Examples
          </p>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_SITES.map((example) => (
              <button
                key={example.url}
                type="button"
                onClick={() => {
                  setValue('url', example.url, { shouldValidate: true, shouldDirty: true });
                  setValue('name', example.label);
                }}
                className="rounded-full border border-stroke-soft px-2.5 py-1 text-[12px] text-ink-soft transition hover:border-stroke-strong hover:text-ink"
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>

        {warnings.length > 0 && (
          <div className="rounded-xl border border-stroke-soft bg-surface-soft p-3">
            {warnings.map((warning) => (
              <p key={warning} className="text-[12px] leading-relaxed text-ink-muted">
                {warning}
              </p>
            ))}
          </div>
        )}

        {looking && (
          <p className="flex items-center gap-2 text-[12px] text-ink-muted" role="status">
            <Loader2 className="size-3.5 animate-spin" />
            Looking up the site’s name and icon…
          </p>
        )}
      </section>

      {/* Step 2 — appearance */}
      <section className={cn('space-y-5', !showAllSteps && step !== 1 && 'hidden')}>
        <Field label="App name" htmlFor="website-name" error={errors.name?.message}>
          <Input id="website-name" placeholder="Spotify" invalid={Boolean(errors.name)} {...register('name')} />
        </Field>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] font-medium text-ink">Icon &amp; colour</span>
            <button
              type="button"
              onClick={() => void refreshIcon()}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-accent hover:underline"
            >
              {refreshingIcon ? <Loader2 className="size-3 animate-spin" /> : <Wand2 className="size-3" />}
              Fetch site icon
            </button>
          </div>
          <IconPicker
            values={values}
            onChange={(next) => {
              if (next.iconGradient !== undefined) gradientTouched.current = true;
              patch(next);
            }}
          />
        </div>

        <Field
          label="Description"
          htmlFor="website-description"
          optional
          error={errors.description?.message}
          hint="A short note for yourself, shown under the name in list view."
        >
          <Textarea
            id="website-description"
            rows={2}
            placeholder="Music and podcasts"
            {...register('description')}
          />
        </Field>

        <Field label="Accent" hint="Highlights this app in your library.">
          <div className="flex flex-wrap gap-2 pt-1">
            {(['iris', 'azure', 'mint', 'amber', 'rose', 'graphite'] as const).map((accent) => (
              <button
                key={accent}
                type="button"
                aria-label={accent}
                aria-pressed={values.accent === accent}
                onClick={() => {
                  accentTouched.current = true;
                  patch({ accent });
                }}
                className={cn(
                  'size-8 rounded-full transition-all',
                  values.accent === accent
                    ? 'ring-2 ring-ink/60 ring-offset-2 ring-offset-[var(--surface-solid)]'
                    : 'hover:scale-105',
                )}
                style={{ background: accentSwatch(accent) }}
              />
            ))}
          </div>
        </Field>

        <div className="flex items-center justify-between rounded-xl border border-stroke-soft px-3 py-2.5">
          <div>
            <p className="text-[13px] font-medium text-ink">Favourite</p>
            <p className="text-[11.5px] text-ink-muted">Pin to the top of your library.</p>
          </div>
          <Switch
            checked={values.favorite}
            onCheckedChange={(checked) => patch({ favorite: checked })}
            label="Favourite"
            hideLabel
          />
        </div>
      </section>

      {/* Step 3 — behaviour */}
      <section className={cn('space-y-5', !showAllSteps && step !== 2 && 'hidden')}>
        <Field
          label="When opened from the library"
          hint="Embedded keeps you inside SiteDeck. Some sites block embedding and will always open externally."
        >
          <Select<OpenMode>
            label="Opening behaviour"
            value={values.openMode}
            onValueChange={(value) => patch({ openMode: value })}
            options={[
              { value: 'ask', label: 'Automatic (recommended)', description: 'Embed when possible, otherwise open externally' },
              { value: 'embedded', label: 'Always embedded' },
              { value: 'external', label: 'Always in a browser tab' },
            ]}
          />
        </Field>

        <Field
          label="Launch URL"
          htmlFor="website-launch-url"
          optional
          error={errors.launchUrl?.message}
          hint="Optional deep link used instead of the address above."
        >
          <Input
            id="website-launch-url"
            inputMode="url"
            placeholder="https://open.spotify.com/collection/albums"
            {...register('launchUrl')}
          />
        </Field>

        <div className="space-y-1 divide-y divide-stroke-soft rounded-2xl border border-stroke-soft px-3.5">
          <div className="py-3">
            <Switch
              checked={values.keepAwake}
              onCheckedChange={(checked) => patch({ keepAwake: checked })}
              label="Keep the screen awake"
              description="While the viewer is open. Requires browser support."
            />
          </div>
          <div className="py-3">
            <Switch
              checked={values.strictSandbox}
              onCheckedChange={(checked) => patch({ strictSandbox: checked })}
              label="Strict embed privacy"
              description="Blocks the site from using cookies inside the frame. Breaks sign-in on most sites."
            />
          </div>
        </div>

        <Field label="Page zoom" hint="Applied to the embedded view where the browser supports it.">
          <div className="pt-2">
            <Slider
              label="Page zoom"
              value={values.zoom}
              min={50}
              max={150}
              step={5}
              onValueChange={(zoom) => patch({ zoom })}
              formatValue={(zoom) => `${zoom}%`}
            />
          </div>
        </Field>

        <Field
          label="Collections"
          hint={
            collections.length === 0
              ? 'Create collections in Settings → Library to group apps together.'
              : 'Add this app to one or more collections.'
          }
        >
          {collections.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {collections.map((collection) => {
                const active = values.collectionIds.includes(collection.id);
                return (
                  <button
                    key={collection.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      patch({
                        collectionIds: active
                          ? values.collectionIds.filter((id) => id !== collection.id)
                          : [...values.collectionIds, collection.id],
                      })
                    }
                    className={cn(
                      'rounded-full border px-2.5 py-1 text-[12px] font-medium transition',
                      active
                        ? 'border-transparent bg-accent-soft text-accent'
                        : 'border-stroke-soft text-ink-soft hover:text-ink',
                    )}
                  >
                    {collection.emoji ? `${collection.emoji} ` : ''}
                    {collection.name}
                  </button>
                );
              })}
            </div>
          )}
        </Field>

        <Field label="Notes" htmlFor="website-notes" optional error={errors.notes?.message}>
          <Textarea
            id="website-notes"
            rows={2}
            placeholder="Private notes for this app — never uploaded."
            {...register('notes')}
          />
        </Field>

        <p className="text-[11.5px] leading-relaxed text-ink-muted">
          SiteDeck never stores a password for this website. Sign in through the site itself, inside
          the viewer or your browser.
        </p>
      </section>

      {isEdit && (
        <div className="mt-4">
          <p className="text-[11.5px] text-ink-muted">
            Currently pointing at <span className="font-medium text-ink-soft">{displayDomain(entry?.url ?? '')}</span>
            {parseWebsiteUrl(entry?.url ?? '').ok ? '' : ' (invalid address)'}
          </p>
        </div>
      )}
    </Modal>
  );
}

function accentSwatch(accent: string): string {
  const map: Record<string, string> = {
    iris: 'linear-gradient(145deg,#8b7bff,#4a35d8)',
    azure: 'linear-gradient(145deg,#4aa8ff,#0b5fd0)',
    mint: 'linear-gradient(145deg,#3ee0c6,#0a8f96)',
    amber: 'linear-gradient(145deg,#ffd479,#e08a12)',
    rose: 'linear-gradient(145deg,#ff9ab5,#d62f63)',
    graphite: 'linear-gradient(145deg,#7c8798,#333c4a)',
  };
  return map[accent] ?? map.iris!;
}
