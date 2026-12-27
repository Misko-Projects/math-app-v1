import { formatModel } from '@number-island/engine';
import type { StimulusSpec, WidgetAction } from '@number-island/shared';
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { useInteractionTrace } from '../../interaction/trace';
import { useDragToTarget } from '../../interaction/useDragToTarget';
import {
  useNarrationText,
  useReducedMotion,
  useSpeech,
  useUiPreferences,
} from '../../preferences/UiProvider';
import { HandPointerIcon } from '../../primitives/icons';
import {
  type AgeMode,
  BAR_ROD_GAP_PX,
  BAR_ROD_PX,
  MIN_TARGET_PX,
  TARGET_PX,
} from '../../tokens/tokens';
import { useWidgetDemo, wait } from '../demo';
import {
  CheckButton,
  cellToFit,
  countLayout,
  describeCoins,
  FitPicture,
  FracNumeral,
  type FrameOutline,
  fractionLabel,
  fractionWords,
  LINE_BARE_PAD,
  labelWidthPx,
  naturalPictureSize,
  numberLineHeight,
  type ObjectLayout,
  type PlacedObject,
  spriteNameKey,
  stepsBetween,
  useAlive,
  useDemoPause,
  useInviteHand,
  useSharedScale,
  useSubmitGuard,
  useWidgetRoom,
  type WidgetRoom,
  wrapLine,
} from '../kit';
import { PICTURE_NUMERAL_PX } from '../kit/NumberLineView';
import { PlacePieceIcon } from '../kit/PlacePieceIcon';
import type { ConfigFor, WidgetProps } from '../types';
import {
  cardLine,
  cardLineRoom,
  drawnLength,
  keptTicks,
  thinnedTicks,
  tickPitch,
} from './cardLine';
import './order.css';

/**
 * `order` (03 §5.5): numeral cards (or small pictures) start in a tray in the item's shuffled
 * order; the child puts each into the row of slots, left to right. Growing (or shrinking) pebbles
 * above the slots show the direction without words: small → big for `asc`, big → small for
 * `desc`. Drag, tap-to-place and keyboard all come from `useDragToTarget`; tapping a placed card
 * sends it back to the tray (trace `undo`). `fixed` slots hold a pinned card that cannot move.
 * "Check" waits until every slot is full, then answers `{ kind: 'numbers', values }` (values in
 * slot order) through the format model.
 *
 * Layout (06 §1, container-relative): the widget measures its room (`useWidgetRoom`) and picks the
 * biggest card (age target to 1.5 × target tall; picture cards may be wider than tall so a number
 * line, ten-frame or blocks stay readable) that fits with the direction cue, slots, tray and
 * Check, Check beside the tray when that fits; a short room gets a compact cue and tighter board.
 *
 * Demo ops (03 §5.5): `drag {id, slot}`, `highlight {id}`, plus `answer {values}`. An invite rings
 * ONE control and the guide's hand points at it (kit `useInviteHand`): `drag` the card, then (once the
 * child has picked it up) its slot; `highlight` the card; `answer` the next card the model's
 * solution puts in the first slot that is not yet right (then that slot).
 */

const OPS = ['drag', 'highlight', 'answer'] as const;
/** Place names for a `places` cue, from the ones up. */
const PLACE_WORDS = ['ones', 'tens', 'hundreds'] as const;
const FLY_MS = 480;

type Config = ConfigFor<'order'>;
type Item = Config['items'][number];
type SlotId = `slot-${number}`;

const slotId = (k: number): SlotId => `slot-${k}`;
const slotIndex = (id: SlotId) => Number(id.slice(5));
const isNumeral = (label: string | undefined) => label !== undefined && /^-?\d+$/.test(label);
/**
 * Drawn as a numeral, at 32 px or more (05 §11): a whole number or an amount of money ("88¢",
 * "$1.25"). Only how the card draws it: what the card says stays with `isNumeral`.
 */
const drawsAsNumeral = (label: string | undefined) =>
  isNumeral(label) || (label !== undefined && /^(\d+¢|\$\d+(\.\d\d)?)$/.test(label));

// ---------- layout ----------

/**
 * The counted bar on a card (05 §11, 06 §4): a counted thing ≥ 22 px each way. A counter in a
 * ten-frame cell is read by the frame's rows of five, so it holds 20 px; a set drawn with sizes
 * that vary on purpose (compare.sets conflict: compare by number, not size) holds 16 px for its
 * smaller things. The fit check reads the same rule from the item.
 */
export const BAR_COUNTED = 22;
export function countedBarOf(spec: StimulusSpec | undefined): number {
  if (!spec) return BAR_COUNTED;
  if (spec.kind === 'ten-frame') return 20;
  if (spec.kind === 'dots' && spec.arrangement.includes('frame')) return 20;
  if (spec.kind === 'objects') {
    if (spec.set.layout === 'ten-frame' || spec.set.layout === 'double-ten-frame') return 20;
    if (spec.set.sizeVaries) return 16;
  }
  return BAR_COUNTED;
}

/** Above and below a picture on an untagged card in a legible plan (the card's 8 px edge and 2). */
const PIC_PAD_Y_TIGHT = 10;

/** The bar strip's frame (fractionShapes `bar`): 520 × 104, its parts 500 px across, 84 tall. */
const STRIP_FRAME = { w: 520, h: 104, partsW: 500, partsH: 84 };

/**
 * Groups on tight plates: each group in at most two rows, its plate hugging it, plates closer
 * together, left to right in the same order (the first group stays on the left). Objects keep
 * their order and index.
 */
export function tightPlates(layout: ObjectLayout): ObjectLayout {
  const plates = (layout.frames ?? []).filter((f) => f.kind === 'plate');
  // Distractors sit in their own row under the plates: such a layout is kept as it is.
  if (plates.length === 0 || layout.objects.some((o) => o.kind !== 'object')) return layout;
  const step = 1.05;
  const inset = 0.14;
  const gap = 0.35;
  const moved = new Map<PlacedObject, PlacedObject>();
  const frames: FrameOutline[] = [];
  let x0 = 0;
  let tallest = 0;
  for (const f of plates) {
    const inside = layout.objects.filter((o) => o.x >= f.x - 0.01 && o.x < f.x + f.cols);
    const cols = Math.max(1, Math.ceil(inside.length / 2));
    const rows = inside.length > 1 ? 2 : 1;
    const w = (cols - 1) * step + 1 + 2 * inset;
    const h = (rows - 1) * step + 1 + 2 * inset;
    inside.forEach((o, i) => {
      moved.set(o, {
        ...o,
        x: x0 + inset + (i % cols) * step,
        y: inset + Math.floor(i / cols) * step,
      });
    });
    frames.push({ ...f, x: x0, y: 0, cols: w, rows: h });
    x0 += w + gap;
    tallest = Math.max(tallest, h);
  }
  return {
    ...layout,
    objects: layout.objects.map((o) => moved.get(o) ?? o),
    frames,
    width: Math.max(1, x0 - gap),
    height: Math.max(1, tallest),
  };
}

/**
 * Tight plates (`tightPlates`) one above the other, each centred, the first group on top: a card
 * narrower than tall for a row of cards too wide for its room (kindergarten's 80 px cards in
 * portrait). Objects keep their order and index.
 */
export function stackedPlates(layout: ObjectLayout): ObjectLayout {
  const tight = tightPlates(layout);
  if (tight === layout) return layout;
  const gap = 0.35;
  const width = Math.max(...tight.frames.map((f) => f.cols));
  const moved = new Map<PlacedObject, PlacedObject>();
  const frames: FrameOutline[] = [];
  let y0 = 0;
  for (const f of tight.frames) {
    const dx = (width - f.cols) / 2 - f.x;
    for (const o of tight.objects) {
      if (o.x >= f.x - 0.01 && o.x < f.x + f.cols) moved.set(o, { ...o, x: o.x + dx, y: o.y + y0 });
    }
    frames.push({ ...f, x: f.x + dx, y: y0 });
    y0 += f.rows + gap;
  }
  return {
    ...tight,
    objects: tight.objects.map((o) => moved.get(o) ?? o),
    frames,
    width,
    height: Math.max(1, y0 - gap),
  };
}

/**
 * Between cards (≥ the 12 px target gap, 06 §4). The invite ring on a card or slot is drawn over
 * its own edge (no reach), so it stays ≥ 12 px clear of its neighbours, the board's and tray's
 * edges and the cue arrow (one ring at a time).
 */
const CARD_GAP = 14;
/** A card's border (3) and padding (5) around its numeral. */
const CARD_PAD = 8;
/** A numeral or picture keeps ≥ 16 px from its card's outer edge (sides). */
const FACE_MARGIN = 16;
/** Around a picture: the 16 px margin (left/right; top/bottom too on an untagged card). */
const PIC_PAD = FACE_MARGIN;
/** The numeral above a picture (40 px numeral: well above the 32 px floor, 05 §11). */
const TAG_H = 40;
/** Between a fraction and its strip on a card (the fraction stands at the strip's left). */
const FRAC_SIDE_GAP = 10;
/** Type size of a stacked fraction on a card: its digits are 0.62 em, so ≥ 28 px. */
const FRAC_PX = 46;
/**
 * Above and below a tagged picture (number-path cards): the card border and padding, and 2 px more
 * below, so the guide's hand under the card (fingertip just inside its bottom edge) stays off the path.
 */
