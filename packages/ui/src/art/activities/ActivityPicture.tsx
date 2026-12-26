import type { ItemFormat } from '@number-island/shared';
import type { ReactElement } from 'react';
import { edge, felt, outline } from '../core/emblem';
import { paint } from '../core/paint';

/**
 * What a request has the child do, as a picture for its card (#363): one per item format, the
 * thing the child works with there. Drawn as the places' emblems are (`placeEmblems.tsx`): a
 * 30-unit box, flat felt fills and one darker felt edge, at most four colours and the edge's, at
 * least 70 % of the box, centred within 1 px (`ActivityPicture.stories` measures all of it). None
 * repeats a place's emblem, which stands beside it.
 *
 * Loaded with the island's plan (`@number-island/ui/activity-art`), not in the first script.
 */

const E = 'wood-deep';

/** Counting: three things. */
function Pebbles() {
  return (
    <>
      <circle cx={15} cy={8.6} r={5.8} {...felt('coral', E)} />
      <circle cx={8.6} cy={21.4} r={5.8} {...felt('coral', E)} />
      <circle cx={21.4} cy={21.4} r={5.8} {...felt('coral', E)} />
    </>
  );
}

/** Making a group: things going into a basket. */
function Basket() {
  return (
    <>
      <circle cx={9.6} cy={10} r={4.8} {...felt('coral', E)} />
      <circle cx={20.4} cy={10} r={4.8} {...felt('coral', E)} />
      <path d="M2.8 14.6H27.2L23.8 26.4H6.2Z" {...felt('wood', E)} />
    </>
  );
}

/** Looking fast: an open eye. */
function Eye() {
  return (
    <>
      <path d="M2.8 15Q15 -1.6 27.2 15Q15 31.6 2.8 15Z" {...felt('cloud', E)} />
      <circle cx={15} cy={15} r={4.8} {...felt('sea', E)} />
    </>
  );
}

/** Picking a number: a number card between two others. */
function NumberCard() {
  return (
    <>
      <rect x={2.8} y={7} width={10} height={16} rx={2} {...felt('sand', E)} />
      <rect x={17.2} y={7} width={10} height={16} rx={2} {...felt('sand', E)} />
      <rect x={7.4} y={2.8} width={15.2} height={24.4} rx={2.4} {...felt('cloud', E)} />
      <path d="M11.6 9.4H18.2L14 21" {...outline(E)} />
    </>
  );
}

/** Finding a number: the number pad. */
function Pad() {
  return (
    <>
      <rect x={4} y={2.8} width={22} height={24.4} rx={3} {...felt('sea', E)} />
      {[7.6, 13, 18.4].flatMap((y) =>
        [7.4, 12.8, 18.2].map((x) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y - 0.6}
            width={4.4}
            height={4.4}
            rx={1}
            fill={paint('cloud')}
          />
        )),
      )}
    </>
  );
}

/** Comparing: more on one side than on the other, the sign between them. */
function MoreThan() {
  return (
    <>
      <circle cx={5.8} cy={8.4} r={3.4} {...felt('coral', E)} />
      <circle cx={5.8} cy={21.6} r={3.4} {...felt('coral', E)} />
      <path d="M12.8 8.4L18.6 15L12.8 21.6" {...outline(E)} />
      <circle cx={24.2} cy={15} r={3.4} {...felt('coral', E)} />
    </>
  );
}

/** Putting in order: small, middle, big. */
function Steps() {
  return (
    <>
      <rect x={2.8} y={18} width={7.4} height={9.2} rx={1.2} {...felt('sunshine', E)} />
      <rect x={11.3} y={10.4} width={7.4} height={16.8} rx={1.2} {...felt('leaf', E)} />
      <rect x={19.8} y={2.8} width={7.4} height={24.4} rx={1.2} {...felt('sea', E)} />
    </>
  );
}

/** Ten frames: a frame of ten, six filled. */
function TenFrame() {
  return (
    <>
      <rect x={2.8} y={6.4} width={24.4} height={17.2} rx={2} {...felt('cloud', E)} />
      {[11.4, 18.6].flatMap((y) =>
        [0, 1, 2, 3, 4].map((i) => (
          <circle
            key={`${y}-${i}`}
            cx={6.6 + 4.2 * i}
            cy={y}
            r={1.9}
            fill={paint(y < 15 || i < 1 ? 'coral' : 'sand-deep')}
          />
        )),
      )}
    </>
  );
}

