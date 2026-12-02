import { useState } from 'react';
import type { IconShape, WebsiteIcon as WebsiteIconModel } from '@/types';
import { gradientCss } from '@/lib/colors';
import { resolveIcon } from '@/lib/icons';
import { cn } from '@/lib/cn';

export interface WebsiteIconProps {
  icon: WebsiteIconModel | undefined;
  name: string;
  /** Pixel size of the tile. */
  size?: number;
  shape?: IconShape;
  className?: string;
  /** Marks the image as high priority (above-the-fold icons). */
  eager?: boolean;
  /** Per-app accent used to tint the tile's drop shadow. */
  glow?: string;
}

const SHAPE_CLASS: Record<IconShape, string> = {
  squircle: 'squircle',
  circle: 'rounded-full overflow-hidden',
  rounded: 'rounded-[22%] overflow-hidden',
};

/**
 * The app tile. Renders a remote favicon, an uploaded icon, an emoji or a
 * generated letter tile — always inside the same lit, rounded container so the
 * library looks deliberate even when a site has no icon at all.
 */
export function WebsiteIcon({
  icon,
  name,
  size = 64,
  shape = 'squircle',
  className,
  eager = false,
  glow,
}: WebsiteIconProps) {
  const resolved = resolveIcon(icon, name);
  // Remember *which* source failed rather than a boolean, so a different icon
  // automatically retries without an effect.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const showImage = resolved.kind === 'image' && resolved.src && resolved.src !== failedSrc;

  return (
    <div
      className={cn(
        'relative isolate grid shrink-0 place-items-center overflow-hidden select-none',
        SHAPE_CLASS[shape],
        className,
      )}
      style={{
        width: size,
        height: size,
        background: gradientCss(resolved.background),
        color: resolved.foreground,
        boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.35), inset 0 -1px 0 rgb(0 0 0 / 0.12), 0 8px 18px -10px ${glow ?? 'rgb(10 12 24 / 0.55)'}`,
      }}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={resolved.src}
          alt=""
          width={size}
          height={size}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailedSrc(resolved.src ?? null)}
        />
      ) : resolved.kind === 'emoji' ? (
        <span style={{ fontSize: Math.round(size * 0.5), lineHeight: 1 }}>{resolved.emoji}</span>
      ) : (
        <span
          className="font-semibold tracking-[-0.02em]"
          style={{ fontSize: Math.round(size * (resolved.letter && resolved.letter.length > 1 ? 0.34 : 0.44)) }}
        >
          {resolved.letter}
        </span>
      )}
    </div>
  );
}

/** Small inline dot showing an app's accent colour. */
export function AccentDot({ accent }: { accent: string }) {
  return (
    <span
      className="size-1.5 rounded-full"
      style={{ background: gradientCss(accent) }}
      aria-hidden="true"
    />
  );
}
