import type { IslandDef } from '@number-island/shared';
import { type ReactNode, useMemo } from 'react';
import { feltPaint } from '../../tokens/tokens';
import { paint } from '../core/paint';
import { type StonePlacement, smoothPath } from './geometry';
import { RoadStoneMark, TenFlag } from './RoadStone';
import {
  beadLine,
  NEXT_HIT_RADIUS,
  type PlannedStone,
  planRoad,
  type RoadBead,
  type RoadPlan,
  type RoadSign,
  SIGN_NUMERAL,
} from './roadPlan';

export interface NumberedRoadProps {
  /** GameData `island.road`: stone n → plot. */
  road: IslandDef['road'];
  /** Stones 1…roadLength are laid (`road.extended` keeps the max, 02 §5.8 IslandState). */
  roadLength: number;
  /** The stone being counted aloud right now (05 §3: moving along the road counts aloud). */
  counting?: number | null;
  /** Show the next stone to lay (default true). */
  showNext?: boolean;
  /** Also show this many planned stones beyond the next one, as dashed outlines (default 0). */
  plannedAhead?: number;
  /** Only stones whose plot passes this test are drawn (for example, plots that are land). */
  onLand?: (s: StonePlacement) => boolean;
  /** A plan already made with planRoad (the island scene shares one with its ground detail). */
  plan?: RoadPlan;
  /** Drawn on the strip, under every stone and number. */
  onStrip?: ReactNode;
}

/**
 * The Numbered Road (05 §3), a linear board: a plain cream felt strip through the stones in order, one
 * stone for every number, each at its own spot. Where the road has room, a stone is a numbered
 * stone. Where stones crowd (`planRoad`), each is an evenly spaced bead, so the beads between two
 * numbers always match the numbers missing, and signposts carry stone 1, the tens and the
 * hundreds at the same numeral size. The next and counted stones are always full numbered stones:
 * among beads they stand just beside the road on a stem from an ink pin at their own place.
 */
