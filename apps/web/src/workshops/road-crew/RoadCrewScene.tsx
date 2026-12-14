// What Road Crew draws around the shared workshop screen (05 §4 W1, rules 2, 3 and 6), without
// the runner or the store: a stretch of the island's road being laid, by day (margins only), the
// places for the stones the request will make, and the stone that flies from a right answer into
// its place.
//
// The footer keeps the pier's height (28 px), so the widget's room is exactly the pier's. Across
// it runs the island's cream felt road, the screen's width. On the road: the request's progress
// beads, small, on the left, and on the right one place per unit of the request's reward (what the
// request card promised), each a dashed stone edge: empty, a stone goes here. Each rise of the
// runner's `materialEarned` sets the next stone at once (`../play/tray`); a right answer once
// every stone is set makes the row hop; a wrong first try makes the next empty place wobble. The
// places still empty at the end are stones not made. The stones hang over the footer into the
// 12 px gap above and the frame's foot below, on the road.

import { useNarrationText } from '@number-island/ui';
import { Beads, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, trayLabelKey, useTrayTally } from '../play/tray';
import './road.css';

// ---------------------------------------------------------------- a stone

/** The island's road stone, without its number (RoadStoneMark's felt pebble at one digit). */
const STONE =
  'M-26 0C-26 -22 -9 -21 0 -20C12 -19 26 -16 26 0C26 17 10 21 0 20C-12 20 -26 16 -26 0Z';

/**
 * A set stone's felt: a shade darker than the island's pebble (#e6ddcb is 1.17:1 on the road),
 * so a set stone differs from an empty place in fill as well as in edge: 1.6:1 on the road
 * (#f6eedb). The fit check asserts at least 1.5:1. Its stone edge stays 6.1:1 on the road.
 */
export const STONE_FACE = '#cbbda2';

/**
 * A felt road stone as the island draws it (a felt pebble on its darker side, the stone edge),
 * or its empty place: the same outline, dashed. 56 × 49 units.
 */
export function FeltStone({ set = true, width = 44 }: { set?: boolean; width?: number }) {
  return (
    <svg
      width={width}
      height={(width * 49) / 56}
      viewBox="-28 -22 56 49"
      overflow="visible"
      aria-hidden="true"
      data-stone-piece={set ? 'set' : 'empty'}
    >
      {set ? (
        <>
          <path d={STONE} transform="translate(0 5)" fill="#62574a" />
          <path
            d={STONE}
            fill={STONE_FACE}
            stroke="#62574a"
            strokeWidth="3"
            strokeLinejoin="round"
            data-part="stone-face"
          />
          <path
            d="M-17 0C-17 -12 -6 -13 0 -13C8 -13 17 -10 17 0C17 10 7 13 0 13C-8 13 -17 10 -17 0Z"
            fill="none"
            stroke="#a0937c"
            strokeWidth="1.4"
            strokeDasharray="3 2.5"
          />
        </>
      ) : (
        <path
          d={STONE}
          transform="translate(0 2.5)"
          fill="none"
          stroke="#62574a"
          strokeWidth="2.5"
          strokeDasharray="7 6"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- the ground

/** A felt grass tuft: three blades, rooted at its foot. */
function Tuft({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="22"
      viewBox="0 0 20 22"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path
        d="M4 22C4 15 2 10 0 6C5 9 7 14 8 22ZM9 22C9 13 9 6 11 0C13 7 13 14 12 22ZM13 22C14 15 16 11 20 8C18 13 17 17 17 22Z"
        fill="#7f9c78"
        stroke="#4a6649"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The road site's felt things where nothing is read or tapped: the road across the foot, tufts at its sides. */
function RoadScenery() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="ni-road__way absolute inset-x-0 bottom-1 -z-1 h-12" data-part="road-way" />
      {/* In the side margins, on the grass above the road. */}
      <div className="absolute bottom-[3.25rem] left-0.5 -z-1" data-part="road-tufts">
        <Tuft />
      </div>
      <div className="absolute right-0.5 bottom-[3.25rem] -z-1" data-part="road-tufts">
        <Tuft flip />
      </div>
    </div>
  );
}

export const roadGround: PlayGround = {
  frame: 'ni-road',
  strip: 'ni-road__grass',
  scenery: <RoadScenery />,
};

// ---------------------------------------------------------------- the stones (the tray)

/**
 * The request's places for stones, one per unit of its reward: the set ones are the stones made.
 * A wrong first try makes the next empty place wobble once; a right answer with every stone
 * already set makes the row hop.
 */
export function StoneTray({
  total,
  made,
  wobble = false,
  wobbleKey,
  hop = false,
}: {
  total: number;
  made: number;
  wobble?: boolean;
  wobbleKey?: string | number;
  hop?: boolean;
}) {
  const label = useNarrationText()(trayLabelKey('ui.roadcrew.tray', made), { n: made });
  const count = Math.max(total, made);
  return (
    <div
      role="img"
      aria-label={label}
      className="relative -my-2.5 flex h-12 items-center gap-1.5"
      data-testid="road-crew-tray"
      data-made={made}
      data-total={count}
      data-hop={hop ? 'true' : undefined}
    >
      {Array.from({ length: count }, (_, i) => {
        const wobbles = wobble && i === made;
        return (
          <span
            key={wobbles ? `w${wobbleKey}` : i}
            className="ni-road-slot relative flex-none"
            style={{ '--i': i } as React.CSSProperties}
            data-road-slot={i}
            data-set={i < made ? 'true' : undefined}
            data-newest={i === made - 1 ? 'true' : undefined}
            data-wobble={wobbles ? 'true' : undefined}
          >
            <FeltStone set={i < made} />
          </span>
        );
      })}
    </div>
  );
}

/** The footer of a Road Crew task, on the road: the request's beads, small, on the left; its stones on the right. */
export function RoadCrewBottom({
  done,
  total,
  reward,
  tally,
  moment,
}: {
  done: number;
  total: number;
  /** Places for stones: the request's reward units. */
  reward: number;
  tally: TrayTally;
  moment: Pick<SceneMoment, 'key' | 'cue'>;
}) {
  const { lit, glow } = useTrayTally(tally);
  return (
    <div className="flex w-full items-center justify-between gap-4 px-12">
      <div className="ni-road-beads flex min-w-0">
        <Beads done={done} total={total} />
      </div>
      <StoneTray
        total={reward}
        made={lit}
        wobble={moment.cue?.kind === 'again'}
        wobbleKey={moment.key}
        hop={trayCheers(glow, moment)}
      />
    </div>
  );
}

/**
 * Over the workshop area (`../play/tray`): when `materialEarned` rises (a right answer), the next
 * stone is set at once and a stone flies into its place from the middle of the widget (700 ms).
 * A right answer with every stone set makes the row hop while that answer's feedback shows.
 * Reduced motion: the stone is simply there.
 */
export function StoneFlight(props: {
  earned: number;
  reward: number;
  phase: SceneMoment['phase'];
  cue: SceneMoment['cue'];
  tally: TrayTally;
  momentKey: string | number;
}) {
  return (
    <TrayFlight
      {...props}
      target={(i) => `[data-road-slot="${i}"]`}
      testId="road-crew-flight"
      size={64}
    >
      <FeltStone width={64} />
    </TrayFlight>
  );
}
