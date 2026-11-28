import type { PaletteColor } from '../../tokens/tokens';
import { OUTLINE_OF, paint } from '../core/paint';
import { COIN_KIND_OF, CoinBody } from '../../widgets/kit/CoinArt';
import { Shine } from './parts';
import {
  COIN_LOOK,
  type CoinValue,
  clockHour,
  fractionParts,
  type PaletteFills,
  PEBBLE_MARK,
} from './pebbling';

/**
 * What the family Pebblings carry instead of a ten-frame (05 §5), each drawn centred on (0, 0):
 * the Half-Crab's fraction shell, the Clockfish's face and the Coin Clam's coin. As with pebbles,
 * filled and empty differ by shape and outline, never by colour alone (06 §7).
 */

function polar(r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return [
    Math.round(r * Math.cos(a) * 100) / 100,
    Math.round(r * Math.sin(a) * 100) / 100,
  ] as const;
}

/** The Half-Crab's round shell: `parts` equal wedges from 12 o'clock, `filled` of them filled. */
export function FractionShell({
  value,
  c,
  r = 50,
}: {
  value: number;
  c: PaletteFills;
  r?: number;
}) {
  const { parts, filled } = fractionParts(value);
  const step = 360 / parts;
  return (
    <g data-part="fraction" data-parts={parts} data-filled={filled}>
      <circle r={r} fill={paint(c.belly)} stroke={paint(c.deep)} strokeWidth={3} />
      {Array.from({ length: parts }, (_, i) => {
        const [x0, y0] = polar(r - 5, i * step);
        const [x1, y1] = polar(r - 5, (i + 1) * step);
        const large = step > 180 ? 1 : 0;
        const lit = i < filled;
        // One part (a whole, or nothing) is the full disc: no wedge edge, no divider.
        const d =
          parts === 1
            ? `M${-(r - 5)} 0A${r - 5} ${r - 5} 0 1 1 ${r - 5} 0A${r - 5} ${r - 5} 0 1 1 ${-(r - 5)} 0Z`
            : `M0 0L${x0} ${y0}A${r - 5} ${r - 5} 0 ${large} 1 ${x1} ${y1}Z`;
        return (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: wedges are positional
            key={i}
            data-fraction={lit ? 'filled' : 'empty'}
            d={d}
            fill={lit ? paint(PEBBLE_MARK.lit) : 'none'}
            stroke={paint(lit ? PEBBLE_MARK.litEdge : PEBBLE_MARK.empty)}
            strokeWidth={lit ? 2 : 2.5}
            strokeLinejoin="round"
            strokeDasharray={lit ? undefined : '6 5'}
          />
        );
      })}
      {/* Two-tone spokes between every part: a dark line that shows on the light shell bed, with a
          light core that shows between two filled (dark) parts, so the equal parts always read. */}
      {Array.from({ length: parts > 1 ? parts : 0 }, (_, i) => {
        const [x, y] = polar(r - 5, i * step);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: spokes are positional
          <g key={`s${i}`} data-part="spoke">
            <path
              d={`M0 0L${x} ${y}`}
              stroke={paint(PEBBLE_MARK.empty)}
              strokeWidth={4.5}
              strokeLinecap="round"
            />
            <path
              d={`M0 0L${x} ${y}`}
              stroke={paint(PEBBLE_MARK.spokeCore)}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          </g>
        );
      })}
      <circle r={4} fill={paint(PEBBLE_MARK.empty)} />
      <Shine x={0} y={0} rx={r - 6} opacity={0.3} />
    </g>
  );
}

/** The Clockfish's face: 12 ticks, a short thick hour hand at `hour` and the long minute hand at 12. */
export function ClockFace({ hour, r = 50 }: { hour: number; r?: number }) {
  const h = clockHour(hour);
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const major = i % 3 === 0;
    const [x0, y0] = polar(r - (major ? 13 : 10), i * 30);
    const [x1, y1] = polar(r - 6, i * 30);
    return { d: `M${x0} ${y0}L${x1} ${y1}`, major, i };
  });
  const [hx, hy] = polar(r * 0.5, h * 30);
  const [mx, my] = polar(r * 0.76, 0);
  return (
    <g data-part="clock" data-hour={h}>
      <circle r={r} fill={paint('paper')} stroke={paint('ink-soft')} strokeWidth={3.5} />
      <circle r={r - 3.5} fill="none" stroke={paint('sand-deep')} strokeWidth={2} opacity={0.6} />
      {ticks.map((t) => (
        <path
          key={t.i}
          d={t.d}
          stroke={paint(t.major ? 'ink' : 'ink-soft')}
          strokeWidth={t.major ? 4 : 2.5}
          strokeLinecap="round"
        />
      ))}
      <path
        data-hand="minute"
        d={`M0 0L${mx} ${my}`}
        stroke={paint('ink')}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <path
        data-hand="hour"
        d={`M0 0L${hx} ${hy}`}
        stroke={paint('ink')}
        strokeWidth={7.5}
        strokeLinecap="round"
      />
      <circle r={5} fill={paint('coral')} stroke={paint('ink')} strokeWidth={2} />
      <Shine x={0} y={0} rx={r - 4} opacity={0.35} />
    </g>
  );
}

/**
 * A coin. Its value shows by size (the dime is the smallest, the quarter the largest), metal and rim:
 * reeded (ridged) for 10 and 25, smooth for 1 and 5. `showValue` adds the value as an ink numeral
 * on the light face (≥ 4.5:1, contrast.ts).
 */
export function Coin({ value, showValue = false }: { value: CoinValue; showValue?: boolean }) {
  const look = COIN_LOOK[value];
  // The app's one coin look (felt slice 6): the money widgets' felt coin, its disc lifted a little.
  return (
    <g data-part="coin" data-value={value} data-rim={look.rim} className="ni-coin-art">
      <CoinBody kind={COIN_KIND_OF[value]} detailed value={showValue ? value : undefined} />
    </g>
  );
}