const TAG_PAD_Y = 8;
const TAG_PAD_BOTTOM = 10;
/** The tag's row on a card too short for that: 32 px numerals, with only their ink's room (#333). */
const TAG_H_TIGHT = 26;
/** The shortest line that prints its mark's number at 32 px, and at 40 (`cardLine`, #333). */
const NUMBERED_LINE_H = 48;
const NUMBERED_LINE_H_WIDE = 60;
/** The shortest card with a tag over a line that prints a number: both read at 32 px (#333). */
const TAGGED_LINE_MIN_H = 2 * PIC_PAD_Y_TIGHT + TAG_H_TIGHT + NUMBERED_LINE_H;
/** The same where both read at 40 px: the usual tag over the line. */
const TAGGED_LINE_MIN_H_WIDE = TAG_PAD_Y + TAG_PAD_BOTTOM + TAG_H + NUMBERED_LINE_H_WIDE;
/** Drawn px between a path's ticks: closer than this, the path keeps every 5th tick (5s and 10s). */
const MIN_TICK_PITCH = 8;
/** From this room's width on (1180 × 820 and up) a card's numbers read at 40 px (05 §11). */
const WIDE_ROOM = 1000;
/** A compact path's numeral (≥ 32 px, 05 §11), beside the path with this gap. */
const SIDE_TAG_PX = 32;
const SIDE_TAG_GAP = 6;
/** The shortest line a card is planned with: its ends and its middle, their ticks > 8 px apart. */
const SHORT_LINE = 3 * MIN_TICK_PITCH;
/** The shortest a line may get: those three ticks 8 px apart. */
const LEAST_LINE = 2 * MIN_TICK_PITCH;
/** What a line's end rooms take past its number's width, once drawn: from 3 to 6 px (`cardLine`). */
const END_ROOM_AIR = { least: 3, most: 6 };

/**
 * A compact number path for a small card, in fixed screen-px ink so it reads at K size however
 * small the card (the card-scaled path would be hairlines): a 4 px track, ticks 3.5 px wide and
 * ≥ 12 px tall (14 at 5s, 18 at 10s), the mark an 18 × 18 px pointer standing ≥ 6 px above the
 * tallest tick, end arrows 10 px long ≥ 6 px from any pointer. Ticks ≥ 8 px apart are all drawn (a
 * coarse line among fine ones). Closer ones stay evenly spaced on the largest step of 10, 5, 2, 1
 * that divides the span with ticks ≥ 8 px apart, ranked by value; a span no such step divides keeps
 * 5s (or the first step ≥ 8 px apart) and both ends as long ticks of their own; ticks too fine even
 * for 10s (thousandths) take the closest longer step that keeps the 8 px (`thinnedTicks`). Where
 * only the ends are left, the tick nearest the middle stays with them (`keptTicks`). A line given
 * without ticks has none. The pointer sits exactly over its own value's place. Same classes
 * as NumberLineView.
 */
const PATH = {
  pad: 16,
  axis: 4,
  tick: 3.5,
  half: { one: 6, five: 7, ten: 9 },
  pointer: 18,
  pointerStroke: 2.5,
  gap: 7,
  cap: { from: 4, to: 14, half: 6 },
} as const;
/** Line y: room above for the tallest tick, the gap and the pointer (all with their strokes). */
const PATH_TIP = PATH.half.ten + PATH.tick / 2 + PATH.gap + PATH.pointerStroke / 2;
const PATH_Y = Math.ceil(PATH_TIP + PATH.pointer + PATH.pointerStroke / 2 + 1);
const PATH_H = PATH_Y + Math.ceil(PATH.half.ten + PATH.tick / 2 + 1);

function CardPath({
  spec,
  width,
}: {
  spec: Extract<StimulusSpec, { kind: 'number-line' }>;
  width: number;
}) {
  const { min, max } = spec;
  const span = max - min || 1;
  const inner = width - 2 * PATH.pad;
  const pitch = tickPitch(spec, inner);
  const tooFine = pitch * 10 < MIN_TICK_PITCH;
  const unit = (tooFine ? thinnedTicks(spec, pitch, MIN_TICK_PITCH) : spec.ticksEvery) ?? span;
  const x = (v: number) => PATH.pad + ((v - min) / span) * inner;
  // The step: the largest of 10, 5, 2, 1 units that divides the span with ticks ≥ 8 px apart;
  // when none divides it (a 0–11 ruler), the one with ticks ≥ 8 px apart (5s first), and the two
  // ends get ticks of their own, so the whole path always shows from its first value to its last.
  const wide = (k: number) => (inner * unit * k) / span >= MIN_TICK_PITCH;
  const divides = (k: number) => Math.abs(span / (unit * k) - Math.round(span / (unit * k))) < 1e-9;
  const k =
    tooFine || pitch >= MIN_TICK_PITCH
      ? 1
      : ([10, 5, 2, 1].find((f) => wide(f) && divides(f)) ?? [5, 10, 2, 1].find(wide) ?? 10);
  const steps = spec.ticksEvery === null ? [] : stepsBetween(min, max, unit * k);
  const ends =
    spec.ticksEvery === null
      ? []
      : [min, max].filter((v) => !steps.some((g) => Math.abs(g - v) < 1e-9));
  // A step tick that would crowd an end's own tick (10 beside 11: under 8 px apart) is left out:
  // every drawn tick keeps the minimum pitch from its neighbours.
  const grid = steps.filter((g) => ends.every((e) => Math.abs(x(g) - x(e)) >= MIN_TICK_PITCH));
  const thinned = [...grid, ...ends].sort((a, b) => a - b);
  const ticks = thinned.length > 2 ? thinned : keptTicks(spec, unit * k, inner, MIN_TICK_PITCH);
  const y = PATH_Y;
  return (
    <svg
      className="ni-numberline ni-ord__path"
      width={width}
      height={PATH_H}
      viewBox={`0 0 ${width} ${PATH_H}`}
      aria-hidden="true"
      focusable="false"
    >
      <line
        className="ni-numberline__axis"
        x1={PATH.pad - PATH.cap.from - 2}
        x2={width - PATH.pad + PATH.cap.from + 2}
        y1={y}
        y2={y}
      />
      <path
        className="ni-numberline__cap"
        data-end="min"
        d={`M${PATH.pad - PATH.cap.to} ${y}l${PATH.cap.to - PATH.cap.from} -${PATH.cap.half}v${2 * PATH.cap.half}z`}
      />
      <path
        className="ni-numberline__cap"
        data-end="max"
        d={`M${width - PATH.pad + PATH.cap.to} ${y}l-${PATH.cap.to - PATH.cap.from} -${PATH.cap.half}v${2 * PATH.cap.half}z`}
      />
      {ticks.map((v) => {
        const step = Math.round(v / unit);
        // An end off the step's grid is a long tick of its own (`end`).
        const end = ends.includes(v);
        const rank = end ? 'end' : step % 10 === 0 ? 'ten' : step % 5 === 0 ? 'five' : 'one';
        const h = PATH.half[end ? 'ten' : (rank as 'ten' | 'five' | 'one')];
        return (
          <line
            key={`t${v}`}
            className="ni-numberline__tick"
            data-rank={rank}
            data-step={unit * k}
            data-at={v}
            x1={x(v)}
            x2={x(v)}
            y1={y - h}
            y2={y + h}
          />
        );
      })}
      {(spec.marks ?? []).map((m) => (
        <g key={`m${m.at}`} className="ni-numberline__mark" data-at={m.at}>
          <path
            className="ni-numberline__pointer"
            d={`M${x(m.at)} ${y - PATH_TIP}l-${PATH.pointer / 2} -${PATH.pointer}h${PATH.pointer}z`}
          />
        </g>
      ))}
    </svg>
  );
}
const ROOT_PAD = { x: 8, y: 4 };
const BORDER = 3;
const CHROME = {
  normal: {
    board: { top: 14, x: 24, bottom: 18 },
    cue: 74,
    cueGap: 14,
    tray: { top: 16, bottom: 14, x: 18 },
    gap: 24,
  },
  compact: {
    board: { top: 4, x: 14, bottom: 12 },
    cue: 38,
    cueGap: 12,
    // 16 px over the cards: a picked-up card (lifted 3 px, 2 % bigger) stays ≥ 12 px inside.
    tray: { top: 16, bottom: 12, x: 14 },
    gap: 6,
  },
  // Short picture rows use the outer padding for the card invites instead.
  short: {
    board: { top: 0, x: 12, bottom: 12 },
    cue: 26,
    cueGap: 12,
    tray: { top: 16, bottom: 12, x: 12 },
    gap: 2,
  },
  // Tall and narrow rooms (portrait): the full cue and spacing, the compact sides (the cards get
  // every pixel of the row).
  tall: {
    board: { top: 14, x: 14, bottom: 18 },
    cue: 74,
    cueGap: 14,
    tray: { top: 16, bottom: 14, x: 14 },
    gap: 24,
  },
} as const;
type Chrome = keyof typeof CHROME;
const CHECK_GAP = 24;
/** The same gaps where every pixel counts: 12 px between targets (06 §4), Check a little further. */
const TIGHT_GAP = 12;
const TIGHT_CHECK_GAP = 16;
/** Between two rows of tray cards: the guide's 32 px hand points into a card from there. */
const TRAY_ROW_GAP = 36;
/** Check with its 6 px ledge: until it is measured (its tick, and its word from grade 1 on)… */
const checkBox = (ageMode: AgeMode) => ({
  w: ageMode === 'k' ? 114 : 180,
  h: TARGET_PX[ageMode].big + 6,
});
/** …and compact, the kit's square with the tick alone. */
const smallCheckBox = (ageMode: AgeMode) => ({
  w: TARGET_PX[ageMode].big,
  h: TARGET_PX[ageMode].big + 6,
});
/**
 * How far the guide's hand reaches below a card's bottom edge (kit useInviteHand: the 56 px hand, its
 * fingertip ~18 px up the card, its 8 px bob and 10 px edge margin), so a tray card's invite
 * needs no more room than the layout has.
 */
const HAND_REACH = 57;

interface Plan {
  w: number;
  h: number;
  chrome: Chrome;
  check: 'beside' | 'below';
  /** Bottom room held for the guide's hand under a tray card, so an invite never moves or scrolls. */
  handPad?: number;
}

interface Shape {
  n: number;
  /** Cards in the tray (the unpinned ones). */
  tray: number;
  /** The card widths a card height allows (picture cards: up to what the picture can use). */
  width: (h: number) => { min: number; max: number };
  target: number;
  /** The tallest card worth drawing (picture cards grow to use the room). */
  maxH: number;
  /** Take the compact cue only when it buys at least this much card height (pictures). */
  compactGain: number;
  check: { w: number; h: number };
  /**
   * When set, the plan that fits (room for the guide's hand first) with the best score wins over the
   * tallest card (number-path cards: the widest tick pitch).
   */
  score?: (p: Plan, size: { w: number; h: number }) => number;
  /**
   * With `score`: the room held for the guide's hand under a tray card may be given up for a plan
   * that scores at least this much more (counted pictures under their bar); otherwise it is kept.
   */
  handOptional?: number;
}

