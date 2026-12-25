import { type AvatarSpec, type ResolvedAvatar, resolveAvatar } from '@number-island/shared';
import { useId } from 'react';
import grainUrl from '../../tokens/felt-grain.webp';
import { Arms, Bottom, BottomOver, Legs, Neck, Shoes, Top } from './body';
import { BackAccessory, Glasses, HeadAccessory, NeckAccessory } from './extras';
import { Ears, type Expression, Face, Head, NECK } from './face';
import { hairPaint, hairStyle } from './hair';
import { Hat, hairUnderHat, hatCovers, hatOutline } from './hats';
import { type AvatarTier, Doll, PuffDef, useDoll } from './kit';
import { SKIN, type SkinFelt } from './palette';

/*
 * The child's felt doll (05 §9, issue #19): layered SVG, drawn in this order:
 *
 *   hair back · legs · shoes · bottom · top · arms · neck · neck accessory · ears · head · face ·
 *   hair front · glasses · hat
 *
 * The head group (ears to hat, with the hair's back part) turns a little for an expression. The
 * whole doll is drawn twice, an edge pass under the fill pass (kit.tsx). Coordinates are doll
 * units: 200 wide, the feet at y 248.
 */

export interface DollProps {
  look: ResolvedAvatar;
  expression?: Expression;
  tier?: AvatarTier;
  /** Idle animation (blink, bob); off under reduced motion through the theme tokens. */
  motion?: boolean;
  grain?: string | null;
}

const TILT: Readonly<Record<Expression, number>> = { happy: 0, proud: -4, curious: 6, oops: -3 };

const SM_LIFT: Readonly<Record<string, string>> = { s11: 's10', s12: 's11' };

/**
 * The doll's layers by name. A picture of one piece (the Character Creator's tiles: the hair
 * alone, a hat alone) draws only some of them; the whole doll draws all of them.
 */
export type DollPart =
  | 'hairBack'
  | 'cape'
  | 'legs'
  | 'shoes'
  | 'bottom'
  | 'top'
  | 'arms'
  | 'neck'
  | 'neckAccessory'
  | 'ears'
  | 'head'
  | 'face'
  | 'hairFront'
  | 'glasses'
  | 'bow'
  | 'hat';

/** The head group's even scale about the neck. */
export const HEAD_SCALE = 1.2;

function DollPass({
  look,
  skin,
  expression,
  motion,
  parts,
}: {
  look: ResolvedAvatar;
  skin: SkinFelt;
  expression: Expression;
  motion: boolean;
  parts: ReadonlySet<DollPart> | null;
}) {
  const { edge, edgeW } = useDoll();
  const on = (part: DollPart) => parts === null || parts.has(part);
  const style = hairStyle(look.hairStyle);
  const paint = hairPaint(look.hairColor, look.topColor, skin);
  const hatted = hatCovers(look.hat);
  const clipId = useId().replace(/[^a-zA-Z0-9]/g, '');
  // The head is drawn larger than the body (a stuffed doll's big head, about half its height),
  // scaled evenly about the neck, never stretched.
  const tilt = `rotate(${TILT[expression]} ${NECK.x} ${NECK.y}) translate(${NECK.x} ${NECK.y}) scale(${HEAD_SCALE}) translate(${-NECK.x} ${-NECK.y})`;
  const clip = hatted ? `url(#brim${clipId})` : undefined;
  return (
    <g>
      {hatted ? (
        <defs>
          <clipPath id={`brim${clipId}`}>
            <path d={hairUnderHat(look.hat, style.cls, edge ? edgeW : 0)} />
          </clipPath>
        </defs>
      ) : null}
      <g transform={tilt}>
        {on('hairBack') ? (
          <g data-layer="hair-back" data-option={look.hairStyle} clipPath={clip}>
            {style.back?.(paint)}
          </g>
        ) : null}
      </g>
      {on('cape') ? <BackAccessory id={look.accessory} /> : null}
      {on('legs') ? <Legs skin={skin} /> : null}
      {on('shoes') ? <Shoes id={look.shoes} color={look.shoesColor} skin={skin} /> : null}
      {on('bottom') ? <Bottom id={look.bottom} color={look.bottomColor} /> : null}
      {on('top') ? <Top id={look.top} color={look.topColor} /> : null}
      {on('bottom') ? <BottomOver id={look.bottom} color={look.bottomColor} /> : null}
      {on('arms') ? <Arms skin={skin} top={look.top} color={look.topColor} /> : null}
      {on('neck') ? <Neck skin={skin} top={look.top} color={look.topColor} /> : null}
      {on('neckAccessory') ? <NeckAccessory id={look.accessory} /> : null}
      <g transform={tilt}>
        {on('ears') ? <Ears skin={skin} /> : null}
        {on('head') ? <Head skin={skin} shape={look.faceShape} /> : null}
        {on('face') ? (
          <Face
            skin={skin}
            eyeShape={look.eyeShape}
            eyeColor={look.eyeColor}
            eyebrows={look.eyebrows}
            hairColor={look.hairColor}
            freckles={look.freckles}
            beautyMark={look.beautyMark}
            expression={expression}
            blink={motion}
          />
        ) : null}
        {on('hairFront') ? (
          <g data-layer="hair-front" data-option={look.hairStyle} clipPath={clip}>
            {style.front(paint)}
          </g>
        ) : null}
        {on('glasses') ? <Glasses id={look.glasses} /> : null}
        {on('bow') ? <HeadAccessory id={look.accessory} hat={look.hat} /> : null}
        {on('hat') ? <Hat id={look.hat} hairClass={style.cls} color={look.shoesColor} /> : null}
      </g>
    </g>
  );
}