/** Number bonds: a whole joined to its two parts. */
function Bond() {
  return (
    <>
      <path d="M15 8L8 21.6M15 8L22 21.6" {...outline(E)} />
      <circle cx={15} cy={8} r={5.2} {...felt('sunshine', E)} />
      <circle cx={8} cy={22} r={5.2} {...felt('coral', E)} />
      <circle cx={22} cy={22} r={5.2} {...felt('sea', E)} />
    </>
  );
}

/** Sliding beads: a bead rack of two rods. */
function Beads() {
  return (
    <>
      <path d="M4.1 9.4H25.9M4.1 20.6H25.9" {...outline(E)} />
      <path d="M4.1 3.6V26.4M25.9 3.6V26.4" {...outline(E)} />
      <circle cx={9} cy={9.4} r={3.4} {...felt('coral', E)} />
      <circle cx={15.8} cy={9.4} r={3.4} {...felt('coral', E)} />
      <circle cx={21} cy={20.6} r={3.4} {...felt('cloud', E)} />
    </>
  );
}

/** The number line: a mark over its place on the line. */
function LineMark() {
  return (
    <>
      <path d="M2.8 23.4H27.2M5.4 19.6V27.2M15 19.6V27.2M24.6 19.6V27.2" {...outline(E)} />
      <path d="M15 18.1L9.4 10.5A6 6 0 1 1 20.6 10.5Z" {...felt('coral', E)} />
    </>
  );
}

/** Hopping on a line: two hops along it. */
function Hops() {
  return (
    <>
      <path d="M2.8 23.4H27.2" {...outline(E)} />
      <path
        d="M4.4 18.6Q9.4 -4 14.4 18.6Q19 -4 24 17"
        fill="none"
        {...edge('coral-deep')}
        strokeWidth={3}
      />
      <path d="M19.4 14.6L24.4 18.6L26.6 12.4" fill="none" {...edge('coral-deep')} />
    </>
  );
}

/** The number chart: rows of squares, two of them marked. */
function Chart() {
  return (
    <>
      <rect x={2.8} y={2.8} width={24.4} height={24.4} rx={1.6} fill={paint('cloud')} />
      <rect x={2.8} y={10.9} width={8.1} height={8.1} fill={paint('sunshine')} />
      <rect x={10.9} y={10.9} width={8.1} height={8.1} fill={paint('sunshine')} />
      <path d="M10.9 2.8V27.2M19.1 2.8V27.2M2.8 10.9H27.2M2.8 19.1H27.2" {...outline(E)} />
      <rect x={2.8} y={2.8} width={24.4} height={24.4} rx={1.6} {...outline(E)} />
    </>
  );
}

/** Building a number: a rod of ten and some ones. */
function RodAndOnes() {
  return (
    <>
      <rect x={5} y={2.8} width={8} height={24.4} rx={1.2} {...felt('sea', E)} />
      <path d="M5 8.9H13M5 15H13M5 21.1H13" {...outline(E)} />
      <rect x={18} y={11.2} width={7} height={7} rx={1.2} {...felt('sunshine', E)} />
      <rect x={18} y={20.2} width={7} height={7} rx={1.2} {...felt('sunshine', E)} />
    </>
  );
}

/** Number blocks: ones changed for a rod. */
function Trade() {
  return (
    <>
      <rect x={2.8} y={5} width={6.4} height={6.4} rx={1.2} {...felt('sunshine', E)} />
      <rect x={2.8} y={18.6} width={6.4} height={6.4} rx={1.2} {...felt('sunshine', E)} />
      <path d="M12 15H18.4M15.4 11.4L19 15L15.4 18.6" {...outline(E)} />
      <rect x={21.6} y={3} width={5.6} height={24} rx={1.2} {...felt('sea', E)} />
    </>
  );
}

/** Number parts: one card and another put together. */
function PlusCards() {
  return (
    <>
      <rect x={2.8} y={4} width={12} height={9.4} rx={1.6} {...felt('sea', E)} />
      <rect x={15.2} y={16.6} width={12} height={9.4} rx={1.6} {...felt('sunshine', E)} />
      <path d="M22 4.6V12.4M18.1 8.5H25.9M4.4 21.4H11.6" {...outline(E)} />
    </>
  );
}

