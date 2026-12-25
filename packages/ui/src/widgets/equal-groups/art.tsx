import type { SpriteId } from '@number-island/shared';
import { type ReactElement, useId } from 'react';
import grainUrl from '../../tokens/felt-grain.webp';
import { ObjectSprite } from '../kit';
import { CHROME, type ChromeEdges, floorAt } from './layout';

/**
 * Equal-groups art (05 §11, Felt & Stitch): felt containers in the token palette, a thin edge in
 * the fill's darker shade, the felt grain on the raft's logs and the plate, a running stitch where
 * the old art had a gloss highlight, and a contact shadow. Containers are drawn at their real
 * pixel size (no stretching), so rims, ropes and handles keep their shape at every size. All art
 * is decorative (aria-hidden); the controls around it carry the names.
 */

export type ContainerKind = 'raft' | 'basket' | 'plate' | 'nest';

interface Box {
  w: number;
  h: number;
  /** The id of the felt grain pattern (ContainerArt's defs); none draws no grain. */
  grain?: string;
  /** The rim round the contents (layout.ts `chromeAt`): thinner for small sprites. */
  chrome?: ChromeEdges;
}

/** The bucket icon's gloss (an icon, not a felt picture). */
const HIGHLIGHT = 'rgb(255 255 255 / 0.55)';

/** The felt grain over a shape: the same geometry, filled with the grain, blended soft-light. */
const GRAIN_STYLE = { mixBlendMode: 'soft-light' } as const;

/** The light floor the contents sit on, inside the rim (layout.ts `floorAt`). */
function floor({ w, h, chrome = CHROME }: Box) {
  const { reach, stitch, corner, round } = floorAt(chrome);
  return {
    x: chrome.x - reach,
    y: chrome.top - reach,
    w: w - 2 * (chrome.x - reach),
    h: h - chrome.top - chrome.bottom + 2 * reach,
    stitch,
    corner,
    round,
  };
}
type Floor = ReturnType<typeof floor>;

/** A running stitch set in from the floor's edge, clear of the contents. */
function Stitch({ f, r, color }: { f: Floor; r: number; color: string }) {
  return (
    <rect
      data-egw-edge=""
      x={f.x + f.stitch}
      y={f.y + f.stitch}
      width={Math.max(0, f.w - 2 * f.stitch)}
      height={Math.max(0, f.h - 2 * f.stitch)}
      rx={Math.max(0, r - f.stitch)}
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeDasharray="6 5"
      strokeLinecap="round"
    />
  );
}