/** The doll in doll units, both passes, with its one CSS lift. */
export function DollArt({
  look,
  expression = 'happy',
  tier = 'lg',
  motion = false,
  grain = null,
  puff = null,
  parts = null,
}: DollProps & { puff?: string | null; parts?: ReadonlySet<DollPart> | null }) {
  // At the small tier (under 48 px) the two deepest tones draw one step lighter, so a 20 px face
  // still shows its beads and cheeks (owner, look check 2); everywhere else the chosen tone.
  const tone = tier === 'sm' ? (SM_LIFT[look.skinTone] ?? look.skinTone) : look.skinTone;
  const skin = SKIN[tone] ?? (SKIN.s06 as SkinFelt);
  const edgeW = tier === 'sm' ? 2.4 : tier === 'md' ? 1.8 : 1.4;
  return (
    <g className="ni-av-lift" data-avatar-tier={tier}>
      <g className={motion ? 'motion-loop ni-av-bob' : undefined}>
        <Doll.Provider value={{ edge: true, tier, grain, puff, edgeW }}>
          <g data-pass="edge">
            <DollPass
              look={look}
              skin={skin}
              expression={expression}
              motion={false}
              parts={parts}
            />
          </g>
        </Doll.Provider>
        <Doll.Provider value={{ edge: false, tier, grain, puff, edgeW }}>
          <g data-pass="fill">
            <DollPass
              look={look}
              skin={skin}
              expression={expression}
              motion={motion}
              parts={parts}
            />
          </g>
        </Doll.Provider>
      </g>
    </g>
  );
}

export type AvatarFraming = 'full' | 'bust';

/**
 * How a framing makes room for a hat: the ring it keeps the hat inside, where its drawing puts the
 * doll (offset, scale), how far down it may first move the doll, and the point it then zooms out
 * about. The whole doll stands on its feet, and its ring leaves room for the idle bob and the felt
 * edge; the bust may sink until the chin is near the ring.
 */
const FIT = {
  full: { r: 80, x: 34, y: 23, scale: 0.66, drop: 0, pivot: { x: 100, y: 186 } },
  bust: { r: 77, x: 0, y: 18, scale: 1, drop: 14, pivot: { x: 100, y: 140 } },
} as const;

/**
 * The move and zoom that keep every point of the hat's outline inside the framing's ring, so a hat
 * keeps its height and still shows whole at every size. Without a hat, or with one that fits,
 * nothing moves.
 */