/** Equal rows: three rows of three. */
function Rows() {
  return (
    <>
      {[5.8, 15, 24.2].flatMap((y) =>
        [5.8, 15, 24.2].map((x) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={3} {...felt('leaf', E)} />
        )),
      )}
    </>
  );
}

/** Equal groups: two rings with as many in each. */
function Groups() {
  return (
    <>
      {[8.2, 21.8].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={15} rx={5.4} ry={11} {...felt('cloud', E)} />
          <circle cx={x} cy={10.4} r={2.5} fill={paint('coral')} />
          <circle cx={x} cy={19.6} r={2.5} fill={paint('coral')} />
        </g>
      ))}
    </>
  );
}

/** Fair shares: the same on each plate. */
function Shares() {
  return (
    <>
      {[8.4, 21.6].map((x) => (
        <g key={x}>
          <circle cx={x} cy={11.4} r={4.6} {...felt('coral', E)} />
          <path
            d={`M${x - 5.6} 18.2H${x + 5.6}Q${x + 4.4} 23.6 ${x} 23.6Q${x - 4.4} 23.6 ${x - 5.6} 18.2Z`}
            {...felt('cloud', E)}
          />
        </g>
      ))}
    </>
  );
}

/** Cutting equal parts: a pie cut in two, the halves apart. */
function CutPie() {
  return (
    <>
      <path d="M12.6 3.4V26.6A11.7 11.7 0 0 1 12.6 3.4Z" {...felt('sunshine', E)} />
      <path d="M17.4 3.4V26.6A11.7 11.7 0 0 0 17.4 3.4Z" {...felt('sunshine', E)} />
    </>
  );
}

/** Finding a part: one quarter of a pie filled. */
function PiePart() {
  return (
    <>
      <circle cx={15} cy={15} r={12.2} fill={paint('cloud')} />
      <path d="M15 15V2.8A12.2 12.2 0 0 1 27.2 15Z" fill={paint('coral')} />
      <path d="M15 2.8V27.2M2.8 15H27.2" {...outline(E)} />
      <circle cx={15} cy={15} r={12.2} {...outline(E)} />
    </>
  );
}

/** Parts on a line: a strip in equal parts over its line. */
function PartLine() {
  return (
    <>
      <rect x={2.8} y={5.6} width={24.4} height={9} rx={1} fill={paint('cloud')} />
      <rect x={2.8} y={5.6} width={8.1} height={9} rx={1} fill={paint('coral')} />
      <path d="M10.9 5.6V14.6M19.1 5.6V14.6" {...outline(E)} />
      <rect x={2.8} y={5.6} width={24.4} height={9} rx={1} {...outline(E)} />
      <path
        d="M2.8 22.4H27.2M2.8 19.6V25.2M10.9 19.6V25.2M19.1 19.6V25.2M27.2 19.6V25.2"
        {...outline(E)}
      />
    </>
  );
}

/** Setting the clock: a clock with an arrow round it. */
function SetClock() {
  return (
    <>
      <path d="M13.1 25.8A11 11 0 1 1 22.8 22.8" fill="none" {...edge('leaf-dark')} />
      <path d="M23.6 18.3L22.8 22.8L27.2 22" fill="none" {...edge('leaf-dark')} />
      <circle cx={15} cy={15} r={6.4} {...felt('cloud', E)} />
      <path d="M15 11.8V15L17.4 16.2" {...outline(E)} />
    </>
  );
}

/** Reading the clock: a clock and the card for its time. */
function ReadClock() {
  return (
    <>
      <circle cx={12} cy={11.6} r={8.8} {...felt('cloud', E)} />
      <path d="M12 6.8V11.6H15.6" {...outline(E)} />
      <rect x={10.6} y={17.4} width={16.6} height={9.8} rx={2} {...felt('sunshine', E)} />
      <circle cx={18.9} cy={20.4} r={1.4} fill={paint(E)} />
      <circle cx={18.9} cy={24.2} r={1.4} fill={paint(E)} />
    </>
  );
}

/** Paying: a coin going into the tray. */
function Pay() {
  return (
    <>
      <circle cx={15} cy={10} r={7.2} {...felt('sunshine', E)} />
      <circle cx={15} cy={10} r={2.6} fill={paint(E)} />
      <path
        d="M2.8 18.4H27.2V24.2Q27.2 27.2 24.2 27.2H5.8Q2.8 27.2 2.8 24.2Z"
        {...felt('leaf', E)}
      />
    </>
  );
}