export function NumberedRoad({
  road,
  roadLength,
  counting = null,
  showNext = true,
  plannedAhead = 0,
  onLand,
  plan: given,
  onStrip,
}: NumberedRoadProps) {
  const plan = useMemo(
    () => given ?? planRoad({ road, roadLength, counting, showNext, plannedAhead, onLand }),
    [given, road, roadLength, counting, showNext, plannedAhead, onLand],
  );
  if (plan.numbered.length === 0 && plan.beads.length === 0) return onStrip;
  const trail = plan.trail.length > 1 ? smoothPath(plan.trail) : '';
  const width = roadWidth(plan.scale);
  return (
    <g data-layer="road" data-road-length={roadLength}>
      {/* One plain cream felt strip: no stitch and nothing repeated beside the stones. */}
      {trail && roadLength > 1 ? (
        <path
          data-part="road-strip"
          d={trail}
          fill="none"
          stroke={feltPaint('road')}
          strokeWidth={width}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {onStrip}
      {plan.beads.map((b) => (b.pin ? <Pin key={b.n} bead={b} /> : <Bead key={b.n} bead={b} />))}
      {plan.numbered.map((s) => (
        <Stone key={s.n} stone={s} scale={plan.scale} />
      ))}
      {plan.signs.map((s) => (
        <Signpost key={`sign-${s.n}`} sign={s} />
      ))}
    </g>
  );
}

/** The road strip's drawn width for a plan's scale (roadFootprint keeps detail off it). */
export function roadWidth(scale: number): number {
  return 34 * scale;
}

/**
 * A numbered stone. One standing beside a crowded road (the next or counted stone among beads)
 * is joined to the pin at its own place by an ink stem.
 */
function Stone({ stone, scale }: { stone: PlannedStone; scale: number }) {
  const { n, x, y, state, callout } = stone;
  const start = callout?.points[0];
  const end = callout?.points[callout.points.length - 1];
  return (
    <g data-callout={callout ? n : undefined}>
      {callout && start && end ? (
        <path
          d={`M${start.x} ${start.y}L${end.x} ${end.y}`}
          stroke={paint('ink')}
          strokeWidth={callout.width}
          strokeLinecap="butt"
        />
      ) : null}
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <RoadStoneMark n={n} state={state} />
      </g>
    </g>
  );
}

/**
 * One stone as a bead, where the road is crowded. States differ by shape, not colour alone
 * (06 §7): laid is a solid little felt stone; planned is a dashed outline. Every bead is the same
 * (they are counted). (The next and counted stones are never beads: they stand beside the road as
 * full stones, see Stone.) A laid bead's edge is the stone edge (≥ 3:1 on sand and grass); a
 * planned bead's dashes are ink.
 */
function Bead({ bead }: { bead: RoadBead }) {
  const { n, x, y, r, state } = bead;
  const planned = state === 'planned';
  const line = beadLine(r);
  return (
    <g
      transform={`translate(${x} ${y})`}
      data-stone={n}
      data-state={state}
      data-bead="true"
      data-ten={n % 10 === 0 ? 'true' : undefined}
    >
      <circle
        cx={0}
        cy={0}
        r={r}
        fill={paint(planned ? 'sand' : 'pebble-deep')}
        stroke={planned ? paint('ink-soft') : feltPaint('stone-edge')}
        strokeWidth={line}
        strokeDasharray={planned ? `${Math.max(1, r * 0.6)} ${Math.max(0.8, r * 0.5)}` : undefined}
      />
    </g>
  );
}

/**
 * The pin at the next or counted stone's own place on a crowded road, where its stem starts: a
 * solid ink dot the size of a bead, so the count along the road stays true.
 */
function Pin({ bead }: { bead: RoadBead }) {
  return (
    <circle
      data-spot={bead.n}
      data-state={bead.state}
      cx={bead.x}
      cy={bead.y}
      r={bead.r}
      fill={paint('ink')}
    />
  );
}

/**
 * A numbered signpost by its bead (stone 1, a ten or a hundred among beads): an ink post from the
 * bead to a plaque with the numeral, at the same size as a numbered stone's.
 */
function Signpost({ sign }: { sign: RoadSign }) {
  const { n, x, y, w, h, anchor, state, points, postWidth } = sign;
  const counting = state === 'counting';
  const next = state === 'next';
  // The post runs from its bead's edge to the plaque, as wide as the road's density allows.
  const start = points[0] ?? anchor;
  const end = points[points.length - 1] ?? { x, y };
  return (
    <g data-sign={n} data-state={state}>
      <path
        d={`M${start.x} ${start.y}L${end.x} ${end.y}`}
        stroke={paint('ink')}
        strokeWidth={postWidth}
        strokeLinecap="butt"
      />
      {/* A ten flies the stone's leaf flag, a hundred its coral flag with a dot (as on the stones),
          its pole tucked behind the plaque's top right corner. */}
      {n % 10 === 0 ? (
        <TenFlag x={x + w / 2 - 8} y={y - h / 2 + 2} hundred={n % 100 === 0} />
      ) : null}
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={10}
        fill={paint(counting ? 'sunshine-light' : 'paper')}
        stroke={counting || next ? paint('ink') : feltPaint('stone-edge')}
        strokeWidth={counting ? 4 : 2.5}
        strokeDasharray={next ? '7 5' : undefined}
      />
      <text
        x={x}
        y={y + SIGN_NUMERAL * 0.36}
        textAnchor="middle"
        fontSize={SIGN_NUMERAL}
        fontWeight={800}
        fill={paint('ink')}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {n}
      </text>
    </g>
  );
}

/**
 * The next stone's tap target: an invisible disc at least 80 CSS px across however large the map
 * is drawn (06 §4; `radius` from nextHitRadius), drawn above everything that stands on the
 * island, so a building beside the road never takes the tap. Art stays presentational: the map
 * screen listens for pointer events on the scene and treats a target with `data-hit="next"` as
 * the next stone, next to its own accessible control.
 */
export function NextStoneHit({
  plan,
  radius = NEXT_HIT_RADIUS,
}: {
  plan: RoadPlan;
  radius?: number;
}) {
  if (!plan.next) return null;
  return (
    <circle
      data-hit="next"
      cx={plan.next.x}
      cy={plan.next.y}
      r={radius}
      fill="transparent"
      pointerEvents="all"
    />
  );
}