function sizeOf(s: Pick<Shape, 'n' | 'tray' | 'check'>, p: Plan) {
  const c = CHROME[p.chrome];
  const row = (k: number) => k * p.w + Math.max(0, k - 1) * CARD_GAP;
  const boardW = row(s.n) + 2 * (c.board.x + BORDER);
  const boardH = 2 * BORDER + c.board.top + c.cue + c.cueGap + p.h + c.board.bottom;
  const trayW = s.tray > 0 ? row(s.tray) + 2 * (c.tray.x + BORDER) : 0;
  const trayH = c.tray.top + c.tray.bottom + 2 * BORDER + p.h;
  // Board and tray share one column (the tray right under the board); Check beside the tray in a
  // column of its own, or below.
  const colW = Math.max(boardW, trayW);
  const width = p.check === 'beside' ? colW + CHECK_GAP + s.check.w : Math.max(colW, s.check.w);
  const bottomH = p.check === 'beside' ? Math.max(trayH, s.check.h) : trayH + c.gap + s.check.h;
  // Below the tray's cards: its padding and border, then Check (when below) and the widget's edge.
  const underTray =
    c.tray.bottom + BORDER + ROOT_PAD.y + (p.check === 'below' ? c.gap + s.check.h : 0);
  return {
    w: width + 2 * ROOT_PAD.x,
    h: boardH + c.gap + bottomH + 2 * ROOT_PAD.y,
    hand: s.tray > 0 ? Math.max(0, HAND_REACH - underTray) : 0,
  };
}

/**
 * Keep the tray on one line, with Check alongside when the room is short.
 * A pinned sequence can span that entire row, including Check's column.
 * In portrait use equal-length rows where possible, each with its own cue.
 */
function pictureRows(s: Pick<Shape, 'n' | 'tray' | 'check'>, room: WidgetRoom, target: number) {
  const tall = room.height > room.width;
  const boardGap = tall ? CARD_GAP : TIGHT_GAP;
  const capacity = Math.floor((rowsWidth(room) + boardGap) / (target + boardGap));
  let columns = s.n;
  if (columns > capacity) {
    // The tray may contain only the missing end of a repeat. Balance whole rows.
    columns = capacity;
    while (columns > 1 && s.n % columns !== 0) columns--;
    if (columns === 1) columns = capacity;
  }
  if (!columns || columns > capacity) return null;
  return rowsOf(s, room, target, { columns, boardGap, gap: CARD_GAP, checkGap: CHECK_GAP });
}

/**
 * The room of number-line cards whose numbers leave the usual row no room for their lines, or Check
 * none under it (#333): the first that `holds` them. A short room keeps one row, its gaps down to the
 * 12 px between targets (06 §4), beside a compact Check where the whole one leaves too little. A
 * tall room has as few rows as do, of boxes and of cards alike.
 */
function lineRows(
  s: Pick<Shape, 'n' | 'tray' | 'check'>,
  smallCheck: Shape['check'],
  room: WidgetRoom,
  target: number,
  holds: (card: { w: number; h: number }) => boolean,
) {
  if (room.height > room.width) {
    for (let rows = 2; rows <= s.n; rows++) {
      const columns = Math.ceil(s.n / rows);
      const by = { boardGap: CARD_GAP, gap: CARD_GAP, checkGap: CHECK_GAP };
      const plan = rowsOf(s, room, target, { ...by, columns, trayColumns: columns });
      if (plan && holds(plan)) return { ...plan, smallCheck: false };
    }
    return null;
  }
  const by = { columns: s.n, boardGap: TIGHT_GAP, gap: TIGHT_GAP, checkGap: TIGHT_CHECK_GAP };
  for (const check of [s.check, smallCheck]) {
    const plan = rowsOf({ ...s, check }, room, target, by);
    if (plan && holds(plan)) return { ...plan, smallCheck: check === smallCheck };
  }
  return null;
}

/** What rows of cards have to share in a room: its width less the board's sides. */
const rowsWidth = (room: WidgetRoom) =>
  room.height > room.width
    ? room.width - 2 * (ROOT_PAD.x + BORDER + CHROME.tall.board.x)
    : room.width - 2 * (BORDER + CHROME.short.board.x);

/** The biggest cards in rows of `columns` boxes over a tray `trayColumns` wide (absent: one row). */
function rowsOf(
  s: Pick<Shape, 'n' | 'tray' | 'check'>,
  room: WidgetRoom,
  target: number,
  by: { columns: number; boardGap: number; gap: number; checkGap: number; trayColumns?: number },
) {
  const { columns, boardGap, gap, checkGap } = by;
  const tall = room.height > room.width;
  const chrome = tall ? (room.height >= 900 ? 'tall' : 'compact') : 'short';
  const c = CHROME[chrome];
  const width = rowsWidth(room);
  const rows = Math.ceil(s.n / columns);
  const trayRow = Math.min(Math.max(1, s.tray), by.trayColumns ?? s.n);
  const trayRows = Math.ceil(Math.max(1, s.tray) / trayRow);
  const check = tall ? 'below' : 'beside';
  const trayWidth = width - (tall ? 0 : checkGap + s.check.w);
  const maxW = Math.floor(
    Math.min((width + boardGap) / columns - boardGap, (trayWidth + gap) / trayRow - gap),
  );
  const spare =
    room.height -
    (tall ? 2 * ROOT_PAD.y : 0) -
    4 * BORDER -
    c.board.top -
    c.board.bottom -
    rows * c.cue -
    (2 * rows - 1) * c.cueGap -
    c.gap -
    c.tray.top -
    c.tray.bottom -
    (trayRows - 1) * TRAY_ROW_GAP -
    (tall ? c.gap + s.check.h : 0);
  const h = Math.floor(Math.min(200, spare / (rows + trayRows), maxW * 1.6));
  if (
    h < target ||
    maxW < target ||
    (!tall && h + c.tray.top + c.tray.bottom + 2 * BORDER < s.check.h)
  )
    return null;
  return { w: maxW, h, chrome, check, boardGap, gap, checkGap, columns, trayRows } as const;
}

/**
 * The biggest card that fits the room with room held for the guide's hand under a tray card: the
 * tallest card, Check beside the tray when it fits, the widest card its picture can use; the full
 * cue unless the compact one buys clearly bigger cards (or the full one fits nothing). Nothing
 * fits: the smallest layout (the area then scrolls; targets never shrink below the minimum).
 */
function planLayout(s: Shape, room: WidgetRoom | null): Plan {
  const W = room?.width ?? 1180;
  const H = room?.height ?? Number.POSITIVE_INFINITY;
  const best = (chrome: Chrome, withHand: boolean): Plan | null => {
    for (let h = s.maxH; h >= s.target; h -= 2) {
      const { min, max } = s.width(h);
      for (const check of ['beside', 'below'] as const) {
        for (let w = max; w >= min; w = w > min && w - 4 < min ? min : w - 4) {
          const p = { w, h, chrome, check };
          const size = sizeOf(s, p);
          if (size.w <= W + 0.5 && size.h + (withHand ? size.hand : 0) <= H + 0.5) {
            return { ...p, handPad: withHand ? size.hand : 0 };
          }
          if (w === min) break;
        }
      }
    }
    return null;
  };
  if (s.score) {
    const score = s.score;
    let held: { plan: Plan; score: number } | null = null;
    for (const withHand of [true, false]) {
      let top: Plan | null = null;
      let topScore = Number.NEGATIVE_INFINITY;
      for (const chrome of ['normal', 'tall', 'compact'] as const) {
        for (let h = s.maxH; h >= s.target; h -= 2) {
          const { min, max } = s.width(h);
          for (const check of ['beside', 'below'] as const) {
            // 1 px steps: a number-path card takes every pixel of width the row allows.
            for (let w = max; w >= min; w -= 1) {
              const p = { w, h, chrome, check };
              const size = sizeOf(s, p);
              if (size.w <= W + 0.5 && size.h + (withHand ? size.hand : 0) <= H + 0.5) {
                const v = score(p, size);
                if (v > topScore + 0.01) {
                  top = { ...p, handPad: withHand ? size.hand : 0 };
                  topScore = v;
                }
                break;
              }
              if (w === min) break;
            }
          }
        }
      }
      if (!s.handOptional) {
        if (top) return top;
        continue;
      }
      // Room for the guide's hand is given up only for a clearly better plan.
      if (withHand) {
        held = top ? { plan: top, score: topScore } : null;
        continue;
      }
      if (top && (!held || topScore > held.score + s.handOptional)) return top;
      if (held) return held.plan;
    }
  }
  for (const withHand of [true, false]) {
    const normal = best('normal', withHand);
    const compact = best('compact', withHand);
    if (normal && (!compact || compact.h < normal.h + s.compactGain)) return normal;
    if (compact) return compact;
  }
  const smallest = { w: s.width(s.target).min, h: s.target, chrome: 'compact' as const };
  const beside = { ...smallest, check: 'beside' as const };
  return sizeOf(s, beside).w <= W + 0.5 ? beside : { ...smallest, check: 'below' };
}

/** A card's own label as it reads: no spaces around it ('' is a blank one). */
const labelOf = (it: Item) => it.label?.trim();

/**
 * The numbers a card prints, in reading order: its own label and its line's, at the mark. The one
 * rule for its face, its name and its size (#333). A blank label prints nothing, and a number given
 * twice is printed once: at the mark, or, a fraction, as the card's own, which is said in words.
 */
const printedOn = (it: Item): { own?: string | undefined; mark?: string | undefined } => {
  const own = labelOf(it) || undefined;
  const at = it.stimulus?.kind === 'number-line' ? it.stimulus.marks?.[0]?.label?.trim() : '';
  const mark = at || undefined;
  if (own === undefined || own !== mark) return { own, mark };
  return fractionLabel(own) ? { own } : { mark };
};

/**
 * A number line on a card keeps its ticks and mark (the place is the picture) but not its tick
 * numerals: drawn card-small they would be unreadable, and the card's own numeral (or the mark's
 * label) names it. Text a card shows is then exactly its name (axe label-content-name-mismatch).
 */