function Raft({ w, h, chrome, grain }: Box) {
  const f = floor({ w, h, chrome });
  const r = Math.min(16, f.corner);
  // Logs run top to bottom; two rope lashings cross them.
  const logW = 30;
  const logs = Math.max(3, Math.round((w - 8) / logW));
  const step = (w - 8) / logs;
  const top = 6;
  const bottom = h - 12;
  return (
    <>
      <ellipse cx={w / 2} cy={h - 7} rx={w / 2 - 6} ry={6} fill="var(--color-shallows)" />
      <path
        d={`M10 ${h - 9}q${(w - 20) / 4} -6 ${(w - 20) / 2} 0t${(w - 20) / 2} 0`}
        stroke="var(--color-sea)"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      {Array.from({ length: logs }, (_, i) => {
        const x = 4 + i * step;
        const log = {
          x: x + 1,
          y: top + (i % 2) * 3,
          width: step - 2,
          height: bottom - top - (i % 2) * 3,
          rx: Math.min(12, step / 2 - 1),
        };
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: logs are positional
          <g key={i}>
            <rect
              {...log}
              fill="var(--color-wood)"
              stroke="var(--color-wood-deep)"
              strokeWidth="2"
            />
            {grain ? <rect {...log} fill={`url(#${grain})`} style={GRAIN_STYLE} /> : null}
          </g>
        );
      })}
      <rect
        x={f.x}
        y={f.y}
        width={f.w}
        height={f.h}
        rx={r}
        fill="var(--color-sand)"
        stroke="var(--color-wood-deep)"
        strokeWidth="2"
      />
      {grain ? (
        <rect
          x={f.x}
          y={f.y}
          width={f.w}
          height={f.h}
          rx={r}
          fill={`url(#${grain})`}
          style={GRAIN_STYLE}
        />
      ) : null}
      <Stitch f={f} r={r} color="var(--color-sand-deep)" />
      {[f.y - 2, f.y + f.h + 2].map((y) => (
        <g key={y}>
          <path
            d={`M4 ${y}H${w - 4}`}
            stroke="var(--color-sand-deep)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d={`M4 ${y}H${w - 4}`}
            stroke="var(--color-wood-deep)"
            strokeWidth="1.5"
            strokeDasharray="3 7"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  );
}

function Basket({ w, h, chrome }: Box) {
  const f = floor({ w, h, chrome });
  const r = Math.min(18, f.corner);
  const bodyTop = f.y - 4;
  // The lip hangs over the floor's top edge and ends above the stitching.
  const lip = Math.min(10, f.stitch + 5);
  const bottom = h - 8;
  const inset = Math.min(18, w * 0.06);
  const body = `M6 ${bodyTop}H${w - 6}L${w - 6 - inset} ${bottom - 10}Q${w - 8 - inset} ${bottom} ${w - 20 - inset} ${bottom}H${20 + inset}Q${8 + inset} ${bottom} ${6 + inset} ${bottom - 10}Z`;
  const weaveRows = Math.max(2, Math.floor((bottom - bodyTop) / 16));
  return (
    <>
      <path
        d={`M${w * 0.22} ${bodyTop + 2}C${w * 0.24} 2 ${w * 0.76} 2 ${w * 0.78} ${bodyTop + 2}`}
        stroke="var(--color-wood-deep)"
        strokeWidth="9"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={`M${w * 0.22} ${bodyTop + 2}C${w * 0.24} 2 ${w * 0.76} 2 ${w * 0.78} ${bodyTop + 2}`}
        stroke="var(--color-wood)"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={body}
        fill="var(--color-sunshine)"
        stroke="var(--color-sun-deep)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {Array.from({ length: weaveRows }, (_, i) => {
        const y = bodyTop + ((i + 1) * (bottom - bodyTop)) / (weaveRows + 1);
        return (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: weave rows are positional
            key={i}
            d={`M12 ${y}H${w - 12}`}
            stroke="var(--color-sun-deep)"
            strokeWidth="2"
            strokeDasharray="10 6"
            strokeDashoffset={i % 2 === 0 ? 0 : 8}
            opacity="0.7"
          />
        );
      })}
      <rect
        x={f.x}
        y={f.y}
        width={f.w}
        height={f.h}
        rx={r}
        fill="var(--color-paper)"
        stroke="var(--color-sun-deep)"
        strokeWidth="3"
      />
      <Stitch f={f} r={r} color="var(--color-sunshine)" />
      <rect
        data-egw-lip=""
        x={4}
        y={bodyTop - 4}
        width={w - 8}
        height={lip}
        rx={lip / 2}
        fill="var(--color-sun)"
        stroke="var(--color-sun-deep)"
        strokeWidth="3"
      />
    </>
  );
}

function Plate({ w, h, chrome, grain }: Box) {
  const f = floor({ w, h, chrome });
  // The rim runs round the floor at an even width, corners included.
  const r = f.round + f.x - 4;
  return (
    <>
      <rect
        x={4}
        y={4}
        width={w - 8}
        height={h - 14}
        rx={r}
        fill="var(--color-cloud)"
        stroke="var(--felt-edge)"
        strokeWidth="2"
      />
      {grain ? (
        <rect
          x={4}
          y={4}
          width={w - 8}
          height={h - 14}
          rx={r}
          fill={`url(#${grain})`}
          style={GRAIN_STYLE}
        />
      ) : null}
      <rect
        x={f.x}
        y={f.y}
        width={f.w}
        height={f.h}
        rx={f.round}
        fill="var(--color-sky-light)"
        stroke="var(--color-sky)"
        strokeWidth="3"
      />
      <rect
        x={f.x}
        y={f.y}
        width={f.w}
        height={f.h}
        rx={f.round}
        data-egw-edge=""
        fill="none"
        stroke="var(--color-sea)"
        strokeWidth="2"
        strokeDasharray="2 9"
        strokeLinecap="round"
        opacity="0.8"
      />
    </>
  );
}

