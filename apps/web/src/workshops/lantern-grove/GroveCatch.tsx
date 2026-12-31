// The grove's standing lantern (`./catch` says what it shows): a wooden lantern with a handle, set
// down on the moss between the beads and the string. It is the place the child's counted fireflies
// go, one round light each, and never one of the small lanterns on the string, which are the
// request's product.
//
// Its right side keeps one place, `POST_GAP` before the string's post, and it stands on the moss.
// Where the page is tall (700 px and more) it is 78 px high and has one size for every number: more
// than the footer has, so its top stands in front of the mat's empty 24 px margin, never over the
// widget's room. In a short page it is the footer's 50 px, and it grows to the left only once a
// right answer needs a second ten.

import { useNarrationText } from '@number-island/ui';
import { type CSSProperties, useSyncExternalStore } from 'react';
import type { CatchView } from './catch';

/** How the lights are drawn: their size, the gaps, and where the second ten goes. */
interface Look {
  /** The lantern's height. */
  h: number;
  /** The top of the glass, under the roof and the handle, and the height of the foot. */
  top: number;
  foot: number;
  light: number;
  gap: number;
  tens: number;
  /** The second ten beside the first, or below it (then the lantern has one size for every number). */
  second: 'beside' | 'below';
}

export const LOOKS = {
  short: { h: 50, top: 13, foot: 5, light: 10, gap: 4, tens: 10, second: 'beside' },
  tall: { h: 78, top: 17, foot: 5, light: 9, gap: 4, tens: 8, second: 'below' },
} as const satisfies Record<string, Look>;

/** The room between the lantern and the string's post. */
export const POST_GAP = 24;

const TALL = '(min-height: 700px)';

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const mq = globalThis.matchMedia?.(query);
      mq?.addEventListener('change', changed);
      return () => mq?.removeEventListener('change', changed);
    },
    () => globalThis.matchMedia?.(query).matches ?? false,
  );
}

const FIVE = 5;
const TEN = 10;
/** How far the roof and the base stand out, the posts beside the glass, the air inside it. */
const EAVE = 4;
const POST = 4;
const AIR = 5;

/** The lantern's measures: its width, its glass, and the place of each light. */
export function catchLayout(look: Look, count: number) {
  const pitch = look.light + look.gap;
  const row = FIVE * look.light + (FIVE - 1) * look.gap;
  const pair = 2 * look.light + look.gap;
  const below = look.second === 'below';
  const beside = !below && count > TEN;
  const glassW = (beside ? 2 * row + look.tens : row) + 2 * AIR;
  const { top } = look;
  const bottom = look.h - look.foot;
  // The rows in use stand in the middle of the glass, whatever the number.
  const rows = (n: number) => (n > FIVE ? pair : look.light);
  const lightsH =
    below && count > TEN ? pair + look.tens + rows(count - TEN) : rows(Math.min(count, TEN));
  const x0 = EAVE + POST + AIR;
  const y0 = top + (bottom - top - lightsH) / 2;
  const lights = Array.from({ length: count }, (_, i) => {
    const second = i >= TEN ? 1 : 0;
    const k = i % TEN;
    return {
      x: x0 + (k % FIVE) * pitch + (below ? 0 : second * (row + look.tens)),
      y: y0 + Math.floor(k / FIVE) * pitch + (below ? second * (pair + look.tens) : 0),
    };
  });
  return { w: glassW + 2 * (EAVE + POST), h: look.h, top, bottom, lights };
}

const WOOD = '#8e6741';
const WOOD_EDGE = '#5f4429';
const RING = '#f0dcb4';
const LINEN = '#e9ddc4';
const LINEN_EDGE = '#bfa27a';
const GLOW = '#f0cb78';

/** All lights are in within this time; the light to the string leaves after it (`LightFlight`). */
export const FILL_MS = 280;