const cardPicture = (it: Item): StimulusSpec | null => {
  const spec = it.stimulus;
  if (!spec || spec.kind === 'none') return null;
  if (spec.kind !== 'number-line') return spec;
  const label = printedOn(it).mark;
  const marks = spec.marks?.map(({ label: _, ...mark }) => (label ? { ...mark, label } : mark));
  return { ...spec, labelsEvery: null, marks };
};

/** A card's label as drawn: a fraction "a/b" stacked (K02 slice 5a), anything else as it is. */
const fracGlyph = (label: string | undefined) => {
  const f = fractionLabel(label);
  return f ? <FracNumeral a={f.a} b={f.b} className="ni-ord__fracnum" drawn /> : label;
};

/** The same on one line: a fraction as drawn content too, since the card's name says it in words. */
const lineGlyph = (label: string | undefined) =>
  fractionLabel(label) ? <span className="ni-ord__linefrac" data-n={label} /> : label;

// ---------- art ----------

/** A pebble for the direction cue (decorative; the cue row carries the name). */
function CuePebble({ size }: { size: number }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className="ni-ord__pebble"
    >
      <path
        d="M8 36c0-14 11-26 25-26 13 0 23 9 23 22 0 13-10 22-24 22S8 49 8 36Z"
        fill="var(--color-sunshine)"
        stroke="var(--color-sunshine-deep)"
        strokeWidth="4"
      />
      {/* Felt, not gloss: a cream running stitch set in from the edge. */}
      <path
        d="M15 36c0-10 8-19 18-19 9 0 16 6 16 15 0 9-7 15-17 15S15 45 15 36Z"
        stroke="var(--color-cloud)"
        strokeWidth="2.5"
        strokeDasharray="5 4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

/** A push pin: this card is fixed in its slot. */
function PinIcon() {
  return (
    <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d="M24 30v14" stroke="var(--color-ink)" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M14 8h20l-3 10 6 8H11l6-8-3-10Z"
        fill="var(--color-coral)"
        stroke="var(--color-coral-deep)"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M19 12h10" stroke="var(--color-cloud)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const byData = (root: HTMLElement, key: string, value: string) =>
  [...root.querySelectorAll<HTMLElement>(`[data-${key}]`)].find(
    (el) => el.dataset[key.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())] === value,
  );

interface Flight {
  item: Item;
  from: DOMRect;
  to: DOMRect;
  moving: boolean;
}

/** Where a demo invite points: a card (in the tray or placed) or an empty slot. */
type Cue = { kind: 'card'; id: string } | { kind: 'slot'; slot: number };

function initialSlots(config: Config): (string | null)[] {
  const slots: (string | null)[] = config.items.map(() => null);
  for (const [slot, id] of Object.entries(config.fixed ?? {})) slots[Number(slot)] = id;
  return slots;
}

export function OrderWidget({
  config,
  tier,
  disabled,
  onResponse,
  onInteract,
  demo,
}: WidgetProps<Config>) {
  const t = useNarrationText();
  const { say, sayNumber } = useSpeech();
  const { speakOnTap, ageMode, textLabels } = useUiPreferences();
  const reduced = useReducedMotion();
  const trace = useInteractionTrace(onInteract);
  const alive = useAlive();
  const pause = useDemoPause();

  const [slots, setSlots] = useState<(string | null)[]>(() => initialSlots(config));
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const [highlight, setHighlight] = useState<string | null>(null);
  const [invite, setInvite] = useState<WidgetAction | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const checkRef = useRef<HTMLSpanElement | null>(null);
  const room = useWidgetRoom(rootRef);
  // Drawn-to-size card pictures (blocks, strips) share one scale: size is never a false cue. Lines
  // take no part in it (#333): a line is no size to compare with a strip, whose scale would shrink
  // its number under 32 px, and `cardLine` already draws every line of a set alike.
  const sharedPictures = useSharedScale();

  const interactive = !disabled && !demoBusy;
  const fixed = config.fixed ?? {};
  const fixedSlots = new Set(Object.keys(fixed).map(Number));
  const fixedIds = new Set(Object.values(fixed));
  const itemById = new Map(config.items.map((it) => [it.id, it]));
  const n = config.items.length;
  const complete = slots.every((s) => s !== null);

  const itemName = (it: Item) => {
    // The numbers it prints, then a "?" as missing, as the pictures' own names say them (#238). Its
    // own fraction is named as it is said ("three eighths"), never "3/8" (03 §8.3).
    const { own, mark } = printedOn(it);
    const frac = fractionLabel(own);
    const printed = [frac ? fractionWords(t, frac.a, frac.b) : own, mark].filter((l) => l);
    if (printed.length > 0) {
      const given = printed.filter((l) => l !== '?');
      return [...given, ...(given.length < printed.length ? [t('ui.widget.missing')] : [])].join(
        ' ',
      );
    }
    // A blank card is told apart by its place: it does not show its value, so its name does not.
    return it.stimulus?.kind === 'coins'
      ? describeCoins(it.stimulus.coins, it.stimulus.bills ?? [], t)
      : it.stimulus || it.label !== undefined
        ? t('ui.order.picture', { n: config.items.indexOf(it) + 1 })
        : String(it.value);
  };
  /**
   * `hearOnly`: the tap does nothing else (a pinned card). It and a worked solution's move (`byDemo`,
   * the lesson's narration) speak whatever speakOnTap says (owner's decision, 2026-12-04).
   */
  const speakItem = (it: Item, byDemo = false, hearOnly = false) => {
    if (!speakOnTap && !hearOnly && !byDemo) return;
    // Numerals speak their name (06 §5): the numeral the card shows, which need not be the value
    // it sorts by (FRA.08.t4 shows a part count and sorts by piece size). A card of objects names
    // its thing ("apple"), never how many or how much: a picture's quantity is the child's to find.
    const label = labelOf(it);
    const frac = fractionLabel(label);
    if (frac) say('ui.frac.value', { f: `${frac.a}/${frac.b}` });
    else if (label !== undefined && isNumeral(label)) sayNumber(Number(label));
    else if (label === undefined && !it.stimulus) sayNumber(it.value);
    else if (it.stimulus?.kind === 'objects') say(spriteNameKey(it.stimulus.set.sprite));
    // Money (MON.08, PR #132 review): an amount card says its amount; a purse card says how many
    // pieces it shows, never their total. On a child's tap only: a demo move plays under its own
    // lesson line, which a card's speech would cut off (review round 2). The cards above speak
    // in a demo as they did before (review round 3).
    else if (byDemo) return;
    else if (label !== undefined && /^\d+¢$/.test(label)) {
      say('ui.money.amount', { cents: Number.parseInt(label, 10) });
    } else if (it.stimulus?.kind === 'coins') {
      const n = it.stimulus.coins.length + (it.stimulus.bills?.length ?? 0);
      say(n === 1 ? 'ui.coin.count-one' : 'ui.coin.count', { n });
    }
  };

  /** Puts an item in a slot: its old slot frees up and the slot's occupant goes back to the tray. */
  const placeIn = (id: string, k: number) => {
    if (fixedSlots.has(k) || fixedIds.has(id) || k < 0 || k >= n) return;
    const next = slotsRef.current.map((x, i) => (x === id && !fixedSlots.has(i) ? null : x));
    next[k] = id;
    slotsRef.current = next;
    setSlots(next);
  };

  // A move replaces the focused node. Follow the card between tray and board.
  const focusMove = useRef<{ key: 'placed' | 'card'; id: string } | null>(null);
  useLayoutEffect(() => {
    const move = focusMove.current;
    focusMove.current = null;
    if (move && rootRef.current)
      byData(rootRef.current, move.key, move.id)?.focus({ preventScroll: true });
  });

  const dnd = useDragToTarget<string, SlotId>({
    disabled: !interactive,
    trace,
    // One card per slot: a full slot takes no card until its card is tapped back to the tray.
    // Keyboard play therefore jumps straight to the first empty slot.
    canPlace: (_item, target) => slotsRef.current[slotIndex(target)] === null,
    onSelect: (id) => {
      const it = id === null ? undefined : itemById.get(id);
      if (it) speakItem(it);
    },
    onPlace: ({ item, target, via }) => {
      if (via === 'keyboard') focusMove.current = { key: 'placed', id: item };
      // A drag or answer invite follows the row (its cue moves on by itself); a highlight ends.
      setInvite((cur) => (cur?.op === 'highlight' ? null : cur));
      placeIn(item, slotIndex(target));
    },
  });

  const sendBack = (k: number, keyboard: boolean) => {
    const id = slots[k];
    if (!interactive || id === null || id === undefined || fixedSlots.has(k)) return;
    if (keyboard) focusMove.current = { key: 'card', id };
    trace('undo', id);
    // A tapped card speaks wherever it lies (06 §5), in a box as in the tray.
    const it = itemById.get(id);
    if (it) speakItem(it);
    const next = [...slotsRef.current];
    next[k] = null;
    slotsRef.current = next;
    setSlots(next);
  };

  const submit = useSubmitGuard(() => {
    if (!interactive || !complete) return false;
    const model = formatModel('order');
    if (!model) return false;
    let state = model.initialState(config);
    slots.forEach((id, slot) => {
      if (id !== null && !fixedSlots.has(slot)) {
        state = model.apply(state, { op: 'drag', args: { id, slot } });
      }
    });
    const response = model.toResponse(state);
    if (!response) return false;
    setInvite(null);
    onResponse(response);
    return true;
  });

  /** The slots the model's solution fills for an `answer {values}` action, or null. */
  const solutionSlots = (action: WidgetAction): (string | null)[] | null => {
    const model = formatModel('order');
    if (!model) return null;
    const state = model.apply(model.initialState(config), action);
    if (model.toResponse(state) === null || !('slots' in state)) return null;
    return state.slots as (string | null)[];
  };

  // ---------- demo mode (03 §6.3) ----------

  const rectOf = (pick: (root: HTMLElement) => HTMLElement | undefined) => {
    const root = rootRef.current;
    return root ? (pick(root)?.getBoundingClientRect() ?? null) : null;
  };
  /** Flies an item's card to slot k (instant with reduced motion), then places it. */
  const demoDrag = async (id: string, k: number) => {
    const it = itemById.get(id);
    if (!it || fixedSlots.has(k) || fixedIds.has(id) || k < 0 || k >= n) return;
    setHighlight(id);
    speakItem(it, true);
    await pause(350);
    if (!alive.current) return;
    const from = rectOf((r) => byData(r, 'card', id) ?? byData(r, 'placed', id));
    const to = rectOf((r) => byData(r, 'slot-pad', String(k)));
    if (!reduced && from && to) {
      setFlight({ item: it, from, to, moving: false });
      await wait(20);
      if (!alive.current) return;
      setFlight({ item: it, from, to, moving: true });
      await wait(FLY_MS);
      if (!alive.current) return;
    }
    placeIn(id, k);
    setFlight(null);
    setHighlight(null);
    await pause(200);
  };

  useWidgetDemo(demo, {
    ops: OPS,
    play: async (action) => {
      setDemoBusy(true);
      setInvite(null);
      try {
        if (action.op === 'drag') {
          const id = action.args?.id;
          const k = Number(action.args?.slot);
          if (typeof id === 'string' && Number.isInteger(k)) await demoDrag(id, k);
        } else if (action.op === 'highlight') {
          const id = action.args?.id;
          const it = typeof id === 'string' ? itemById.get(id) : undefined;
          if (!it) return;
          setHighlight(it.id);
          speakItem(it, true);
          await pause(1200);
          if (alive.current) setHighlight(null);
        } else if (action.op === 'answer') {
          // The model decides which item goes where (equal values may swap, fixed slots stay).
          const target = solutionSlots(action);
          if (!target) return;
          for (let k = 0; k < target.length; k++) {
            const id = target[k];
            if (id === null || id === undefined || fixedSlots.has(k)) continue;
            if (slotsRef.current[k] === id) continue;
            await demoDrag(id, k);
            if (!alive.current) return;
          }
        }
      } finally {
        setFlight(null);
        setDemoBusy(false);
      }
    },
    invite: (action) => setInvite(action),
  });

  /** The one control the invite rings, only while the child can act (03 §6.3). */
  const cue: Cue | null = (() => {
    if (!invite || !interactive) return null;
    const args = invite.args ?? {};
    /** Card `id` for slot k: the card until the child picks it up, then the slot. */
    const cardThenSlot = (id: string, k: number): Cue | null => {
      if (!itemById.has(id) || fixedIds.has(id) || fixedSlots.has(k) || k < 0 || k >= n) {
        return null;
      }
      if (slots[k] === id) return null;
      if (dnd.selected !== id) return { kind: 'card', id };
      // Picked up: the slot, or (taken by another card) that card, to tap back to the tray.
      const occupant = slots[k];
      return occupant === null || occupant === undefined
        ? { kind: 'slot', slot: k }
        : { kind: 'card', id: occupant };
    };
    switch (invite.op) {
      case 'highlight':
        return typeof args.id === 'string' && itemById.has(args.id)
          ? { kind: 'card', id: args.id }
          : null;
      case 'drag': {
        const k = Number(args.slot);
        return typeof args.id === 'string' && Number.isInteger(k) ? cardThenSlot(args.id, k) : null;
      }
      case 'answer': {
        const target = solutionSlots(invite);
        if (!target) return null;
        // Cards of one value are interchangeable (the format accepts either): a box is right when
        // it holds the value that belongs there, whichever card shows it.
        const val = (id: string | null | undefined) =>
          id === null || id === undefined ? undefined : itemById.get(id)?.value;
        const k = target.findIndex((id, i) => !fixedSlots.has(i) && val(slots[i]) !== val(id));
        if (k < 0) return null;
        // The card to move: one of that value not already lying where its value belongs; the one
        // the child has picked up, when it is such a card.
        const settled = new Set(slots.filter((id, i) => val(id) === val(target[i])));
        const fits = (it: Item) =>
          it.value === val(target[k]) && !settled.has(it.id) && !fixedIds.has(it.id);
        const held = dnd.selected === null ? undefined : itemById.get(dnd.selected);
        const id = (held && fits(held) ? held : config.items.find(fits))?.id ?? target[k];
        return id === null || id === undefined ? null : cardThenSlot(id, k);
      }
      default:
        return null;
    }
  })();
  const cueKey = cue === null ? '' : cue.kind === 'card' ? `card:${cue.id}` : `slot:${cue.slot}`;
  const cardLit = (id: string) => highlight === id || (cue?.kind === 'card' && cue.id === id);

  // ---------- layout ----------

  const baseTarget = MIN_TARGET_PX[ageMode];
  const [checkSize, setCheckSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = checkRef.current;
    if (!el) return;
    const measure = () => {
      // A compact Check says nothing of the whole one's size, which the plan starts from.
      if (el.querySelector('.ni-check--compact')) return;
      const r = el.getBoundingClientRect();
      // The button's ledge sits below its box (margin).
      const next = { w: Math.ceil(r.width), h: Math.ceil(r.height) + 6 };
      setCheckSize((c) => (c && c.w === next.w && c.h === next.h ? c : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const hasPictures = config.items.some((it) => it.stimulus && it.stimulus.kind !== 'none');
  // A stacked fraction is as wide as its longer number.
  const longest = Math.max(
    ...config.items.map((it) => {
      const label = labelOf(it);
      const f = fractionLabel(label);
      return f
        ? Math.max(String(f.a).length, String(f.b).length)
        : (label ?? String(it.value)).length;
    }),
  );
  // The larger screens' numbers read at 40 px, 960 × 600's and a portrait one's at 32 (05 §11).
  const wideRoom = (room?.width ?? 0) >= WIDE_ROOM;
  const lineFloorPx = wideRoom ? 40 : 32;
  const widest = (which: 'own' | 'mark', px: number) =>
    Math.max(0, ...config.items.map((it) => labelWidthPx(printedOn(it)[which] ?? '', px)));
  /** The least room for a card's line: its widest number, and a short line's length beside it. */
  const markRoomW = Math.ceil(widest('mark', lineFloorPx));
  const lineRoomW = markRoomW + SHORT_LINE;
  /** The very least, where a line prints a number: the shortest line and its two end rooms. */
  const leastRoomW = (air: number) =>
    markRoomW > 0
      ? LEAST_LINE +
        Math.max(markRoomW + air, 2 * Math.ceil((LINE_BARE_PAD * lineFloorPx) / PICTURE_NUMERAL_PX))
      : 0;
  const cardPics = config.items.map(cardPicture);
  const lineCards = cardPics.some((spec) => spec?.kind === 'number-line');
  // Fraction labels (K02 slice 5a) are drawn stacked: at a strip's left (a tag above it would
  // make the card too tall for two rows at 960 × 600), or alone on a card two rows high. Among
  // other labels over pictures a fraction is written on their one line, and so are the fractions of
  // a set of lines too many to stand beside them in this room's row (#333).
  const fractions = config.items.every((it) => fractionLabel(labelOf(it)) !== null);
  // The room a fraction takes at its strip's left: its widest number (46 px type) and the gap.
  const stackedW = Math.ceil(longest * 0.62 * FRAC_PX) + 4 + FRAC_SIDE_GAP;
  /** The least strip or line beside a stacked fraction. */
  const besideFracW = lineCards ? Math.max(60, lineRoomW, leastRoomW(END_ROOM_AIR.most)) : 176;
  const shape = {
    n,
    tray: n - fixedIds.size,
    check: checkSize ?? checkBox(ageMode),
  };
  /** Whether this room holds one row of cards this big, with Check beside the tray or below. */
  const rowFits = (w: number, h: number) =>
    !room ||
    (['beside', 'below'] as const).some((check) => {
      const size = sizeOf(shape, { w, h, chrome: 'compact', check });
      return size.w <= room.width + 0.5 && size.h <= room.height + 0.5;
    });
  const stackedH = Math.max(
    baseTarget,
    Math.ceil(1.8 * FRAC_PX) + 2 * (lineCards ? PIC_PAD_Y_TIGHT : PIC_PAD),
  );
  const fracSide =
    fractions &&
    hasPictures &&
    !(lineCards && !rowFits(stackedW + 2 * CARD_PAD + besideFracW, stackedH));
  const fracSideW = fracSide ? stackedW : 0;
  const tagRow = hasPictures && !fracSide && config.items.some((it) => printedOn(it).own);
  // Cards with a number of their own beside or above a line that prints another at its mark (#333).
  const ownAndMark = (tagRow || fracSide) && config.items.some((it) => printedOn(it).mark);
  const words =
    !hasPictures &&
    !fractions &&
    config.items.some((it) => labelOf(it) && !drawsAsNumeral(labelOf(it)));
  // A fraction card is at least as tall as its stacked fraction needs (two 0.8 em rows and the
  // bar, inside the card's padding), so its digits never drop under 28 px.
  const target =
    fractions && !tagRow
      ? stackedH
      : ownAndMark
        ? Math.max(baseTarget, wideRoom ? TAGGED_LINE_MIN_H_WIDE : TAGGED_LINE_MIN_H)
        : baseTarget;
  /** The least width of a line card with its numbers in the usual row. */
  const usualLineW = (air: number) =>
    ownAndMark
      ? Math.max(lineRoomW, Math.ceil(widest('own', TAG_H)) + MIN_TICK_PITCH) + 2 * PIC_PAD
      : Math.max(
          markRoomW > 0 ? leastRoomW(air) + 2 * PIC_PAD : 0,
          tagRow ? Math.ceil(widest('own', TAG_H)) + 2 * CARD_PAD : 0,
        );
  const leastLineH = Math.max(
    target,
    markRoomW > 0 ? 2 * PIC_PAD_Y_TIGHT + (wideRoom ? NUMBERED_LINE_H_WIDE : NUMBERED_LINE_H) : 0,
  );
  /** The picture box of an h-tall card (its width is the card's less PIC_PAD each side). */
  const picHeight = (h: number) => h - (tagRow ? TAG_PAD_Y + TAG_PAD_BOTTOM + TAG_H : 2 * PIC_PAD);
  /** A legible plan's picture box: 10 px from an untagged card's top and bottom (sides keep 16). */
  const picHeightTight = (h: number) => (tagRow ? picHeight(h) : h - 2 * PIC_PAD_Y_TIGHT);
  // Picture cards are all one size: as wide as the widest picture wants for the card's height (at
  // most 2.4 × the height); a number line takes what width there is (its height is fixed).
  const aspect = Math.min(
    2.4,
    Math.max(
      0.8,
      ...cardPics.map((spec) => {
        if (!spec) return 1;
        const nat = naturalPictureSize(spec, true);
        return nat.flexWidth ? 0.8 : nat.w / Math.max(1, nat.h);
      }),
    ),
  );
  const lines = cardPics.filter(
    (spec): spec is Extract<StimulusSpec, { kind: 'number-line' }> => spec?.kind === 'number-line',
  );
  /** The height every line of the set is drawn from: the tallest one's (`cardLine`). */
  const tallestLine = Math.max(1, ...lines.map((spec) => numberLineHeight(spec, true)));
  /** Width a card's number line reads well at: ~22 px a tick at full size (plus end room). */
  const lineWidth = (h: number) =>
    Math.max(
      0,
      ...lines.map((spec) => {
        const span = spec.max - spec.min;
        const ticks = Math.min(40, span / (spec.ticksEvery ?? span / 10));
        const scale = Math.min(1, picHeight(h) / tallestLine);
        return Math.round(scale * (2 * LINE_BARE_PAD + ticks * 22)) + 2 * PIC_PAD;
      }),
    );
  /** A numeral card fits its longest label at ≥ 32 px (0.62 em a digit). */
  const numeralW = (h: number) =>
    Math.max(h, Math.ceil(longest * 0.62 * (fractions ? FRAC_PX : 32)) + 2 * FACE_MARGIN);

  const cardWidth =
    (pictures: boolean, picAspect = aspect) =>
    (h: number) => {
      if (words) {
        const w = Math.max(h, longest * 14 + 2 * CARD_PAD + 8);
        return { min: w, max: w };
      }
      // Cards may be up to 1.6 × as wide as tall where the row has room (06 §1: use the room).
      if (!pictures) {
        const w = numeralW(h);
        return { min: w, max: Math.max(w, Math.round(1.6 * h)) };
      }
      // A strip with its fraction at its left: the strip is short, so the card's height does not
      // set its width; it takes what the row has, at least 176 px of strip, or a line's number.
      if (fracSide) {
        const min = fracSideW + 2 * CARD_PAD + besideFracW;
        return { min, max: Math.max(min, Math.round(3.4 * h)) };
      }
      const pic = Math.min(
        Math.round((fracSide ? 3.4 : 2.4) * h),
        Math.max(h, Math.round(picHeight(h) * picAspect) + 2 * PIC_PAD + fracSideW),
      );

      if (lines.length === 0) return { min: pic, max: Math.max(pic, Math.round(1.6 * h)) };
      if (ownAndMark) {
        // Two numbers take what width the row allows, at least the wider one's at 32 px.
        const min = Math.max(pic, usualLineW(END_ROOM_AIR.least));
        return { min, max: Math.max(min, 3 * h) };
      }
      const max = Math.max(pic, usualLineW(END_ROOM_AIR.most), Math.min(3 * h, lineWidth(h)));
      const min = Math.max(pic, usualLineW(END_ROOM_AIR.least), Math.round(1.4 * h));
      return { min: Math.min(max, min), max };
    };
  /** Own numbers too long for a card this wide at 40 px are 32 there, however tall it is (#333). */
  const longTagsIn = (w: number) => tagRow && !wideRoom && widest('own', TAG_H) > w - 2 * CARD_PAD;
  /** An h-tall card's lines: a line that prints its number reads it at the floor (#333). */
  const cardLinesAt = (h: number, longTags: boolean) => {
    // The card's own number gives a line that prints another its room, at 32 px.
    const tight =
      longTags || (tagRow && ownAndMark && !wideRoom)
        ? h - 2 * PIC_PAD_Y_TIGHT - TAG_H_TIGHT
        : picHeightTight(h);
    return cardLine(lines, { normal: longTags ? tight : picHeight(h), tight }, lineFloorPx);
  };
  /** Whether a packed card holds its own number, and a line of three ticks with its mark's. */
  const holdsNumbers = ({ w, h }: { w: number; h: number }) => {
    const inner = w - 2 * CARD_PAD;
    const drawn = cardLinesAt(h, longTagsIn(w));
    const { crowded, tight, usual } = cardLineRoom(
      lines,
      drawn,
      inner,
      MIN_TICK_PITCH,
      lineFloorPx,
    );
    return (
      widest('own', wideRoom ? TAG_H : SIDE_TAG_PX) <= inner &&
      drawnLength(drawn, crowded ? tight : usual, inner) >= LEAST_LINE
    );
  };
  // Line cards too wide for one row in this room, with Check in it too, get rows of their own
  // (#333): decided by what the cards print and the room, never by what one hides, and for the
  // whole set at once.
  const linePack =
    room && lineCards && !fracSide && !rowFits(cardWidth(true)(leastLineH).min, leastLineH)
      ? lineRows(shape, smallCheckBox(ageMode), room, leastLineH, holdsNumbers)
      : null;
  /** Inside a card: its 5 px padding and 3 px border each side (a strip card fills it). */
  const cardInset = 2 * (fracSide || linePack ? CARD_PAD : PIC_PAD);
  /** A plan's content covers ≥ 62 % of a bounded room (60 % measured, with a margin). */
  const covers = (size: { w: number; h: number }) =>
    room !== null &&
    Number.isFinite(room.height) &&
    (size.w * size.h) / (room.width * room.height) >= 0.62;
  /** The drawn pitch between a card's unit ticks under a plan (the tightest of the cards). */
  const linePitch = (p: Pick<Plan, 'w' | 'h'>) => {
    const w = p.w - cardInset - fracSideW;
    const scale = Math.min(1, picHeight(p.h) / tallestLine);
    return Math.min(
      ...lines.map((spec) => {
        const span = spec.max - spec.min;
        return (w - 2 * LINE_BARE_PAD * scale) / Math.max(1, span / (spec.ticksEvery ?? span));
      }),
    );
  };
  /** How much of its natural size a card's path is drawn at under a plan. */
  const lineScale = (p: Pick<Plan, 'h'>) => Math.min(1, picHeight(p.h) / tallestLine);
  const planFor = (pictures: boolean) =>
    planLayout(
      {
        n,
        tray: n - fixedIds.size,
        width: cardWidth(pictures),
        // No lower than a line's number reads at.
        target: leastLineH,
        // Picture cards grow to 2.2 × the target where the room allows (a ten-frame, blocks or
        // a number line read at that size); numeral cards to 1.8 ×.
        maxH: pictures ? Math.round(Math.max(target * 2.2, 150)) : Math.round(target * 1.8),
        compactGain: pictures ? 12 : Number.POSITIVE_INFINITY,
        // Number-path cards: a plan that covers ≥ 60 % of the room if any does, then one whose
        // unit ticks are ≥ 8 px apart (every tick drawn) if any is, then the biggest path (a
        // path whose unit ticks would be closer keeps only its 5s and 10s, so it is the size that
        // makes it readable); other cards: the plan that covers the most of the room (06 §1),
        // the full cue unless the compact one buys clearly more.
        score:
          pictures && lines.length > 0
            ? (p, size) =>
                (covers(size) ? 1000 : 0) +
                (linePitch(p) >= MIN_TICK_PITCH ? 500 : 0) +
                lineScale(p) * 100
            : (p, size) => size.w * size.h * (p.chrome === 'compact' ? 1 : 1.15),
        check: shape.check,
      },
      room,
    );
  // Every card keeps its picture at every size: a number-path card is the path (CMP.06's hint
  // points at it), drawn with every unit tick and its numeral, as wide as the row allows.
  const pictures = hasPictures;
  // A plain line of more than five objects may wrap into two rows of reading order (as tap-count
  // wraps lines) when that draws every card bigger, unless the set's look is the point (spread
  // versus bunched, drawn big: compare.sets conflict items keep their pictures as given).
  const lookMatters = cardPics.some(
    (spec) => spec?.kind === 'objects' && (spec.set.layout !== 'line' || spec.set.sizeVaries),
  );
  const cardLayouts = (wrap: boolean) =>
    cardPics.map((spec) => {
      const layout = spec ? countLayout(spec, true) : null;
      return layout &&
        wrap &&
        spec?.kind === 'objects' &&
        layout.height === 1 &&
        layout.objects.length > 5
        ? wrapLine(layout, 5)
        : layout;
    });
  const flatLayouts = cardLayouts(false);
  const wrappedLayouts = lookMatters ? flatLayouts : cardLayouts(true);
  // The ways to draw every card's counted picture (one way for all cards: size is never a cue).
  // Beyond the plain and wrapped ones, two only a legible plan takes: a double ten-frame's two
  // frames side by side, and groups on tight plates of at most two rows (left group first).
  const legibleVariants = [
    flatLayouts,
    ...(lookMatters ? [] : [wrappedLayouts]),
    ...(cardPics.some((s) => s?.kind === 'ten-frame' && s.frames === 2)
      ? [cardPics.map((spec) => (spec ? countLayout(spec, false) : null))]
      : []),
    ...(flatLayouts.some((l) => l?.frames?.some((f) => f.kind === 'plate'))
      ? [flatLayouts.map((l) => (l ? tightPlates(l) : null))]
      : []),
  ];
  const cardBars = config.items.map((it) => countedBarOf(it.stimulus));
  /** The least share of its bar any card's counted thing reaches with `layouts` under a plan. */
  const countedShare = (
    p: Pick<Plan, 'w' | 'h'>,
    layouts: (ObjectLayout | null)[],
    tight: boolean,
    inset = cardInset,
  ) => {
    const w = p.w - inset - fracSideW;
    const h = tight ? picHeightTight(p.h) : picHeight(p.h);
    const cell = Math.min(
      ...layouts.map((l) => (l ? cellToFit(l, w, h) : Number.POSITIVE_INFINITY)),
    );
    let share = Number.POSITIVE_INFINITY;
    layouts.forEach((l, i) => {
      for (const o of l?.objects ?? []) {
        share = Math.min(share, (cell * o.scale) / (cardBars[i] ?? BAR_COUNTED));
      }
    });
    for (const spec of cardPics) {
      // A strip's parts (FitPicture scales the bar frame: 500 px of parts inside 520 × 104).
      if (spec?.kind === 'fraction' && spec.shape === 'bar') {
        const s = Math.min(w / STRIP_FRAME.w, h / STRIP_FRAME.h, 4);
        const part = Math.min(STRIP_FRAME.partsH, STRIP_FRAME.partsW / spec.parts);
        share = Math.min(share, (s * part) / BAR_COUNTED);
      }
      // Base-ten blocks with no numeral (PV.02.t2): a child counts the rods. BaseTenView draws
      // them 14 px wide and 10 px apart, scaled to fit the picture box (FitPicture, at most 1.5 ×).
      if (spec?.kind === 'base-ten' && spec.tens > 0) {
        const nat = naturalPictureSize(spec);
        const s = Math.min(w / nat.w, h / nat.h, 1.5);
        share = Math.min(share, (s * 14) / BAR_ROD_PX, (s * 10) / BAR_ROD_GAP_PX);
      }
    }
    return share;
  };
  const legibleShare = (p: Pick<Plan, 'w' | 'h'>) =>
    Math.max(...legibleVariants.map((v) => countedShare(p, v, true)));
  const plan0 = planFor(pictures);
  // What the plan above draws (plain or wrapped, the larger: the wrap rule below).
  const share0 = Math.max(
    countedShare(plan0, flatLayouts, false),
    countedShare(plan0, wrappedLayouts, false),
  );
  // Under the counted bar (05 §11): the plan that draws the counted things largest, with cards up
  // to 3.4 × as wide as tall, Check below the tray, the picture 10 px from the card's top and
  // bottom (not 16) and, only for a clearly larger draw, no room held for the guide's hand; then,
  // among plans that reach the bar, the one that covers the most of the room. A card set that
  // holds the bar keeps the plan above, so no screen that held it changes.
  const plan1 =
    !pictures || lines.length > 0 || !(share0 < 1 - 0.5 / BAR_COUNTED)
      ? plan0
      : (() => {
          const wide = cardWidth(true);
          const p = planLayout(
            {
              n,
              tray: n - fixedIds.size,
              width: (h) => {
                const r = wide(h);
                return { min: r.min, max: Math.max(r.max, Math.round(3.4 * h)) };
              },
              target,
              maxH: Math.max(Math.round(Math.max(target * 2.2, 150)), 300),
              compactGain: 12,
              score: (q, size) =>
                Math.min(1, legibleShare(q)) * 1e7 +
                size.w * size.h * (q.chrome === 'compact' ? 1 : 1.15),
              // 5 % more of the bar (the coverage term stays under 1e6).
              handOptional: 5e5,
              check: shape.check,
            },
            room,
          );
          return legibleShare(p) > share0 ? p : plan0;
        })();
  // A full row can run out of width (pinned patterns), height (double frames),
  // or space inside a card (small sets and strips).
  const packedInset = 18;
  const reflow = (() => {
    if (!room || !pictures || tagRow || fracSide || lines.length) return null;
    const size = sizeOf(shape, plan1);
    const share = plan1 === plan0 ? share0 : legibleShare(plan1);
    const fits = size.w <= room.width && size.h <= room.height;
    // Counted pieces must reach the full floor. The half-pixel allowance
    // above can leave fraction parts at 21.875 px in a short room.
    if (fits && share >= 1) return null;
    const variants = [...legibleVariants];
    if (
      flatLayouts.every(
        (l) => l && l.frames.length >= 2 && l.frames.every((f) => f.kind === 'plate'),
      )
    ) {
      variants.push(flatLayouts.map((l) => l && stackedPlates(l)));
    }
    const packed = pictureRows(shape, room, target);
    if (!packed) return null;
    const ratio = (v: (ObjectLayout | null)[]) => countedShare(packed, v, true, packedInset);
    const layouts = variants.reduce((a, b) => (ratio(b) > ratio(a) ? b : a));
    return fits && ratio(layouts) <= share ? null : { plan: packed, layouts };
  })();
  const packed = reflow?.plan ?? linePack;
  const plan: Plan = packed ?? plan1;
  // A tight tray has no space below for the kit's full-size pointer. Point into
  // each card from the gap between rows instead. Empty boxes still use the kit.
  const packedCard = packed && cue?.kind === 'card' ? cue.id : null;
  const pointer = (id: string, direction: 'up' | 'down') =>
    id === packedCard ? (
      <span className="ni-hand ni-invite-hand ni-ord__pointer" aria-hidden="true">
        <HandPointerIcon direction={direction} />
      </span>
    ) : null;
  const { hand: inviteHand, rootStyle: handRootStyle } = useInviteHand(
    rootRef,
    (root) =>
      cue === null
        ? null
        : cue.kind === 'card'
          ? (byData(root, 'card', cue.id) ?? byData(root, 'placed', cue.id) ?? null)
          : (byData(root, 'slot-pad', String(cue.slot)) ?? null),
    packedCard !== null ? '' : cueKey,
    // An open box is empty: the guide points down into it ("put it here"), the whole hand inside the
    // box, so it covers neither the cue's pebbles and arrow above it nor the tray below it.
    cue?.kind === 'slot' ? 'inside' : undefined,
  );
  const columns = packed?.columns ?? n;
  const rows = Math.ceil(n / columns);
  const legiblePlan = plan !== plan0 && !linePack;
  const picW = plan.w - (reflow ? packedInset : cardInset) - fracSideW;
  const longTags = linePack !== null && longTagsIn(plan.w);
  const cardLines = cardLinesAt(plan.h, longTags);
  const tightTag =
    longTags || (tagRow && ownAndMark && !wideRoom && cardLines.numeralPx !== undefined);
  const picH = legiblePlan ? picHeightTight(plan.h) : cardLines.h;
  /** What stands beside a compact path: the card's own number. */
  const besidePath = (it: Item) => printedOn(it).own ?? '';
  /** The numeral beside a compact path: as wide as the longest one at 32 px (none: no room). */
  const sideChars = Math.max(...config.items.map((it) => besidePath(it).length));
  const sideTagW = sideChars > 0 ? Math.ceil(sideChars * 0.62 * SIDE_TAG_PX) + 2 : 0;
  const compactW = plan.w - 2 * PIC_PAD - (sideTagW > 0 ? sideTagW + SIDE_TAG_GAP : 0);
  /**
   * How a set's paths are drawn, one way for all of them, so equal ranges are equally long: to the
   * card's scale with every unit tick when they are ≥ 8 px apart on every card; otherwise compact
   * paths (`CardPath`) in fixed screen-px ink, each card's numeral beside its own. A compact path
   * has no place for a number at a mark, its numeral reads at 32 px, and a long numeral leaves it no
   * length: a set with such numbers, a stacked fraction beside its lines, or a room that wants 40 px
   * keeps the scaled paths, and only their ticks thin out.
   */
  const lineRoom = cardLineRoom(lines, cardLines, picW, MIN_TICK_PITCH, lineFloorPx);
  const compactLines =
    lineRoom.crowded &&
    !wideRoom &&
    !fracSide &&
    !config.items.some((it) => printedOn(it).mark) &&
    compactW - 2 * PATH.pad >= SHORT_LINE;
  const drawnLine = lineRoom.crowded ? lineRoom.tight : lineRoom.usual;
  const facePicture = (it: Item): StimulusSpec | null => {
    const pic = cardPicture(it);
    if (pic?.kind !== 'number-line' || compactLines) return pic;
    const pitch = tickPitch(pic, drawnLine.length);
    return { ...pic, ticksEvery: thinnedTicks(pic, pitch, MIN_TICK_PITCH) };
  };
  /** The ticks of a line thinned to a step of `every`; every tick of any other. */
  const ticksOf = (pic: StimulusSpec | null | undefined, every: number | null) =>
    pic?.kind === 'number-line' && every !== pic.ticksEvery
      ? keptTicks(pic, every, drawnLength(cardLines, drawnLine, picW), MIN_TICK_PITCH)
      : undefined;
  const cellOf = (layouts: (ObjectLayout | null)[]) =>
    Math.min(...layouts.map((l) => (l ? cellToFit(l, picW, picH) : Number.POSITIVE_INFINITY)));
  const wrap = !lookMatters && cellOf(wrappedLayouts) > cellOf(flatLayouts);
  // A legible plan draws the way that reaches the most of the bar (the first of equals).
  const layouts = reflow
    ? reflow.layouts
    : legiblePlan
      ? legibleVariants.reduce((a, b) =>
          countedShare(plan, b, true) > countedShare(plan, a, true) ? b : a,
        )
      : wrap
        ? wrappedLayouts
        : flatLayouts;
  // Countable pictures share one cell, so a picture's size is never a cue its count doesn't give.
  const sharedCell = cellOf(layouts);
  const layoutOf = new Map(config.items.map((it, i) => [it.id, layouts[i] ?? undefined]));
  // One numeral size for every card, as big as the longest label lets it be (≥ 32 px, 05 §11).
  const numeralPx = Math.max(
    32,
    Math.min(
      64,
      Math.floor(0.55 * plan.h),
      Math.floor((plan.w - 2 * FACE_MARGIN) / (0.62 * longest)),
    ),
  );

  // ---------- render ----------

  const face = (it: Item) => {
    const spec = it.stimulus;
    const pic = facePicture(it);
    if (pictures && spec && pic) {
      const { own } = printedOn(it);
      const shared =
        pic.kind === 'number-line'
          ? {}
          : { scale: sharedPictures.scale, onFit: sharedPictures.report(it.id) };
      // 5s and 10s are longer to read at a glance on a small card; the mark is a pointer standing
      // clear above the ticks (never on one, never at the end arrow).
      const lineLook = {
        tickRhythm: true,
        rhythmUnit: spec.kind === 'number-line' ? (spec.ticksEvery ?? undefined) : undefined,
        ticksAt: pic.kind === 'number-line' ? ticksOf(spec, pic.ticksEvery) : undefined,
        pointerMarks: true,
        numeralPx: cardLines.numeralPx,
        linePad: drawnLine.pad,
        lineHeight: cardLines.lineHeight,
      };
      // The numeral and the picture are the card's glyphs: the guide's hand stays off both.
      if (pic.kind === 'number-line' && compactLines) {
        const beside = lineGlyph(besidePath(it));
        return (
          <span className="ni-ord__face" data-face="side">
            {beside ? (
              <span
                className="ni-ord__tag ni-invite-glyph"
                aria-hidden="true"
                style={{ width: sideTagW }}
              >
                {beside}
              </span>
            ) : null}
            <span className="ni-ord__pic ni-invite-glyph">
              <CardPath spec={pic} width={compactW} />
            </span>
          </span>
        );
      }
      if (fracSide) {
        return (
          <span className="ni-ord__face" data-face="frac">
            <span className="ni-ord__fracside ni-invite-glyph" aria-hidden="true">
              {fracGlyph(own)}
            </span>
            <span className="ni-ord__pic ni-invite-glyph">
              <FitPicture
                spec={pic}
                {...lineLook}
                maxWidth={picW}
                maxHeight={pic.kind === 'number-line' ? drawnLine.h : picH}
                // A strip grows to the card's width: every strip shares one scale (one whole).
                maxScale={4}
                {...shared}
              />
            </span>
          </span>
        );
      }
      return (
        <span className="ni-ord__face" data-face={tightTag ? 'tight' : undefined}>
          {tagRow ? (
            <span className="ni-ord__tag ni-invite-glyph" aria-hidden="true">
              {lineGlyph(own)}
            </span>
          ) : null}
          {own && ownAndMark ? ' ' : null}
          <span className="ni-ord__pic ni-invite-glyph">
            <FitPicture
              spec={pic}
              {...lineLook}
              maxWidth={picW}
              maxHeight={pic.kind === 'number-line' ? drawnLine.h : picH}
              cell={Number.isFinite(sharedCell) ? sharedCell : undefined}
              layout={layoutOf.get(it.id) ?? undefined}
              maxScale={spec.kind === 'base-ten' ? 1.5 : 1}
              stackFrames
              {...shared}
            />
          </span>
        </span>
      );
    }
    const label = labelOf(it);
    if (fractionLabel(label)) {
      return <span className="ni-ord__frac ni-invite-glyph">{fracGlyph(label)}</span>;
    }
    return label !== undefined && !drawsAsNumeral(label) ? (
      <span className="ni-ord__word ni-invite-glyph">{label}</span>
    ) : (
      <span className="ni-ord__numeral ni-invite-glyph">{label ?? it.value}</span>
    );
  };

  const asc = config.direction === 'asc';
  // `places`: each slot's place in words over it (the last slot is the ones), no size cue.
  const places =
    config.cue === 'places'
      ? Array.from({ length: n }, (_, k) => PLACE_WORDS[n - 1 - k] ?? 'ones')
      : null;
  const short = plan.chrome === 'short';
  const compact = plan.chrome === 'compact' || short;
  const [cueMin, cueMax] = short ? [10, 14] : compact ? [14, 26] : [20, 50];
  const cueSizes = Array.from({ length: n }, (_, k) => {
    const f = n === 1 ? 1 : k / (n - 1);
    return Math.round(cueMin + (cueMax - cueMin) * (asc ? f : 1 - f));
  });

  const flightStyle: CSSProperties | undefined = flight
    ? {
        left: flight.moving ? flight.to.left : flight.from.left,
        top: flight.moving ? flight.to.top : flight.from.top,
        width: flight.from.width,
        height: flight.from.height,
        transitionDuration: `${FLY_MS}ms`,
      }
    : undefined;

  const vars = {
    '--n': columns,
    '--ord-board-gap': `${packed?.boardGap ?? CARD_GAP}px`,
    '--ord-w': `${plan.w}px`,
    '--ord-h': `${plan.h}px`,
    '--ord-gap': `${packed?.gap ?? CARD_GAP}px`,
    '--ord-numeral': `${numeralPx}px`,
    '--ord-cue-cell': `${cueMax + 4}px`,
    '--ord-pad-x': `${short ? 0 : ROOT_PAD.x}px`,
    '--ord-pad-y': `${short ? 0 : ROOT_PAD.y}px`,
    '--ord-pad-bottom': `${(short ? 0 : ROOT_PAD.y) + (plan.handPad ?? 0)}px`,
    '--ord-gap-main': `${CHROME[plan.chrome].gap}px`,
    '--ord-board-pad': `${CHROME[plan.chrome].board.top}px ${CHROME[plan.chrome].board.x}px ${CHROME[plan.chrome].board.bottom}px`,
    '--ord-cue-gap': `${CHROME[plan.chrome].cueGap}px`,
    '--ord-tray-pad': `${CHROME[plan.chrome].tray.top}px ${CHROME[plan.chrome].tray.x}px ${CHROME[plan.chrome].tray.bottom}px`,
    '--ord-check-gap': `${packed?.checkGap ?? CHECK_GAP}px`,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      className="ni-ord"
      data-tier={tier}
      data-direction={config.direction}
      data-chrome={plan.chrome}
      data-check={plan.check}
      data-reflow={packed ? 'true' : undefined}
      data-span={packed && fixedIds.size > 0 ? 'true' : undefined}
      data-wrap={rows > 1 ? 'true' : undefined}
      data-tray-wrap={packed && packed.trayRows > 1 ? 'true' : undefined}
      data-cards={pictures ? 'picture' : 'numeral'}
      data-tagged={tagRow ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      style={{ ...vars, ...handRootStyle }}
    >
      <div className="ni-ord__board">
        {places ? (
          // Each slot's place, read left to right; the slots carry the names for screen readers.
          <div className="ni-ord__cue" data-cue="places" aria-hidden="true">
            {places.map((place, k) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: one place name per slot position
              <span key={k} className="ni-ord__cue-cell">
                {textLabels ? (
                  <span className="ni-ord__place">{t(`ui.order.place.${place}`)}</span>
                ) : (
                  // Kindergarten: the place's base-ten piece, as base-ten-trade's heads (#36).
                  <span className="ni-ord__place-pic ni-kplace" data-place={place}>
                    <PlacePieceIcon kind={place} />
                  </span>
                )}
              </span>
            ))}
          </div>
        ) : (
          Array.from({ length: rows }, (_, row) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: one cue per row
              key={row}
              style={rows > 1 ? { gridRow: row * 2 + 1, gridColumn: '1 / -1' } : undefined}
              aria-hidden={row > 0 || undefined}
              className="ni-ord__cue"
              role="img"
              aria-label={t(asc ? 'ui.order.small-to-big' : 'ui.order.big-to-small')}
            >
              {cueSizes.slice(row * columns, (row + 1) * columns).map((size, k) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: one cue pebble per slot position
                <span key={k} className="ni-ord__cue-cell">
                  <CuePebble size={size} />
                </span>
              ))}
              <svg
                className="ni-ord__arrow"
                viewBox="0 0 100 12"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M2 6h98" />
              </svg>
              <svg
                className="ni-ord__arrowhead"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M4 3l16 9-16 9V3Z" />
              </svg>
            </div>
          ))
        )}

        <div className="ni-ord__slots">
          {slots.map((id, k) => {
            const isFixed = fixedSlots.has(k);
            const it = id === null ? undefined : itemById.get(id);
            const padLit = cue?.kind === 'slot' && cue.slot === k;
            // A slot holding a card (placed or pinned) is no target: its pad is only the
            // backdrop, out of the tab order and of the arrow keys' way.
            const pad = it
              ? null
              : dnd.targetProps(slotId(k), {
                  label: places
                    ? t(`ui.order.slot.${places[k]}`)
                    : t('ui.widget.blank', { n: k + 1 }),
                });
            return (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: slots are positional
                key={k}
                className="ni-ord__slot"
                style={rows > 1 ? { gridRow: Math.floor(k / columns) * 2 + 2 } : undefined}
              >
                {pad ? (
                  <div
                    {...pad}
                    className={[pad.className, 'ni-ord__pad', padLit ? 'ni-invite' : '']
                      .filter(Boolean)
                      .join(' ')}
                    data-slot-pad={k}
                  />
                ) : (
                  <div className="ni-ord__pad" data-slot-pad={k} aria-hidden="true" />
                )}
                {it && isFixed ? (
                  // A pinned card can't move, but it still speaks its name (06 §5): a button, so
                  // a tap, Enter and Space all reach it. While the widget is off it is disabled
                  // like the other cards (out of the Tab order; it looks the same).
                  <button
                    type="button"
                    className="ni-ord__card"
                    data-fixed="true"
                    aria-label={t('ui.order.fixed', { n: itemName(it) })}
                    disabled={!interactive}
                    onClick={() => speakItem(it, false, true)}
                  >
                    {face(it)}
                    <span className="ni-ord__pin">
                      <PinIcon />
                    </span>
                  </button>
                ) : it ? (
                  <button
                    type="button"
                    className={['ni-ord__card', cardLit(it.id) ? 'ni-invite' : '']
                      .filter(Boolean)
                      .join(' ')}
                    data-placed={it.id}
                    aria-label={
                      places ? t(`ui.order.in.${places[k]}`, { n: itemName(it) }) : itemName(it)
                    }
                    disabled={!interactive}
                    onClick={(event) => sendBack(k, event.detail === 0)}
                  >
                    {face(it)}
                    {pointer(it.id, 'up')}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <div className="ni-ord__bottom">
        {fixedIds.size < n ? (
          <fieldset className="ni-ord__tray" aria-label={t('ui.widget.numbers')}>
            {config.items
              .filter((it) => !fixedIds.has(it.id))
              .map((it) => {
                if (slots.includes(it.id)) {
                  return <span key={it.id} className="ni-ord__ghost" aria-hidden="true" />;
                }
                const props = dnd.itemProps(it.id, { label: itemName(it) });
                return (
                  <div
                    key={it.id}
                    {...props}
                    className={[props.className, 'ni-ord__card', cardLit(it.id) ? 'ni-invite' : '']
                      .filter(Boolean)
                      .join(' ')}
                    data-card={it.id}
                    data-flying={flight?.item.id === it.id ? 'true' : undefined}
                  >
                    {face(it)}
                    {pointer(it.id, 'down')}
                  </div>
                );
              })}
          </fieldset>
        ) : null}
        <span ref={checkRef} className="ni-ord__check">
          <CheckButton
            onPress={submit}
            disabled={!interactive || !complete}
            compact={linePack?.smallCheck}
          />
        </span>
      </div>

      {flight ? (
        <div className="ni-ord__card ni-ord__flight" style={flightStyle} aria-hidden="true">
          {face(flight.item)}
        </div>
      ) : null}
      {inviteHand}
    </div>
  );
}

export default OrderWidget;