function Nest({ w, h, chrome }: Box) {
  const f = floor({ w, h, chrome });
  const r = f.round;
  // The rim runs round the floor at an even width, corners included.
  const left = 2;
  const top = 4;
  const rim = f.x - left;
  return (
    <>
      <rect
        x={left}
        y={top}
        width={w - 2 * left}
        height={h - 2 * top}
        rx={r + rim}
        fill="var(--color-wood)"
        stroke="var(--color-wood-deep)"
        strokeWidth="2"
      />
      {/* Twigs: two rows of strokes laid along the rim, in two shades. */}
      {(
        [
          ['var(--color-sand-deep)', '11 9', 0],
          ['var(--color-wood-deep)', '7 13', 10],
        ] as const
      ).map(([color, dash, offset]) => (
        <rect
          key={color}
          x={left + rim / 2}
          y={(top + f.y) / 2}
          width={w - 2 * left - rim}
          height={(f.y + f.h + h - top) / 2 - (top + f.y) / 2}
          rx={r + rim / 2}
          fill="none"
          stroke={color}
          strokeWidth={Math.min(3, rim / 3)}
          strokeDasharray={dash}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      ))}
      <rect
        x={f.x}
        y={f.y}
        width={f.w}
        height={f.h}
        rx={r}
        fill="var(--color-sand)"
        stroke="var(--color-wood-deep)"
        strokeWidth="2.5"
      />
      <Stitch f={f} r={r} color="var(--color-sand-deep)" />
    </>
  );
}

const CONTAINERS: Record<ContainerKind, (b: Box) => ReactElement> = {
  raft: Raft,
  basket: Basket,
  plate: Plate,
  nest: Nest,
};

