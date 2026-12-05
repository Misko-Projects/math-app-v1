// What the Puzzle Tower draws around the shared workshop screen (05 §4 W13, rules 2, 3 and 6),
// without the runner or the store: a heather hill by day (the pier's sky), the tower (one
// building), and the one star the request is making (`./starProgress`).
//
// The footer keeps the pier's height, so the widget's room is exactly the pier's. In the band,
// left to right: the request's progress beads (small), the open hill, the tower (always at one
// place) and the sewn pocket with the star. The request pays one piece of star decor, so the
// pocket holds ONE thing: the star's outline, stitched one run of gold thread for every finished
// puzzle, closed and filled when the last one is finished.
//
// The tower hosts puzzles, so nothing in the band may look like part of one: no grid or cells (the
// island art's 3 × 3 window is not drawn here), no digits, no row or group of things to count, and
// nothing that changes with the question except the star being stitched. The thread is one line,
// never shards or knots. After a right answer (or a puzzle worked through) the needle rests at
// the end of the new run, which glows; after a wrong first try or a missed lesson turn the needle
// lies beside the star with its thread loose (drawn and still): nothing is unpicked, ever.

import { useNarrationText } from '@number-island/ui';
import { Beads, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { starStitch } from './starProgress';
import './puzzle.css';

// ---------------------------------------------------------------- colours and sizes

/** Felt colours, literal (the screen is not in a felt scene root): the kit's palette. */
export const FELT = {
  stone: '#d9d2c3',
  stoneEdge: '#8b8172',
  roof: '#3f5e8a',
  roofEdge: '#2b4467',
  door: '#6d5340',
  window: '#f0cb78',
  windowEdge: '#8e6741',
  moon: '#f0cb78',
  moonEdge: '#b9821b',
  /** The star's thread (gold, 3.9:1 on the pocket's cream) and the closed star's felt. */
  thread: '#a5731a',
  glow: '#f0cb78',
  starFill: '#e2a62a',
  guide: '#8f826b',
  needle: '#6f7b88',
  needleEdge: '#4e5864',
  pocket: '#fbf5e6',
  ink: '#5a4a42',
} as const;

/** The footer picture's height (the band is 54 px; the picture overhangs 11 px top and bottom). */
const H = 50;
/** The tower in the band: inside the footer picture's 50 px. */
export const TOWER_W = 36;
const TOWER_H = 50;
/** The star's box in the pocket, px (the star itself is 42 px tip to tip). */
export const STAR_BOX = 46;

// ---------------------------------------------------------------- the star's geometry

const STAR_R = 21;
const STAR_IN = STAR_R * 0.48;
const CX = STAR_BOX / 2;
const CY = STAR_BOX / 2 + 1.5;

/** The outline's ten corners, from the top point, clockwise. */
const CORNERS: readonly [number, number][] = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const r = i % 2 === 0 ? STAR_R : STAR_IN;
  return [CX + Math.cos(a) * r, CY + Math.sin(a) * r];
});
const OUTLINE = `M${CORNERS.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`;
const EDGE = Math.hypot(
  (CORNERS[1] as [number, number])[0] - (CORNERS[0] as [number, number])[0],
  (CORNERS[1] as [number, number])[1] - (CORNERS[0] as [number, number])[1],
);
/** The outline's length in px at 1:1. */
export const STAR_PERIMETER = EDGE * 10;

/** The point `t` (0–1) of the way round the outline, from the top point. */
export function pointAt(t: number): [number, number] {
  const d = Math.min(Math.max(t, 0), 1) * 10;
  const i = Math.min(Math.floor(d), 9);
  const [x0, y0] = CORNERS[i] as [number, number];
  const [x1, y1] = CORNERS[(i + 1) % 10] as [number, number];
  const f = d - i;
  return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
}

// ---------------------------------------------------------------- the star

/** What the needle is doing: resting at the thread's end, or lying beside the star. */
export type NeedleView = 'idle' | 'made' | 'waiting';

/**
 * The needle's view for the moment on screen: a run made (right, or worked through), or the
 * needle beside the star while the wrong try is what is shown; the child's next touch clears that
 * try (`given`), and the needle is back at the thread's end.
 */