export function Lantern({ view, look }: { view: CatchView; look: Look }) {
  const count = view.kind === 'lit' ? view.count : 0;
  const { w, h, top, bottom, lights } = catchLayout(look, count);
  const lit = view.kind === 'lit';
  const mid = w / 2;
  const cap = Math.round(top * 0.45);
  const glass = { x: EAVE + POST, y: top, w: w - 2 * (EAVE + POST), h: bottom - top };
  const step = Math.min(35, FILL_MS / Math.max(1, count));
  const r = look.light / 2;
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      overflow="visible"
      aria-hidden="true"
      className="ni-grove-catch"
      data-catch={view.kind}
      data-count={lit ? count : undefined}
    >
      {lit ? (
        <rect
          x="-5"
          y={top - 8}
          width={w + 10}
          height={bottom - top + 12}
          rx="14"
          fill={GLOW}
          opacity="0.35"
          data-part="catch-glow"
        />
      ) : null}
      {/* The ring it is carried by, light with a dark edge: it reads on the moss, on the mat and on
          the look-again ring. Then a roof with eaves that falls away to both sides. */}
      {[
        { stroke: WOOD_EDGE, width: 4 },
        { stroke: RING, width: 1.8 },
      ].map(({ stroke, width }) => (
        <ellipse
          key={stroke}
          cx={mid}
          cy={cap - 1}
          rx={cap + 1}
          ry={cap - 2}
          fill="none"
          stroke={stroke}
          strokeWidth={width}
        />
      ))}
      <path
        d={`M${mid - 7} ${cap}H${mid + 7}Q${mid + 12} ${top - 3} ${w - 1} ${top - 1}V${top + 2}H1V${top - 1}Q${mid - 12} ${top - 3} ${mid - 7} ${cap}Z`}
        fill={WOOD}
        stroke={WOOD_EDGE}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect
        x={glass.x}
        y={glass.y}
        width={glass.w}
        height={glass.h}
        fill={lit ? '#2b4467' : view.kind === 'empty' ? '#1f2f28' : LINEN}
        stroke={lit ? '#b9821b' : WOOD_EDGE}
        strokeWidth="1.5"
      />
      {view.kind === 'closed' ? (
        // Linen in a wooden lattice, as in a paper lantern: nothing shows through.
        <path
          d={`M${mid - 13} ${top}V${bottom}M${mid + 13} ${top}V${bottom}M${glass.x} ${(top + bottom) / 2}H${glass.x + glass.w}`}
          fill="none"
          stroke={LINEN_EDGE}
          strokeWidth="2"
        />
      ) : null}
      {view.kind === 'empty' ? (
        // Both linen doors folded back at the posts: nobody inside.
        <path
          d={`M${glass.x} ${top}L${glass.x + 11} ${top + 5}V${bottom - 3}L${glass.x} ${bottom}ZM${glass.x + glass.w} ${top}L${glass.x + glass.w - 11} ${top + 5}V${bottom - 3}L${glass.x + glass.w} ${bottom}Z`}
          fill={LINEN}
          stroke={WOOD_EDGE}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      ) : null}
      {[EAVE, w - EAVE - POST].map((x) => (
        <rect key={x} x={x} y={top} width={POST} height={bottom - top} fill={WOOD} />
      ))}
      {/* A base as wide as the eaves, on two feet. */}
      <path
        d={`M2 ${bottom}H${w - 2}V${bottom + 3}H${w - 5}V${h - 0.8}H${w - 15}V${bottom + 3}H15V${h - 0.8}H5V${bottom + 3}H2Z`}
        fill={WOOD}
        stroke={WOOD_EDGE}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {lights.map(({ x, y }, i) => (
        <g
          // biome-ignore lint/suspicious/noArrayIndexKey: a light has no identity beyond its place
          key={i}
          className="ni-grove-catch__light"
          style={{ '--d': `${Math.round(i * step)}ms` } as CSSProperties}
          data-light={i}
        >
          <circle cx={x + r} cy={y + r} r={r} fill={GLOW} />
          <circle cx={x + r} cy={y + r} r={r * 0.5} fill="#fffbf2" />
        </g>
      ))}
    </svg>
  );
}

const SAID = {
  closed: 'ui.grove.catch',
  lit: 'ui.grove.catch.lit',
  empty: 'ui.grove.catch.empty',
} as const;

/** The lantern in its place, or nothing where the question has no fireflies to count. */
export function CatchPlace({
  view,
  momentKey,
}: {
  view: CatchView | null;
  momentKey: string | number;
}) {
  const t = useNarrationText();
  const tall = useMedia(TALL);
  const look: Look = tall ? LOOKS.tall : LOOKS.short;
  return (
    <>
      {/* Said without moving focus (06): never a number. */}
      <span className="sr-only" aria-live="polite" data-testid="grove-said">
        {view && view.kind !== 'closed' ? t(SAID[view.kind]) : ''}
      </span>
      {view ? (
        <div
          key={momentKey}
          role="img"
          aria-label={t(SAID[view.kind])}
          className="absolute right-0 bottom-[-0.6875rem] z-20 leading-[0]"
          data-testid="grove-catch"
        >
          <Lantern view={view} look={look} />
        </div>
      ) : null}
    </>
  );
}
