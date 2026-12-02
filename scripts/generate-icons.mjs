#!/usr/bin/env node
/**
 * Generates the SiteDeck icon set without any image tooling.
 *
 * Why hand-rolled: the build must be reproducible on a clean CI runner with no
 * ImageMagick/librsvg. Everything here is plain Node + zlib: shapes are drawn
 * with 4× supersampling for clean edges and encoded into real PNGs.
 *
 *   node scripts/generate-icons.mjs
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = resolve(ROOT, 'public/icons');

const SS = 4; // supersampling factor

/** Round-rect coverage at a point (x, y) for the rect inset by r. */
function roundRectCoverage(px, py, x, y, w, h, r) {
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r ? 1 : 0;
}

function blend(buf, size, i, [r, g, b], a) {
  if (a <= 0) return;
  const o = i * 4;
  const srcA = a;
  const dstA = buf[o + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA === 0) return;
  buf[o] = Math.round((r * srcA + buf[o] * dstA * (1 - srcA)) / outA);
  buf[o + 1] = Math.round((g * srcA + buf[o + 1] * dstA * (1 - srcA)) / outA);
  buf[o + 2] = Math.round((b * srcA + buf[o + 2] * dstA * (1 - srcA)) / outA);
  buf[o + 3] = Math.round(outA * 255);
}

/** Draw a rounded rectangle with a diagonal gradient and optional flat colour. */
function drawRoundRect(buf, size, { x, y, w, h, r, from, to, alpha = 1 }) {
  const s = size * SS;
  const acc = new Float64Array(size * size);
  const X = x * s;
  const Y = y * s;
  const W = w * s;
  const H = h * s;
  const R = r * s;
  for (let py = Math.floor(Y); py < Math.ceil(Y + H); py++) {
    for (let px = Math.floor(X); px < Math.ceil(X + W); px++) {
      if (roundRectCoverage(px + 0.5, py + 0.5, X, Y, W, H, R)) {
        acc[Math.floor(py / SS) * size + Math.floor(px / SS)] += 1;
      }
    }
  }
  const samples = SS * SS;
  for (let index = 0; index < acc.length; index++) {
    const coverage = acc[index] / samples;
    if (coverage <= 0) continue;
    const py = Math.floor(index / size);
    const px = index % size;
    const t = Math.min(1, Math.max(0, (px / size) * 0.45 + (py / size) * 0.75));
    const color = to
      ? [
          from[0] + (to[0] - from[0]) * t,
          from[1] + (to[1] - from[1]) * t,
          from[2] + (to[2] - from[2]) * t,
        ]
      : from;
    blend(buf, size, index, color, alpha * coverage);
  }
}

function drawCircle(buf, size, { cx, cy, r, color, alpha = 1 }) {
  const s = size * SS;
  const acc = new Float64Array(size * size);
  const CX = cx * s;
  const CY = cy * s;
  const R = r * s;
  for (let py = Math.floor(CY - R); py <= Math.ceil(CY + R); py++) {
    for (let px = Math.floor(CX - R); px <= Math.ceil(CX + R); px++) {
      const dx = px + 0.5 - CX;
      const dy = py + 0.5 - CY;
      if (dx * dx + dy * dy <= R * R) {
        acc[Math.floor(py / SS) * size + Math.floor(px / SS)] += 1;
      }
    }
  }
  const samples = SS * SS;
  for (let index = 0; index < acc.length; index++) {
    const coverage = acc[index] / samples;
    if (coverage > 0) blend(buf, size, index, color, alpha * coverage);
  }
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // colour type RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const VIOLET = [0x6b, 0x5b, 0xff];
const VIOLET_DARK = [0x3f, 0x2b, 0xd8];
const VIOLET_LIGHT = [0x9d, 0x8c, 0xff];

/**
 * @param {number} size
 * @param {{bleed?: 'rounded'|'square'|'maskable', opacity?: number}} options
 */
function render(size, options = {}) {
  const { bleed = 'rounded' } = options;
  const buf = new Uint8Array(size * size * 4);
  const inset = bleed === 'maskable' ? 0.1 : 0;
  const radius = bleed === 'rounded' ? 0.225 : bleed === 'square' ? 0 : 0.28;

  // Base plate
  drawRoundRect(buf, size, {
    x: inset,
    y: inset,
    w: 1 - inset * 2,
    h: 1 - inset * 2,
    r: radius,
    from: VIOLET_LIGHT,
    to: VIOLET_DARK,
  });

  // Scale the artwork into the safe area for maskable icons.
  const scale = bleed === 'maskable' ? 0.78 : 1;
  const offset = (1 - scale) / 2;
  const at = (value) => offset + value * scale;

  // Back card (frosted, peeking out behind the front card)
  drawRoundRect(buf, size, {
    x: at(0.33),
    y: at(0.28),
    w: 0.45 * scale,
    h: 0.34 * scale,
    r: 0.1 * scale,
    from: [255, 255, 255],
    alpha: 0.32,
  });
  // Front card
  drawRoundRect(buf, size, {
    x: at(0.2),
    y: at(0.4),
    w: 0.4 * scale,
    h: 0.32 * scale,
    r: 0.085 * scale,
    from: [255, 255, 255],
    alpha: 0.95,
  });
  // List rows on the front card
  const rows = [
    { y: 0.49, width: 0.18, alpha: 0.5 },
    { y: 0.585, width: 0.12, alpha: 0.26 },
  ];
  for (const row of rows) {
    drawCircle(buf, size, {
      cx: at(0.28),
      cy: at(row.y + 0.025),
      r: 0.032 * scale,
      color: VIOLET,
      alpha: 0.85,
    });
    drawRoundRect(buf, size, {
      x: at(0.335),
      y: at(row.y + 0.012),
      w: row.width * scale,
      h: 0.026 * scale,
      r: 0.013 * scale,
      from: VIOLET,
      alpha: row.alpha,
    });
  }

  return encodePng(size, size, Buffer.from(buf));
}

mkdirSync(OUT_DIR, { recursive: true });

const outputs = [
  { file: 'icon-192.png', size: 192, options: { bleed: 'rounded' } },
  { file: 'icon-512.png', size: 512, options: { bleed: 'rounded' } },
  { file: 'icon-maskable-512.png', size: 512, options: { bleed: 'maskable' } },
  { file: 'apple-touch-icon.png', size: 180, options: { bleed: 'square' } },
  { file: 'favicon-32.png', size: 32, options: { bleed: 'rounded' } },
];

for (const { file, size, options } of outputs) {
  const png = render(size, options);
  writeFileSync(resolve(OUT_DIR, file), png);
  console.log(`wrote public/icons/${file} (${size}×${size}, ${png.length} bytes)`);
}