export function needleView(moment: Pick<SceneMoment, 'cue' | 'given' | 'missed'>): NeedleView {
  if (moment.cue?.kind === 'right' || moment.cue?.kind === 'onward') return 'made';
  if (moment.given && (moment.cue?.kind === 'again' || moment.missed)) return 'waiting';
  return 'idle';
}

/** A sewing needle, eye up-left, tip at (0, 0) pointing down-right; drawn in the star's box. */
function Needle({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angle})`} data-part="needle">
      <path
        d="M0 0L-15 -2.2Q-17.5 -2.2 -17.5 0Q-17.5 2.2 -15 2.2Z"
        fill={FELT.needle}
        stroke={FELT.needleEdge}
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <ellipse cx="-14.6" cy="0" rx="1.6" ry="0.8" fill={FELT.pocket} />
    </g>
  );
}

const xy = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;

/** The thread from its end to the needle's eye, running straight. */
function straightThread(end: [number, number], rest: [number, number]): string {
  return `M${xy(end[0], end[1])}L${xy(rest[0] - 15, rest[1])}`;
}

/** The thread from its end to the needle's eye with one loose loop on the way (calm, drawn). */
function loopThread(end: [number, number], rest: [number, number]): string {
  const lx = STAR_BOX + 4;
  const ly = STAR_BOX - 16;
  const r = 5;
  return [
    `M${xy(end[0], end[1])}`,
    `Q${xy(lx - 4, ly + r + 6)} ${xy(lx, ly + r)}`,
    `A${r} ${r} 0 1 1 ${xy(lx + 0.4, ly + r)}`,
    `Q${xy(lx + 6, ly + r + 3)} ${xy(rest[0] - 15, rest[1])}`,
  ].join('');
}

/**
 * The star being stitched: the outline's guide (a fine dashed line where thread will go), the
 * gold thread over the finished part, and the needle. `newest` lights the last run (the cue of a
 * right answer). `loose`: the wrong-try way the look check compares (a loop of thread, or none).
 */
export function StitchedStar({
  done,
  total,
  view = 'idle',
  loose = true,
  size = STAR_BOX,
  needle = true,
}: {
  done: number;
  total: number;
  view?: NeedleView;
  /** With a wrong try: the thread hangs in a loop to the needle (true) or runs straight (false). */
  loose?: boolean;
  size?: number;
  /** Draw the needle (the band); the summary's star has none. */
  needle?: boolean;
}) {
  const s = starStitch(done, total);
  const end = pointAt(s.stitched);
  const from = s.runs > 0 ? (s.runs - 1) / s.total : 0;
  const len = (t: number) => (t * 1000).toFixed(1);
  // The needle beside the star (a wrong try): lying in the pocket at the lower right.
  const rest: [number, number] = [STAR_BOX + 20, STAR_BOX - 5];
  return (
    <svg
      width={(size * (STAR_BOX + 22)) / STAR_BOX}
      height={size}
      viewBox={`0 0 ${STAR_BOX + 22} ${STAR_BOX}`}
      aria-hidden="true"
      overflow="visible"
      data-part="star"
      data-runs={s.runs}
      data-total={s.total}
      data-closed={s.closed ? 'true' : 'false'}
      data-needle={view}
    >
      {s.closed ? <path d={OUTLINE} fill={FELT.starFill} data-part="star-felt" /> : null}
      {/* The guide: where the thread will go. */}
      {s.closed ? null : (
        <path
          d={OUTLINE}
          fill="none"
          stroke={FELT.guide}
          strokeWidth="1.2"
          strokeDasharray="2 3"
          strokeLinejoin="round"
          data-part="star-guide"
        />
      )}
      {/* The newest run's glow, under the thread (a right answer, until the next touch). */}
      {view === 'made' && s.runs > 0 ? (
        <path
          d={OUTLINE}
          pathLength={1000}
          fill="none"
          stroke={FELT.glow}
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`0 ${len(from)} ${len(s.stitched - from)} 1000`}
          className="ni-ptower-glow"
          data-part="star-newest"
        />
      ) : null}
      {s.runs > 0 ? (
        <path
          d={OUTLINE}
          pathLength={1000}
          fill="none"
          stroke={FELT.thread}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={s.closed ? undefined : `${len(s.stitched)} 1000`}
          data-part="star-thread"
        />
      ) : null}
      {s.closed || !needle ? null : view === 'waiting' ? (
        <g data-part="needle-resting" data-loose={loose ? 'true' : 'false'}>
          <path
            d={loose ? loopThread(end, rest) : straightThread(end, rest)}
            fill="none"
            stroke={FELT.thread}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Needle x={rest[0]} y={rest[1]} angle={0} />
        </g>
      ) : (
        // The needle in the thread's end, its eye towards the star's middle (inside the outline).
        <Needle
          x={end[0]}
          y={end[1]}
          angle={(Math.atan2(CY - end[1], CX - end[0]) * 180) / Math.PI + 180}
        />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- the tower

/**
 * The Puzzle Tower in the band: a slim felt stone tower with a deep-blue pointed roof and a little
 * gold moon at its tip, one lit arch window and an arched door. No clock face (the Clock Tower), no
 * mast, flag or platform (the Lookout), no grid window. At one place in the band whatever the
 * answer.
 */
export function PuzzleTowerArt({ size = TOWER_W }: { size?: number }) {
  return (
    <svg
      width={size}
      height={(TOWER_H * size) / TOWER_W}
      viewBox={`0 0 ${TOWER_W} ${TOWER_H}`}
      aria-hidden="true"
      data-part="puzzle-tower"
      overflow="visible"
    >
      {/* The shaft, a little wider at its foot. */}
      <path
        d="M10 19H26L28 48H8Z"
        fill={FELT.stone}
        stroke={FELT.stoneEdge}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* The pointed roof. */}
      <path
        d="M6.5 20L18 3.5L29.5 20Z"
        fill={FELT.roof}
        stroke={FELT.roofEdge}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* The moon at its tip. */}
      <path
        d="M19.2 -3.2A3.6 3.6 0 1 0 19.2 3.6A2.8 2.8 0 1 1 19.2 -3.2Z"
        fill={FELT.moon}
        stroke={FELT.moonEdge}
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* One lit arch window. */}
      <path
        d="M15 31V26.5A3 3 0 0 1 21 26.5V31Z"
        fill={FELT.window}
        stroke={FELT.windowEdge}
        strokeWidth="1.2"
      />
      {/* The arched door. */}
      <path d="M13.5 48V41.5A4.5 4.5 0 0 1 22.5 41.5V48Z" fill={FELT.door} />
      <path d="M1 49H35" stroke={FELT.stoneEdge} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- the pocket

/** The star in its sewn pocket at the band's end. */
export function StarPocket({
  done,
  total,
  view,
  loose = true,
}: {
  done: number;
  total: number;
  view: NeedleView;
  loose?: boolean;
}) {
  const t = useNarrationText();
  const s = starStitch(done, total);
  return (
    <div
      role="img"
      aria-label={t('ui.puzzle.star')}
      className="ni-ptower-pocket relative flex items-center"
      data-testid="tower-star"
      data-runs={s.runs}
      data-total={s.total}
      data-closed={s.closed ? 'true' : 'false'}
      data-needle={view}
    >
      <StitchedStar done={done} total={total} view={view} loose={loose} />
    </div>
  );
}

// ---------------------------------------------------------------- the ground and the footer

/** A heather hill by day: the pier's sky, a lilac-grey hill from the mat's foot. */
export const puzzleGround: PlayGround = {
  frame: 'ni-ptower',
  strip: 'ni-ptower__hill',
};

/** The footer of a tower task: the beads (small), the hill, the tower, the star in its pocket. */
export function PuzzleBottom({
  done,
  total,
  moment,
  loose = true,
}: {
  done: number;
  total: number;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
  loose?: boolean;
}) {
  const view = needleView(moment);
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-ptower-beads flex min-w-0 flex-none max-[899px]:-my-2">
        <Beads done={done} total={total} />
      </div>
      <div
        className="-my-[11px] min-w-0 flex-1"
        style={{ height: H }}
        aria-hidden="true"
        data-part="hill"
      />
      <div className="-my-[11px] flex-none leading-[0]" data-testid="tower-building">
        <PuzzleTowerArt />
      </div>
      <div className="-my-3 flex flex-none items-center" key={view === 'made' ? moment.key : 0}>
        <StarPocket done={done} total={total} view={view} loose={loose} />
      </div>
    </div>
  );
}