/** A container drawn at `w` × `h` px. `ghost` draws only a dashed outline (the next raft's place). */
export function ContainerArt({
  kind,
  w,
  h,
  chrome,
  ghost = false,
}: {
  kind: ContainerKind;
  w: number;
  h: number;
  chrome?: ChromeEdges;
  ghost?: boolean;
}) {
  const Draw = CONTAINERS[kind];
  const grain = `ni-eg-grain${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg
      className="ni-egw__art"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      focusable="false"
      data-container={kind}
    >
      {ghost ? (
        <rect
          x={4}
          y={4}
          width={w - 8}
          height={h - 8}
          rx={26}
          fill="rgb(255 250 240 / 0.55)"
          stroke="var(--color-ink-soft)"
          strokeWidth="3"
          strokeDasharray="12 10"
          strokeLinecap="round"
        />
      ) : (
        <>
          <defs>
            <pattern id={grain} width={192} height={192} patternUnits="userSpaceOnUse">
              <image href={grainUrl} width={192} height={192} />
            </pattern>
          </defs>
          <Draw w={w} h={h} chrome={chrome} grain={grain} />
        </>
      )}
    </svg>
  );
}

/**
 * A felt piece for the add icon: its fill over its own deeper edge (3.5 units show: 2.52 px in the
 * 36 px text-mode button, 3.08 px at 44).
 */
const iconFelt = (fill: string, edge: string) =>
  ({
    fill: fill.startsWith('var(') ? fill : `var(--color-${fill})`,
    stroke: edge.startsWith('var(') ? edge : `var(--color-${edge})`,
    strokeWidth: 7,
    paintOrder: 'stroke',
  }) as const;

/**
 * Each container drawn for a 36–44 px icon (not the group's art shrunk): thick felt edges only, in
 * the fill and edge tokens of the container it adds to the scene (#36), so the button shows the
 * thing it adds.
 */
const ADD_CONTAINER: Record<ContainerKind, ReactElement> = {
  raft: (
    <>
      {[22, 30, 38].map((y) => (
        <rect
          key={y}
          x="3"
          y={y - 3.5}
          width="38"
          height="7"
          rx="3.5"
          {...iconFelt('wood', 'wood-deep')}
        />
      ))}
      <path d="M11 18v24M33 18v24" stroke="var(--color-sand-deep)" strokeWidth="3.5" />
    </>
  ),
  basket: (
    <>
      <path d="M11 24c0-10 6-15 11-15s11 5 11 15" stroke="var(--color-wood-deep)" strokeWidth="4" />
      <path
        d="M3 23h38l-4 17c-.6 2.6-2.4 4-5 4H12c-2.6 0-4.4-1.4-5-4Z"
        {...iconFelt('sunshine', 'sun-deep')}
      />
      <path d="M6 32h32" stroke="var(--color-sun-deep)" strokeWidth="3.5" />
    </>
  ),
  plate: (
    <>
      <ellipse cx="22" cy="32" rx="19" ry="11" {...iconFelt('cloud', 'var(--felt-edge)')} />
      <ellipse
        cx="22"
        cy="31"
        rx="11"
        ry="5.5"
        fill="var(--color-sky-light)"
        stroke="var(--color-sky)"
        strokeWidth="3.5"
      />
    </>
  ),
  nest: (
    <>
      <path d="M3 27c0 9.5 8.5 16 19 16s19-6.5 19-16Z" {...iconFelt('wood', 'wood-deep')} />
      <path
        d="M7 33c5 2.5 25 2.5 30 0M11 39.5c4 1.5 18 1.5 22 0"
        stroke="var(--color-sand-deep)"
        strokeWidth="3.5"
      />
      <path d="M3 27h38" stroke="var(--color-wood-deep)" strokeWidth="4" />
    </>
  ),
};

/** Where each container's drawing sits, so its ink (badge included) is centred in the icon. */
const ADD_ORIGIN_Y: Record<ContainerKind, number> = {
  raft: -1.96,
  basket: -0.45,
  plate: -1.21,
  nest: -1.21,
};

/**
 * The add button's icon (#36): the container, drawn for the icon's size, and the "add" sign children
 * know, a leaf-green felt badge with a cream plus, the same size and in the same top-right corner
 * on all four, wholly inside the picture box.
 */
export function AddIcon({ kind }: { kind: ContainerKind }) {
  return (
    <svg
      viewBox={`-0.35 ${ADD_ORIGIN_Y[kind]} 50 50`}
      width="100%"
      height="100%"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="translate(1 2)">{ADD_CONTAINER[kind]}</g>
      <circle cx="37" cy="12.5" r="8.5" {...iconFelt('leaf', 'leaf-dark')} />
      <path d="M37 8v9M32.5 12.5h9" stroke="var(--color-cloud)" strokeWidth="3.5" />
    </svg>
  );
}

/** "On each raft": one small container with a sprite on it (the task chip's picture). */
export function TaskIcon({ kind, sprite }: { kind: ContainerKind; sprite: SpriteId }) {
  const Draw = CONTAINERS[kind];
  return (
    <span className="ni-egw__taskart">
      <svg viewBox="0 0 96 76" width="100%" height="100%" aria-hidden="true" focusable="false">
        <Draw w={96} h={76} />
      </svg>
      <span className="ni-egw__taskartsprite">
        <ObjectSprite sprite={sprite} />
      </span>
    </span>
  );
}

/** The bottomless bucket the supply hands sprites out of when the total is the unknown. */
export function BucketArt() {
  return (
    <svg
      className="ni-egw__bucket"
      viewBox="0 0 120 100"
      width="100%"
      height="100%"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M22 34C22 6 98 6 98 34"
        stroke="var(--color-ink-soft)"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M14 36h92l-10 50a8 8 0 0 1-8 6H32a8 8 0 0 1-8-6Z"
        fill="var(--color-sea)"
        stroke="var(--color-sea-dark)"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M20 58h80" stroke="var(--color-sea-dark)" strokeWidth="3" opacity="0.45" />
      <ellipse
        cx="60"
        cy="36"
        rx="47"
        ry="9"
        fill="var(--color-sea-dark)"
        stroke="var(--color-sea-dark)"
        strokeWidth="3"
      />
      <path d="M28 66c2 8 4 14 7 18" stroke={HIGHLIGHT} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** A hand-drawn lasso ring around one group (demo `circle-group`). */
export function LassoArt({ w, h }: Box) {
  const x0 = 6;
  const y0 = 6;
  const x1 = w - 6;
  const y1 = h - 6;
  const mx = w / 2;
  const my = h / 2;
  // One wobbly loop that overshoots where it started, like a quick crayon circle.
  const d = [
    `M${mx - w * 0.12} ${y0 + 4}`,
    `C${x1 - w * 0.08} ${y0 - 2} ${x1 + 2} ${my - h * 0.3} ${x1 - 2} ${my}`,
    `S${mx + w * 0.2} ${y1 + 2} ${mx} ${y1 - 2}`,
    `S${x0 - 2} ${my + h * 0.25} ${x0 + 2} ${my}`,
    `S${mx - w * 0.2} ${y0 + 6} ${mx + w * 0.1} ${y0 + 10}`,
  ].join('');
  return (
    <svg
      className="ni-egw__lasso"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={d}
        pathLength={1}
        fill="none"
        stroke="var(--color-coral-deep)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
