import type { Lighting } from '../../tokens/tokens';
import { feltPaint } from '../../tokens/tokens';
import { Grain, Stitch } from '../core/felt';
import { paint } from '../core/paint';
import { SCENE_BLEED } from './geometry';

export interface SkyProps {
  width: number;
  /** y of the horizon (the sky fills 0…horizon). */
  horizon: number;
  lighting: Lighting;
  /** The scene's grain pattern id (core/felt), if the sky is grained. */
  grain?: string;
}

interface CloudSpec {
  x: number;
  y: number;
  s: number;
  slow?: boolean;
}

const CLOUDS: readonly CloudSpec[] = [
  { x: 0.12, y: 0.36, s: 1 },
  { x: 0.47, y: 0.22, s: 0.72, slow: true },
  { x: 0.78, y: 0.42, s: 0.88 },
];

/** The cloud bank's scallops along the horizon: radius and how far their tops rise. */
const BANK = { r: 34, rise: 22 } as const;

/** The cloud bank on the horizon: a felt strip with a scalloped top (scene units). */
export function cloudBankPath(width: number, horizon: number, inset = 0): string {
  const { r, rise } = BANK;
  const top = horizon - rise + inset;
  const from = -SCENE_BLEED;
  const to = width + SCENE_BLEED;
  let d = `M${from} ${horizon + 2}V${top + r * 0.4}`;
  for (let x = from; x < to; x += r * 2) {
    d += `A${r - inset} ${r * 0.62 - inset} 0 0 1 ${x + r * 2} ${top + r * 0.4}`;
  }
  return `${d}V${horizon + 2}Z`;
}

/** The scallops' top edge only, inset, for the stitch that follows it. */
function bankStitchPath(width: number, horizon: number): string {
  const { r, rise } = BANK;
  const inset = 6;
  const y = horizon - rise + r * 0.4 + inset;
  let d = `M${-SCENE_BLEED} ${y}`;
  for (let x = -SCENE_BLEED; x < width + SCENE_BLEED; x += r * 2) {
    d += `A${r - inset} ${r * 0.62 - inset} 0 0 1 ${x + r * 2} ${y}`;
  }
  return d;
}

/**
 * The sky band above the horizon, in felt (05 §11, slice 5): a soft blue felt sky, a felt sun,
 * a few drifting felt clouds with an inset stitch, and a scalloped cloud bank sitting on the
 * horizon with a running stitch along its scallops. No outlines. At sunset the theme warms the
 * felt colours, and the sun is larger.
 */
export function Sky({ width, horizon, lighting, grain }: SkyProps) {
  const sunset = lighting === 'sunset';
  const sky = `M${-SCENE_BLEED} ${-SCENE_BLEED}H${width + SCENE_BLEED}V${horizon}H${-SCENE_BLEED}Z`;
  // The sun (with its halo, 1.42 r) stays wholly in the sky above the cloud bank at every
  // viewport: never half behind the bank's scallops.
  const sun = sunset ? { cx: width * 0.68, cy: 18, r: 44 } : { cx: width * 0.86, cy: 40, r: 28 };
  return (
    <g data-layer="sky">
      {/* Bleeds far past the scene (a full-screen map shows it around the scene). */}
      <path d={sky} fill={feltPaint('sky')} />
      {grain ? <Grain d={sky} id={grain} /> : null}
      <g data-part="sun">
        <circle cx={sun.cx} cy={sun.cy} r={sun.r * 1.42} fill={paint('sunshine-light')} />
        <circle cx={sun.cx} cy={sun.cy} r={sun.r} fill={paint(sunset ? 'sun' : 'sunshine')} />
        <Stitch
          d={`M${sun.cx - sun.r * 0.72} ${sun.cy}a${sun.r * 0.72} ${sun.r * 0.72} 0 1 0 ${sun.r * 1.44} 0a${sun.r * 0.72} ${sun.r * 0.72} 0 1 0 ${-sun.r * 1.44} 0`}
          color={paint('sunshine-light')}
          fine
        />
      </g>
      {CLOUDS.map((c) => (
        <g
          key={`${c.x}-${c.y}`}
          transform={`translate(${c.x * width} ${c.y * horizon}) scale(${c.s})`}
        >
          <g className={`motion-loop art-loop ${c.slow ? 'art-drift-back' : 'art-drift'}`}>
            <Cloud />
          </g>
        </g>
      ))}
      <path
        data-part="cloud-bank"
        d={cloudBankPath(width, horizon)}
        fill={feltPaint('cloud-bank')}
      />
      <Stitch d={bankStitchPath(width, horizon)} color={feltPaint('sky')} />
    </g>
  );
}

const CLOUD =
  'M-62 14 Q-66 -8 -42 -10 Q-38 -34 -12 -30 Q2 -48 26 -34 Q50 -36 52 -12 Q72 -8 66 14 Z';

/** A flat, puffy felt cloud with a flat base and an inset running stitch; no outline. */
export function Cloud() {
  return (
    <g>
      <path d={CLOUD} fill={paint('cloud')} />
      <g transform="translate(2 0) scale(0.8)">
        <Stitch d={CLOUD} color={feltPaint('sky')} fine />
      </g>
    </g>
  );
}