/** Counting money: a stack of coins. */
function CoinStack() {
  return (
    <>
      <ellipse cx={15} cy={22.4} rx={12.2} ry={4.8} {...felt('sunshine', E)} />
      <ellipse cx={15} cy={15} rx={12.2} ry={4.8} {...felt('sunshine', E)} />
      <ellipse cx={15} cy={7.6} rx={12.2} ry={4.8} {...felt('sunshine', E)} />
    </>
  );
}

/** Giving change: a coin coming back. */
function CoinBack() {
  return (
    <>
      <path d="M27 24.6V13.4Q27 5 18.6 5H4.6" fill="none" {...edge('coral-deep')} />
      <path d="M9 2.8L4 5.6L9 10" fill="none" {...edge('coral-deep')} />
      <circle cx={12.6} cy={19.4} r={7.6} {...felt('sunshine', E)} />
      <circle cx={12.6} cy={19.4} r={2.6} fill={paint(E)} />
    </>
  );
}

/** How long: a pencil over a measuring line. */
function PencilLine() {
  return (
    <>
      <path d="M2.8 6H19.6L27.2 10.6L19.6 15.2H2.8Z" {...felt('sunshine', E)} />
      <path d="M19.6 6V15.2" {...outline(E)} />
      <path d="M2.8 24H27.2M2.8 20V24M10.9 20V24M19.1 20V24M27.2 20V24" {...outline(E)} />
    </>
  );
}

/** Long or short: a long strip and a short one from the same edge. */
function LongShort() {
  return (
    <>
      <rect x={2.8} y={5} width={24.4} height={8} rx={1.6} {...felt('coral', E)} />
      <rect x={2.8} y={17} width={13.4} height={8} rx={1.6} {...felt('sea', E)} />
    </>
  );
}

/** Counting squares: a floor of squares, one still to lay. */
function Tiles() {
  return (
    <>
      <rect x={2.8} y={2.8} width={24.4} height={24.4} rx={1.4} fill={paint('leaf')} />
      <rect x={15} y={15} width={12.2} height={12.2} rx={1.4} fill={paint('cloud')} />
      <path d="M15 2.8V27.2M2.8 15H27.2" {...outline(E)} />
      <rect x={2.8} y={2.8} width={24.4} height={24.4} rx={1.4} {...outline(E)} />
    </>
  );
}

/** Walking around: a garden and the way round it. */
function WalkRound() {
  return (
    <>
      <rect x={9.2} y={9.2} width={11.6} height={11.6} rx={1.2} {...felt('leaf', E)} />
      <path d="M4.1 13V4.1H25.9V25.9H4.1V20.6" fill="none" {...edge('coral-deep')} />
      <path d="M2.8 21.6L4.6 18.8L7.6 21.6" fill="none" {...edge('coral-deep')} />
    </>
  );
}

/** Making a picture: a house of two shapes. */
function ShapeHouse() {
  return (
    <>
      <path d="M15 2.8L27.2 13.8H2.8Z" {...felt('coral', E)} />
      <rect x={6} y={15} width={18} height={12.2} rx={1} {...felt('sunshine', E)} />
    </>
  );
}

/** Sorting and finding: three different shapes. */
function ThreeShapes() {
  return (
    <>
      <path d="M15 2.8L21.4 13H8.6Z" {...felt('coral', E)} />
      <rect x={2.8} y={16.8} width={10.4} height={10.4} rx={1} {...felt('sea', E)} />
      <circle cx={21.8} cy={22} r={5.4} {...felt('sunshine', E)} />
    </>
  );
}

/** Patterns: round, square, round, and the next one's place. */
function PatternRow() {
  return (
    <>
      <circle cx={8.2} cy={8.2} r={5.4} {...felt('coral', E)} />
      <rect x={16.4} y={2.8} width={10.8} height={10.8} rx={1} {...felt('sea', E)} />
      <circle cx={8.2} cy={21.8} r={5.4} {...felt('coral', E)} />
      <path d="M18.4 21.8H25.2M21.8 18.4V25.2" {...outline(E)} />
    </>
  );
}

