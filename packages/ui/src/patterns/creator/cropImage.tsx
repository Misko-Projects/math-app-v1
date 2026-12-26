import { type AvatarSpec, type ResolvedAvatar, resolveAvatar } from '@number-island/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { DollArt, type DollPart } from '../../art/avatar/AvatarDoll';
import { PuffDef } from '../../art/avatar/kit';
import { PICTURES, type PictureKind, viewBoxOf } from './crops';

/*
 * Option tiles as pictures, not live drawings. A doll is ~220 SVG nodes with felt gradients and a
 * drop shadow; a page shows up to 24 tiles plus tabs and chips (~8,000 nodes), ~0.9 s a tab at
 * 6× CPU when drawn live (look check). Each picture is drawn once into a self-contained SVG image,
 * cached by the fields it shows. While the screen is idle the pictures of every page are also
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

const PARTS = new Map<PictureKind, ReadonlySet<DollPart>>(
  (Object.keys(PICTURES) as PictureKind[]).map((k) => [k, new Set(PICTURES[k].parts)]),
);

/**
 * A picture without the hat draws the hair whole: a worn hat clips the hair above its brim even
 * when the hat itself is not in the picture.
 */
function lookFor(look: AvatarSpec, kind: PictureKind): ResolvedAvatar {
  const resolved = resolveAvatar(look);
  return PARTS.get(kind)?.has('hat') ? resolved : { ...resolved, hat: null };
}

function keyOf(look: ResolvedAvatar, kind: PictureKind): string {
  return `${kind}|${PICTURES[kind].shows.map((f) => String(look[f])).join('|')}`;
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

function svgOf(look: ResolvedAvatar, kind: PictureKind, key: string): string {
  const hit = svgs.get(key);
  if (hit !== undefined) return hit;
  const body = renderToStaticMarkup(
    // biome-ignore lint/a11y/noSvgWithoutTitle: drawn into an image whose <img> is decorative (alt="")
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBoxOf(kind, look)}>
      <defs>
        <PuffDef id="p" />
      </defs>
      <DollArt look={look} tier="md" grain={null} puff="p" parts={PARTS.get(kind) ?? null} />
    </svg>,
  );
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(body.replace('<defs>', `${LIFT}<defs>`))}`;
  remember(svgs, key, url);
  return url;
}

/** A piece of the doll as a picture: a ready bitmap when one was drawn ahead, else the SVG. */
export function pictureUrl(look: AvatarSpec, kind: PictureKind): string {
  const resolved = lookFor(look, kind);
  const key = keyOf(resolved, kind);
  return bitmaps.get(key) ?? svgOf(resolved, kind, key);
}

async function rasterize(look: AvatarSpec, kind: PictureKind): Promise<void> {
  const resolved = lookFor(look, kind);
  const key = keyOf(resolved, kind);
  if (bitmaps.has(key)) return;
  const img = new Image();
  img.src = svgOf(resolved, kind, key);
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
export function prewarm(jobs: readonly (readonly [AvatarSpec, PictureKind])[]): () => void {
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
  const next = () => {
    if (!stopped) handle = idle(step);
  };
  const step = () => {
    if (stopped || i >= jobs.length) return;
    const [look, kind] = jobs[i] as readonly [AvatarSpec, PictureKind];
    i += 1;
    rasterize(look, kind).then(next, next);
  };
  handle = idle(step);
  return () => {
    stopped = true;
    cancel(handle);
  };
}
