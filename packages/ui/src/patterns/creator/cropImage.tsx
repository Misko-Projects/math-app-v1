import { type AvatarSpec, type ResolvedAvatar, resolveAvatar } from '@number-island/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { DollArt } from '../../art/avatar/AvatarDoll';
import { PuffDef } from '../../art/avatar/kit';
import { CROPS, type Crop } from './crops';

/*
 * Option tiles as pictures, not live drawings. A doll is ~220 SVG nodes with felt gradients and a
 * drop shadow; a page shows up to 24 tiles plus tabs and chips (~8,000 nodes), ~0.9 s a tab at
 * 6× CPU when drawn live (look check). Each picture is drawn once into a self-contained SVG image,
 * cached by the fields its crop shows. While the screen is idle the pictures of every page are also
 * rasterized ahead into small bitmaps, so opening a tab paints ready bitmaps instead of rasterizing
 * two dozen SVGs at once. Tiles are the md tier without grain (as at small sizes elsewhere); the
 * doll's lift is inlined.
 */

const LIFT = '<style>.ni-av-lift{filter:drop-shadow(1.5px 4px 3px rgb(74 42 18 / 0.3))}</style>';
const MAX = 800;
/** Bitmaps are drawn for the largest tile (96 px) at the screen's pixel ratio. */
const TILE_PX = 96;

const svgs = new Map<string, string>();
const bitmaps = new Map<string, string>();

type Field = keyof ResolvedAvatar;
const HEAD: readonly Field[] = [
  'skinTone',
  'faceShape',
  'hairStyle',
  'hairColor',
  'eyeShape',
  'eyeColor',
  'eyebrows',
  'glasses',
  'freckles',
  'beautyMark',
  'hat',
  'accessory',
  'top',
  'topColor',
];
const BODY: readonly Field[] = [
  'skinTone',
  'hairStyle',
  'top',
  'topColor',
  'bottom',
  'bottomColor',
  'shoes',
  'shoesColor',
  'accessory',
];
/** The fields a crop can show: a picture is drawn again only when one of them changes. */
const SHOWS: Readonly<Record<Crop, readonly Field[] | null>> = {
  head: HEAD,
  eyes: HEAD,
  eyesClose: HEAD,
  torso: [...BODY, 'hairColor'],
  legs: BODY,
  feet: BODY,
  full: null,
};

function keyOf(look: ResolvedAvatar, crop: Crop): string {
  const fields = SHOWS[crop] ?? (Object.keys(look) as Field[]);
  return `${crop}|${fields.map((f) => String(look[f])).join('|')}`;
}

function remember<V>(map: Map<string, V>, key: string, value: V, drop?: (v: V) => void) {
  if (map.size >= MAX) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) {
      const v = map.get(oldest);
      if (v !== undefined) drop?.(v);
      map.delete(oldest);
    }
  }
  map.set(key, value);
}

function svgOf(look: ResolvedAvatar, crop: Crop, key: string): string {
  const hit = svgs.get(key);
  if (hit !== undefined) return hit;
  const body = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={CROPS[crop]}>
      <defs>
        <PuffDef id="p" />
      </defs>
      <DollArt look={look} tier="md" grain={null} puff="p" />
    </svg>,
  );
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(body.replace('<defs>', `${LIFT}<defs>`))}`;
  remember(svgs, key, url);
  return url;
}

/** The doll in that crop: a ready bitmap when one was drawn ahead, else the SVG picture. */
export function cropImage(look: AvatarSpec, crop: Crop): string {
  const resolved = resolveAvatar(look);
  const key = keyOf(resolved, crop);
  return bitmaps.get(key) ?? svgOf(resolved, crop, key);
}

async function rasterize(look: AvatarSpec, crop: Crop): Promise<void> {
  const resolved = resolveAvatar(look);
  const key = keyOf(resolved, crop);
  if (bitmaps.has(key)) return;
  const img = new Image();
  img.src = svgOf(resolved, crop, key);
  await img.decode();
  const px = Math.ceil(TILE_PX * (window.devicePixelRatio || 1));
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  canvas.getContext('2d')?.drawImage(img, 0, 0, px, px);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
  if (blob) remember(bitmaps, key, URL.createObjectURL(blob), (u) => URL.revokeObjectURL(u));
}

/**
 * Draws and rasterizes pictures ahead while the screen is idle, one at a time, so another tab
 * opens from ready bitmaps. Returns a cancel function (a new look starts a new pass).
 */
export function prewarm(jobs: readonly (readonly [AvatarSpec, Crop])[]): () => void {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return () => {};
  let i = 0;
  let stopped = false;
  let handle = 0;
  const idle =
    typeof requestIdleCallback === 'function'
      ? (cb: () => void) => requestIdleCallback(cb, { timeout: 500 })
      : (cb: () => void) => window.setTimeout(cb, 30);
  const cancel =
    typeof cancelIdleCallback === 'function' ? cancelIdleCallback : window.clearTimeout;
  const step = () => {
    if (stopped || i >= jobs.length) return;
    const [look, crop] = jobs[i] as readonly [AvatarSpec, Crop];
    i += 1;
    rasterize(look, crop).then(
      () => {
        if (!stopped) handle = idle(step);
      },
      () => {
        if (!stopped) handle = idle(step);
      },
    );
  };
  handle = idle(step);
  return () => {
    stopped = true;
    cancel(handle);
  };
}