/** Making it balance: a seesaw with one side down. */
function Seesaw() {
  return (
    <>
      <path d="M15 16.4L20.6 26.6H9.4Z" {...felt('sunshine', E)} />
      <path d="M2.8 20.4L27.2 11.6" {...outline(E)} />
      <rect x={3.6} y={8.2} width={8} height={8} rx={1.2} {...felt('coral', E)} />
      <circle cx={23.2} cy={6.8} r={3.4} {...felt('sea', E)} />
    </>
  );
}

const AXES = 'M2.8 2.8V27.2H27.2';

/** Reading a graph: three bars on its axes. */
function Graph() {
  return (
    <>
      <rect x={6.4} y={14} width={5.6} height={13.2} {...felt('coral', E)} />
      <rect x={13.4} y={5.4} width={5.6} height={21.8} {...felt('sea', E)} />
      <rect x={20.4} y={17.8} width={5.6} height={9.4} {...felt('sunshine', E)} />
      <path d={AXES} {...outline(E)} />
    </>
  );
}

/** Making a graph: a bar with one more to add. */
function MakeGraph() {
  return (
    <>
      <rect x={7} y={9.6} width={7} height={17.6} {...felt('coral', E)} />
      <path d="M22 11V20.4M17.3 15.7H26.7" {...outline(E)} />
      <path d={AXES} {...outline(E)} />
    </>
  );
}

/** A number story: an open book. */
function Book() {
  return (
    <>
      <path d="M15 7.6Q9.6 3.4 2.8 5V23.6Q9.6 22 15 26.2Z" {...felt('cloud', E)} />
      <path d="M15 7.6Q20.4 3.4 27.2 5V23.6Q20.4 22 15 26.2Z" {...felt('cloud', E)} />
      <path
        d="M7 11.4L10.8 12.6M7 16.6L10.8 17.8M23 11.4L19.2 12.6M23 16.6L19.2 17.8"
        fill="none"
        {...edge('coral-deep')}
      />
    </>
  );
}

/** A puzzle: a grid of squares with one left to solve. */
function PuzzleGrid() {
  return (
    <>
      <rect x={2.8} y={2.8} width={24.4} height={24.4} rx={1.4} fill={paint('cloud')} />
      <circle cx={8.9} cy={8.9} r={3} fill={paint('coral')} />
      <circle cx={21.1} cy={21.1} r={3} fill={paint('coral')} />
      <rect x={18.2} y={6} width={5.8} height={5.8} fill={paint('sea')} />
      <path d="M15 2.8V27.2M2.8 15H27.2" {...outline(E)} />
      <rect x={2.8} y={2.8} width={24.4} height={24.4} rx={1.4} {...outline(E)} />
    </>
  );
}

/** Each format's picture: a new format fails the type check until it has one. */
export const ACTIVITY_PICTURES: Readonly<Record<ItemFormat, () => ReactElement>> = {
  'tap-count': Pebbles,
  'make-set': Basket,
  'dot-flash': Eye,
  'numeral-pick': NumberCard,
  'number-pad': Pad,
  compare: MoreThan,
  order: Steps,
  'tenframe-fill': TenFrame,
  'number-bond': Bond,
  rekenrek: Beads,
  'number-line-place': LineMark,
  'number-line-jump': Hops,
  'hundred-chart': Chart,
  'base-ten-build': RodAndOnes,
  'base-ten-trade': Trade,
  'expanded-form': PlusCards,
  'array-build': Rows,
  'equal-groups': Groups,
  'equal-share': Shares,
  'fraction-cut': CutPie,
  'fraction-pick': PiePart,
  'fraction-line': PartLine,
  'clock-set': SetClock,
  'clock-read': ReadClock,
  'coin-pay': Pay,
  'coin-count': CoinStack,
  'make-change': CoinBack,
  'measure-length': PencilLine,
  'compare-length': LongShort,
  'area-tiles': Tiles,
  'perimeter-walk': WalkRound,
  'shape-compose': ShapeHouse,
  'shape-sort': ThreeShapes,
  'pattern-extend': PatternRow,
  balance: Seesaw,
  'bar-graph-read': Graph,
  'bar-graph-build': MakeGraph,
  'story-problem': Book,
  'puzzle-grid': PuzzleGrid,
};

/** An activity's picture (decorative: the card's name says the activity). */
export function ActivityPicture({ format }: { format: ItemFormat }) {
  const Draw = ACTIVITY_PICTURES[format];
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" focusable="false" data-activity={format}>
      <Draw />
    </svg>
  );
}