export function hatFit(look: ResolvedAvatar, framing: AvatarFraming): { dy: number; s: number } {
  const { r, x: ox, y: oy, scale, drop, pivot } = FIT[framing];
  const points = hatOutline(look.hat, hairStyle(look.hairStyle).cls).map(([x, y]) => [
    ox + scale * (NECK.x + HEAD_SCALE * (x - NECK.x)) - pivot.x,
    oy + scale * (NECK.y + HEAD_SCALE * (y - NECK.y)) - pivot.y,
  ]);
  let dy = 0;
  for (;;) {
    let s = 1;
    for (const [px = 0, py = 0] of points) {
      // |pivot + (0, dy) + s·p − centre| = r, with centre (100, 100): a quadratic in s.
      const cy = pivot.y + dy - 100;
      const a = px * px + py * py;
      const b = 2 * cy * py;
      const c = cy * cy - r * r;
      if (a + b + c > 0) s = Math.min(s, (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a));
    }
    if (s >= 1 || dy >= drop) return { dy, s };
    dy += 1;
  }
}

function hatTransform(look: ResolvedAvatar, framing: AvatarFraming): string | undefined {
  const { dy, s } = hatFit(look, framing);
  if (dy === 0 && s >= 1) return undefined;
  const { x, y } = FIT[framing].pivot;
  return `translate(${x} ${y + dy}) scale(${s.toFixed(3)}) translate(${-x} ${-y})`;
}

export interface AvatarArtProps {
  /** A stored spec (any age: unknown ids draw as the category's fallback). */
  avatar: Partial<Record<keyof AvatarSpec, unknown>>;
  framing: AvatarFraming;
  tier: AvatarTier;
  expression?: Expression;
  motion?: boolean;
  /** The child's colour (the disc's ring) and its deep thread. */
  ring: string;
  className?: string;
  /** Drawn over the doll inside the same svg (the letter badge). */
  children?: React.ReactNode;
}

const INNER = '#f6eedb';
const THREAD = '#fbf6ea';

/**
 * The avatar as the game shows it: the child's colour disc with a cream felt inner, and the doll
 * in it, whole (`full`, 96 px and up) or as a bust (a crop of the same drawing, below 96 px).
 */
export function AvatarArt({
  avatar,
  framing,
  tier,
  expression = 'happy',
  motion = false,
  ring,
  className,
  children,
}: AvatarArtProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const look = resolveAvatar(avatar);
  const grain = tier === 'sm' ? null : `g${id}`;
  const puff = tier === 'sm' ? null : `p${id}`;
  const full = framing === 'full';
  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      aria-hidden="true"
      focusable="false"
      data-avatar={framing}
    >
      <defs>
        {grain ? (
          <pattern id={grain} width={120} height={120} patternUnits="userSpaceOnUse">
            <image href={grainUrl} width={120} height={120} />
          </pattern>
        ) : null}
        {puff ? <PuffDef id={puff} /> : null}
        <clipPath id={`c${id}`}>
          <circle cx={100} cy={100} r={full ? 84 : 80} />
        </clipPath>
      </defs>
      <circle cx={100} cy={100} r={full ? 92 : 92} fill={ring} data-part="ring" />
      {tier === 'sm' ? null : (
        <circle
          cx={100}
          cy={100}
          r={full ? 88 : 86}
          fill="none"
          stroke={THREAD}
          strokeWidth={3}
          strokeDasharray="9 6.5"
          strokeLinecap="round"
        />
      )}
      <circle cx={100} cy={100} r={full ? 84 : 80} fill={INNER} />
      {full ? (
        <g transform={hatTransform(look, 'full')}>
          <g transform={`translate(${FIT.full.x} ${FIT.full.y}) scale(${FIT.full.scale})`}>
            <DollArt
              look={look}
              expression={expression}
              tier={tier}
              motion={motion}
              grain={grain}
              puff={puff}
            />
          </g>
        </g>
      ) : (
        <g clipPath={`url(#c${id})`}>
          <g transform={hatTransform(look, 'bust')}>
            <g transform={`translate(${FIT.bust.x} ${FIT.bust.y})`}>
              <DollArt
                look={look}
                expression={expression}
                tier={tier}
                motion={motion}
                grain={grain}
                puff={puff}
              />
            </g>
          </g>
        </g>
      )}
      {children}
    </svg>
  );
}
