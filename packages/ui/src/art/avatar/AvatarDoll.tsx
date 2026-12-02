import { type AvatarSpec, type ResolvedAvatar, resolveAvatar } from '@number-island/shared';
import { useId } from 'react';
import grainUrl from '../../tokens/felt-grain.webp';
import { Arms, Bottom, BottomOver, Legs, Neck, Shoes, Top } from './body';
import { BackAccessory, Glasses, Hat, HeadAccessory, hatCovers, NeckAccessory } from './extras';
import { BRIM_Y, Ears, type Expression, Face, Head, NECK } from './face';
import { hairPaint, hairStyle } from './hair';
import { type AvatarTier, Doll, PuffDef } from './kit';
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

/** The head group's even scale about the neck. */
export const HEAD_SCALE = 1.2;

function DollPass({
  look,
  skin,
  expression,
  motion,
}: {
  look: ResolvedAvatar;
  skin: SkinFelt;
  expression: Expression;
  motion: boolean;
}) {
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
            <rect x={-40} y={BRIM_Y - 2} width={280} height={300} />
          </clipPath>
        </defs>
      ) : null}
      <g transform={tilt}>
        <g data-layer="hair-back" data-option={look.hairStyle} clipPath={clip}>
          {style.back?.(paint)}
        </g>
      </g>
      <BackAccessory id={look.accessory} />
      <Legs skin={skin} />
      <Shoes id={look.shoes} color={look.shoesColor} skin={skin} />
      <Bottom id={look.bottom} color={look.bottomColor} />
      <Top id={look.top} color={look.topColor} />
      <BottomOver id={look.bottom} color={look.bottomColor} />
      <Arms skin={skin} top={look.top} color={look.topColor} />
      <Neck skin={skin} top={look.top} color={look.topColor} />
      <NeckAccessory id={look.accessory} />
      <g transform={tilt}>
        <Ears skin={skin} />
        <Head skin={skin} shape={look.faceShape} />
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
        <g data-layer="hair-front" data-option={look.hairStyle} clipPath={clip}>
          {style.front(paint)}
        </g>
        <Glasses id={look.glasses} />
        <HeadAccessory id={look.accessory} hat={look.hat} />
        <Hat id={look.hat} hairClass={style.cls} color={look.shoesColor} />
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
}: DollProps & { puff?: string | null }) {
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
            <DollPass look={look} skin={skin} expression={expression} motion={false} />
          </g>
        </Doll.Provider>
        <Doll.Provider value={{ edge: false, tier, grain, puff, edgeW }}>
          <g data-pass="fill">
            <DollPass look={look} skin={skin} expression={expression} motion={motion} />
          </g>
        </Doll.Provider>
      </g>
    </g>
  );
}

export type AvatarFraming = 'full' | 'bust';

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
        <g transform="translate(34 23) scale(0.66)">
          <DollArt
            look={look}
            expression={expression}
            tier={tier}
            motion={motion}
            grain={grain}
            puff={puff}
          />
        </g>
      ) : (
        <g clipPath={`url(#c${id})`}>
          <g transform="translate(0 18)">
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
      )}
      {children}
    </svg>
  );
}
