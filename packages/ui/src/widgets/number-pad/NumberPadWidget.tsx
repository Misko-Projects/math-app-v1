import { formatModel } from '@number-island/engine';
import type { ExpressionToken, WidgetAction } from '@number-island/shared';
import { type CSSProperties, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useInteractionTrace } from '../../interaction/trace';
import { useNarrationText, useUiPreferences } from '../../preferences/UiProvider';
import { type AgeMode, BAR_ROD_GAP_PX, BAR_ROD_PX, MIN_TARGET_PX } from '../../tokens/tokens';
import { useWidgetDemo } from '../demo';
import {
  applyPadKey,
  CheckButton,
  cellToFit,
  countLayout,
  ExpressionView,
  fitLabelledLine,
  isLabelledLine,
  NUMERAL_FLOOR_PX,
  NumberPadKeys,
  ObjectSetView,
  type PadKey,
  padValue,
  plainLineNumeralPx,
  roomBox,
  Scaled,
  StimulusView,
  useActionSize,
  useAlive,
  useDemoPause,
  useInviteHand,
  useSubmitGuard,
  useWidgetRoom,
} from '../kit';
import { groupDigitText } from '../numerals';
import type { ConfigFor, WidgetProps } from '../types';
import {
  ASK_GAP,
  type AskMode,
  askModes,
  besidePictureW,
  fitPlates,
  MIN_ASK,
  planBreak,
  planPad,
  planPadRow,
  SNUG_CARD,
} from './layout';
import './number-pad.css';

/**
 * `number-pad` (03 §5.5): a picture or an expression with blanks, and the 3 × 4 number pad
 * (06 §4). One blank answers `number`, several answer `numbers` in reading order. The entered
 * number shows large in its blank; tapping a blank makes it the one being typed into. "Check"
 * stays off until every blank has a number (never auto-submits, 06 §4).
 *
 * Laid out in the measured room (`planPad`, layout.ts): the keys and Check take what the room's
 * height allows, the question is drawn to fit the rest, its picture first, so nothing scrolls.
 *
 * Demo ops (03 §5.5): `type {blank, value}`, `highlight {token}`, `show-stimulus`, plus `answer`.
 */

const OPS = ['type', 'highlight', 'show-stimulus', 'answer'] as const;
const KEY_MS = 340;

type Config = ConfigFor<'number-pad'>;

/** Between the picture and the text under it (`.ni-npw__ask` gap). */
const ASK_PART_GAP = 16;
/** How many times the text's numerals step down (number-pad.css `data-text`): 72 → 60 → 48 → 40 px. */
const TEXT_STEPS = 3;
/** The least a picture is given before the whole question is scaled instead. */
const MIN_PICTURE_H = 96;
/** How far a rectangles picture may grow past its own size to fill its card (#239). */
const RECT_MAX_SCALE = 1.6;
/** The most a picture is given: 220 px over a sentence, else 300 px. */
const PICTURE_H_MAX = 300;
/**
 * …except a unitless area model (#234, GEO.04.t4), which is a picture only when it is large: 5 rows
 * of 2 needs 342 px (a 96 × 240 px rectangle, its row of numerals and its card) where the room has it.
 */
const BARE_AREA_H_MAX = 360;
/** The least a picture under the sentence is drawn in the two-row pad layout (a target's height). */
const MIN_SQUEEZED_PICTURE_H = 64;

/**
 * The legibility bars (05 §11, 06 §4): numerals in the sentence or in a line or rectangle, the
 * answer box, a counted thing.
 */
const BAR_NUMERAL = NUMERAL_FLOOR_PX;
/** An answer box is a target (06 §4): 64 px, 80 in kindergarten mode. */
const BAR_BOX: Readonly<Record<AgeMode, number>> = MIN_TARGET_PX;
const BAR_COUNTED = 22;
/** A base-ten rod counted as a piece: ≥ 9 px wide, ≥ 6 px from the next rod in its row. */
const BAR_ROD = BAR_ROD_PX;
const BAR_ROD_GAP = BAR_ROD_GAP_PX;
/** Text steps a legible layout may take: one more than TEXT_STEPS, to 32 px (number-pad.css). */
const TEXT_STEPS_LEGIBLE = 4;
/** The least a picture beside the sentence is given (one-row pad, `beside`). */
const BESIDE_PICTURE_MIN = 160;

/** The element's own size (layout px, before any transform), kept up to date. */
function useOwnSize(
  ref: React.RefObject<HTMLElement | null>,
  /** A new element to observe: the layout drew it again. */
  key: string,
): { w: number; h: number } {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setSize((was) =>
      was.w === el.offsetWidth && was.h === el.offsetHeight
        ? was
        : { w: el.offsetWidth, h: el.offsetHeight },
    );
  }, [ref]);
  // After every layout of ours, before it is painted: an observer's word comes a frame later, and
  // the picture beside a sentence that stepped down would be drawn small for that frame (#333).
  useLayoutEffect(measure);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` names a new element to observe
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, key, measure]);
  return size;
}

/** What the bars hold in the sentence: its numerals, its answer boxes and its unit. */
const SENTENCE_PARTS = '.ni-expr__num, .ni-expr__frac > span, .ni-npw__blank, .ni-npw__unit';

/**
 * Whether the sentence falls under the bars once it is scaled down to `maxW`, however little room the
 * picture over it takes.
 */
function sentenceTooWide(text: HTMLElement, maxW: number, ageMode: AgeMode): boolean {
  const scale = Math.min(1, maxW / text.offsetWidth);
  return [...text.querySelectorAll<HTMLElement>(SENTENCE_PARTS)].some((el) => {
    const px = Number.parseFloat(getComputedStyle(el).fontSize) * scale;
    const side = Math.min(el.offsetWidth, el.offsetHeight) * scale;
    return (
      px < BAR_NUMERAL - 0.5 || (el.matches('.ni-npw__blank') && side < BAR_BOX[ageMode] - 0.5)
    );
  });
}

/**
 * Under the bars in the question as drawn: a hard miss (the sentence or a box), else a soft one
 * (what the child counts or reads in the picture); `box`: only an answer box under kindergarten's
 * 80 px, yet at least grade 1's 64.
 */
function legibilityMiss(
  ask: HTMLElement,
  text: HTMLElement | null,
  parts: HTMLElement | null,
  box: { w: number; h: number } | null,
  /** The picture's smallest counted thing or numeral as drawn, and its bar (px). */
  drawn: number,
  bar: number,
  ageMode: AgeMode = 'g1-up',
): 'hard' | 'soft' | 'box' | null {
  if (text && text.offsetWidth > 0) {
    const scale = text.getBoundingClientRect().width / text.offsetWidth;
    for (const el of text.querySelectorAll<HTMLElement>(SENTENCE_PARTS)) {
      const px = Number.parseFloat(getComputedStyle(el).fontSize) * scale;
      if (px < BAR_NUMERAL - 0.5) return 'hard';
    }
  }
  let small = false;
  for (const b of ask.querySelectorAll<HTMLElement>('.ni-npw__blank')) {
    const r = b.getBoundingClientRect();
    const side = Math.min(r.width, r.height);
    if (r.height > 0 && side < BAR_BOX['g1-up'] - 0.5) return 'hard';
    if (r.height > 0 && side < BAR_BOX[ageMode] - 0.5) small = true;
  }
  if (box && parts) {
    const r = parts.getBoundingClientRect();
    if (r.width > box.w + 1 || r.height > box.h + 1) return 'hard';
  }
  if (drawn < bar - 0.5) return 'soft';
  return small ? 'box' : null;
}

/**
 * A picture to estimate, not to count: a scattered set of more than 20 (counting draws at most 20;
 * CMP.13 draws 20–200). Its dots never move the layout on (the fit check's `isEstimate` agrees).
 */
function isEstimatePicture(spec: ConfigFor<'number-pad'>['stimulus']): boolean {
  if (spec.kind === 'dots') {
    return spec.arrangement === 'scatter' && spec.groups.reduce((a, b) => a + b, 0) > 20;
  }
  return spec.kind === 'objects' && spec.set.layout === 'scatter' && spec.set.count > 20;
}

/**
 * The smallest counted thing drawn in the question (px), Infinity without one. Base-ten rods
 * counted as pieces (`pieces`) count by their share of the rod bars, in counted px (a rod at
 * BAR_ROD wide, BAR_ROD_GAP from the next, counts as BAR_COUNTED), so the modes compare as one.
 */
function smallestSprite(ask: HTMLElement, pieces = false): number {
  let px = Number.POSITIVE_INFINITY;
  for (const s of ask.querySelectorAll<SVGElement>('.ni-sprite')) {
    const r = s.getBoundingClientRect();
    if (r.width > 0) px = Math.min(px, r.width, r.height);
  }
  if (!pieces) return px;
  let prev: DOMRect | null = null;
  for (const s of ask.querySelectorAll<HTMLElement>('.ni-baseten__block--rod')) {
    const r = s.getBoundingClientRect();
    if (r.width <= 0) continue;
    px = Math.min(px, (r.width * BAR_COUNTED) / BAR_ROD);
    if (prev && Math.abs(prev.top - r.top) < 2) {
      px = Math.min(px, ((r.left - prev.right) * BAR_COUNTED) / BAR_ROD_GAP);
    }
    prev = r;
  }
  return px;
}

/** The numerals a line or a rectangle prints (#333). */
const PICTURE_NUMERALS = '.ni-numberline text, .ni-am__side, .ni-am__area, .ni-am__part';

/**
 * The smallest numeral drawn in the question's line or rectangle (px), Infinity without one. A line
 * whose mark labels run into each other counts at half its size: no size makes those read.
 */
function smallestNumeral(ask: HTMLElement): number {
  let px = Number.POSITIVE_INFINITY;
  for (const el of ask.querySelectorAll<HTMLElement | SVGElement>(PICTURE_NUMERALS)) {
    if (!el.textContent?.trim()) continue;
    const svg = el instanceof SVGElement ? el.ownerSVGElement : null;
    const scale = svg
      ? svg.getBoundingClientRect().width / svg.width.baseVal.value
      : el.getBoundingClientRect().height / (el as HTMLElement).offsetHeight;
    px = Math.min(px, Number.parseFloat(getComputedStyle(el).fontSize) * scale);
  }
  const labels = [...ask.querySelectorAll('.ni-numberline__marklabel')]
    .map((el) => el.getBoundingClientRect())
    .sort((a, b) => a.left - b.left);
  const touch = labels.some((a, i) =>
    labels.slice(i + 1).some((b) => b.left < a.right && b.top < a.bottom && a.top < b.bottom),
  );
  return touch ? px / 2 : px;
}

/**
 * A scaled picture drawn from the natural size it has now (`Scaled` measures it after a change of
 * content: until then its box is the old picture's at the new scale).
 */
function scaledSettled(el: HTMLElement): boolean {
  const inner = el.firstElementChild as HTMLElement | null;
  if (!inner || el.style.width === '') return false;
  const s = Number.parseFloat(/scale\(([^)]+)\)/.exec(inner.style.transform)?.[1] ?? '1');
  return (
    Math.abs(Number.parseFloat(el.style.width) - inner.offsetWidth * s) < 1 &&
    Math.abs(Number.parseFloat(el.style.height) - inner.offsetHeight * s) < 1
  );
}

/** Base-ten pieces the child counts as pieces: no number in the sentence gives the count. */
const piecesCounted = (config: Config) =>
  config.stimulus.kind === 'base-ten' &&
  !(config.expression?.tokens ?? []).some((tok) => tok.t === 'num');

const UNIT_PREFIX: Partial<Record<NonNullable<Config['unit']>, string>> = { dollars: '$' };
const UNIT_SUFFIX: Partial<Record<NonNullable<Config['unit']>, string>> = {
  cents: '¢',
  cm: 'cm',
  in: 'in',
  ft: 'ft',
  m: 'm',
  g: 'g',
  kg: 'kg',
  L: 'L',
  min: 'min',
  'sq-units': 'sq units',
};

/** A blank's width in em: its digits, plus room for the commas a grouping item draws. */
function blankEm(maxDigits: number, group: boolean): number {
  const digits = Math.max(1, maxDigits);
  return digits * 0.62 + 0.8 + (group ? Math.floor((digits - 1) / 3) * 0.3 : 0);
}

export function NumberPadWidget({
  config,
  tier,
  disabled,
  onResponse,
  onInteract,
  demo,
}: WidgetProps<Config>) {
  const t = useNarrationText();
  const group = config.groupThousands === true;
  const trace = useInteractionTrace(onInteract);
  const alive = useAlive();
  const pause = useDemoPause();
  const blanks = config.blanks;
  const [texts, setTexts] = useState<string[]>(() => blanks.map(() => ''));
  const [active, setActive] = useState(0);
  const [demoBusy, setDemoBusy] = useState(false);
  const [pressedKey, setPressedKey] = useState<PadKey | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [invite, setInvite] = useState<WidgetAction | null>(null);
  const textsRef = useRef(texts);
  const rootRef = useRef<HTMLDivElement | null>(null);
  textsRef.current = texts;
  const { ageMode } = useUiPreferences();
  const actRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const unzoomed = useRef(1);
  const button = useActionSize(actRef, unzoomed, ageMode);
  const room = roomBox(useWidgetRoom(rootRef));
  const plan = planPad(room, button, ageMode);
  const askRef = useRef<HTMLDivElement | null>(null);
  const partsRef = useRef<HTMLDivElement | null>(null);
  const allowDecimal = blanks.some((b) => b.allowDecimal);
  const rowPlan = planPadRow(room, button, ageMode, allowDecimal);
  const stimulus = config.stimulus;
  const countable =
    stimulus.kind === 'groups' ||
    stimulus.kind === 'array' ||
    (stimulus.kind === 'objects' && stimulus.set.layout === 'circle');
  const expressionInStimulus = stimulus.kind === 'expression';
  // Kindergarten's two-row pad: the picture stands at the left of the keys, in the room they leave
  // (the sentence keeps the whole width above them).
  const keyStrip =
    rowPlan?.shape === 'rows' && stimulus.kind !== 'none' && !expressionInStimulus
      ? {
          w: Math.max(0, rowPlan.ask.w - (rowPlan.keys.w + ASK_GAP + button.w) - ASK_GAP),
          h: rowPlan.keys.h,
        }
      : null;
  const planned = askModes(stimulus, plan.ask, rowPlan && { strip: keyStrip });
  // When the pad has already turned sideways, start with the unscaled sentence. Otherwise
  // even a small height change during feedback flashes the undersized, single-row picture.
  const initialMode = countable && plan.shape === '4x3' ? 'keep' : (planned[0] ?? 'fit');
  // Choose again for every room. Of the modes that missed only on a counted thing,
  // keep the one that draws it largest if every mode misses.
  const [askTier, setAskTier] = useState<{
    mode: AskMode;
    best: { mode: AskMode; px: number } | null;
    /**
     * Kindergarten: the first mode that missed only on its answer box (80 px), kept over any mode
     * that misses on a counted thing, so a question that held grade 1's bars keeps its layout.
     */
    boxOnly?: AskMode;
    final: boolean;
    w: number;
    h: number;
    /** The soft misses judged in this room, `mode:px;…` (counted px). */
    seen?: string;
    /** Counted pieces: the largest action size the modes were judged with (`judgedBtn`). */
    btn?: { w: number; h: number };
    /** Passed over before they were painted (`passOver`): tried again last. */
    passed?: readonly AskMode[];
  }>({ mode: initialMode, best: null, final: false, w: room.w, h: room.h });
  const pieces = piecesCounted(config);
  // A picture read by its numerals (#333).
  const numerals = stimulus.kind === 'number-line' || stimulus.kind === 'area-model';
  // Counted pieces are compared across modes, and the one-row pad's box is planned from the
  // action's size, which only grows once a larger cue has been seen: a new size is a new room, so
  // every mode is judged again with the size it will be drawn with.
  const fitsJudged = (b?: { w: number; h: number }) =>
    !pieces || (b !== undefined && button.w <= b.w && button.h <= b.h);
  const sameRoom = askTier.w === room.w && askTier.h === room.h && fitsJudged(askTier.btn);
  // The size to keep with a judgement: never smaller than one already judged in this room.
  const judgedBtn = pieces
    ? {
        w: Math.max(button.w, sameRoom ? (askTier.btn?.w ?? 0) : 0),
        h: Math.max(button.h, sameRoom ? (askTier.btn?.h ?? 0) : 0),
      }
    : undefined;
  const mode: AskMode = sameRoom ? askTier.mode : initialMode;
  const passed = (sameRoom && askTier.passed) || [];
  const order = [...planned.filter((m) => !passed.includes(m)), ...passed];
  // Beside a line or a split rectangle, a layout the sentence cannot fit is left before it is
  // painted: drawn first, it would show the keys in one place and then in another (#333).
  const passOver = () => {
    const next = order[order.indexOf(mode) + 1];
    if (besidePictureW(stimulus) === 0 || (sameRoom && askTier.final)) return;
    if (!next || passed.includes(mode) || passed.includes(next)) return;
    setAskTier({
      ...(sameRoom ? askTier : { best: null }),
      mode: next,
      final: false,
      w: room.w,
      h: room.h,
      btn: judgedBtn,
      passed: [...passed, mode],
    });
  };
  const legible = mode !== 'fit';
  const rowed = (mode === 'row' || mode === 'beside') && rowPlan !== null;
  const beside = mode === 'beside' && rowed;
  const askBox = rowed && rowPlan ? rowPlan.ask : plan.ask;
  const tight = countable && mode === 'keep';
  // In the shallow strip over two rows of keys, keep counted blocks in one row.
  const singleRow = pieces && beside && rowPlan?.shape === 'rows';
  const textMaxW = beside ? Math.max(MIN_ASK.w, askBox.w - BESIDE_PICTURE_MIN - ASK_GAP) : askBox.w;
  // Beside a line or a split rectangle the sentence steps down further where that lets the
  // picture's own numerals read (#333); it never breaks onto two rows for it.
  const pictureNeed = beside ? besidePictureW(stimulus) : 0;
  const textGoalW =
    pictureNeed > BESIDE_PICTURE_MIN
      ? Math.max(MIN_ASK.w, askBox.w - pictureNeed - ASK_GAP)
      : textMaxW;
  const maxSteps = legible ? TEXT_STEPS_LEGIBLE : TEXT_STEPS;
  const textSize = useOwnSize(textRef, mode);
  const textH = textSize.h;
  const tierKey = `${room.w}x${room.h}:${mode}`;
  // The text's numerals step down while the text is wider than the question's box (a new room
  // starts from the full size): the blanks keep their target size, only the numerals shrink.
  // At 72 px a filled blank grows taller than an 80 px target. Start one step down
  // on a tight card so typing never takes a row of shells below its floor.
  const firstStep = tight ? 1 : 0;
  const [textTier, setTextTier] = useState({ step: firstStep, key: tierKey });
  const textStep = textTier.key === tierKey ? textTier.step : firstStep;
  // A sentence still too wide at 32 px: two rows (`planBreak`), or none fits (`at` -1).
  const [breakTier, setBreakTier] = useState<{ at: number; indent: number; key: string } | null>(
    null,
  );
  const brk = breakTier?.key === tierKey ? breakTier : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: measured after every layout of the text
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el || el.offsetWidth <= textGoalW + 0.5) return;
    if (textStep < maxSteps) {
      setTextTier({ step: textStep + 1, key: tierKey });
      return;
    }
    if (el.offsetWidth <= textMaxW + 0.5) return;
    if (brk || (!legible && sentenceTooWide(el, textMaxW, ageMode))) {
      passOver();
      return;
    }
    const exprEl = el.querySelector<HTMLElement>('.ni-npw__expr .ni-expr');
    if (!legible || !exprEl) return;
    const tokens = [...exprEl.querySelectorAll<HTMLElement>(':scope > .ni-expr__token')];
    const chrome = el.offsetWidth - exprEl.offsetWidth;
    const b = planBreak(
      tokens.map((t) => t.offsetWidth),
      tokens.map((t) => t.dataset.eq === 'true'),
      Number.parseFloat(getComputedStyle(exprEl).columnGap) || 0,
      textMaxW - chrome,
    );
    setBreakTier(
      b ? { at: b.at, indent: b.indent, key: tierKey } : { at: -1, indent: 0, key: tierKey },
    );
  }, [textStep, maxSteps, textGoalW, textMaxW, tierKey, legible, brk, textSize.w, textH]);

  // The answer box that has the focus, read before this render commits: a new layout draws the
  // boxes again (another wrapper, a sentence on two rows), and the focus goes back to the box with
  // the same id, so a keyboard or screen-reader user keeps their place across a resize.
  const focusedBlank = useRef<string | null>(null);
  if (typeof document !== 'undefined') {
    const a = document.activeElement;
    if (a instanceof HTMLElement && a.dataset.blank !== undefined && rootRef.current?.contains(a)) {
      focusedBlank.current = a.dataset.blank;
    }
  }
  useLayoutEffect(() => {
    const id = focusedBlank.current;
    focusedBlank.current = null;
    const root = rootRef.current;
    // Only when the focus was lost with the old box (it fell back to the page), never taken.
    if (
      id === null ||
      !root ||
      (document.activeElement && document.activeElement !== document.body)
    ) {
      return;
    }
    [...root.querySelectorAll<HTMLElement>('button[data-blank]')]
      .find((el) => el.dataset.blank === id)
      ?.focus({ preventScroll: true });
  });

  // Whether the layout drawn now holds the bars; if not, the next mode (see AskMode).
  const judge = useRef<() => void>(() => {});
  judge.current = () => {
    const ask = askRef.current;
    if (!ask || (sameRoom && askTier.final)) return;
    if (ask.getBoundingClientRect().width < 1) return;
    // Not settled yet: a picture not measured, or the text still stepping or breaking.
    if ([...ask.querySelectorAll<HTMLElement>('.ni-scaled')].some((el) => el.style.width === '')) {
      return;
    }
    const text = textRef.current;
    // Counted pieces are compared across modes, so each mode is judged only as finally drawn: the
    // picture scaled from its present size, and its box planned from the text's present size.
    if (pieces) {
      if ([...ask.querySelectorAll<HTMLElement>('.ni-scaled')].some((el) => !scaledSettled(el))) {
        return;
      }
      if (text && (text.offsetWidth !== textSize.w || text.offsetHeight !== textSize.h)) return;
    }
    const overW = text ? text.offsetWidth > textMaxW + 0.5 : false;
    const stepping = text !== null && text.offsetWidth > textGoalW + 0.5 && textStep < maxSteps;
    if (stepping || (overW && legible && expression && !brk)) return;
    const pictureBox = legible ? askBox : null;
    // Kindergarten's two-row pad leaves the question a short box: a picture squeezed under the
    // sentence to less than a target's height goes beside it instead (the next mode).
    const squeezed =
      rowPlan?.shape === 'rows' &&
      mode === 'row' &&
      (ask.querySelector('.ni-npw__stimulus')?.getBoundingClientRect().height ?? Infinity) <
        MIN_SQUEEZED_PICTURE_H;
    // What the child counts or reads in the picture, compared across modes as one size.
    const drawn = numerals
      ? smallestNumeral(ask)
      : isEstimatePicture(stimulus)
        ? Number.POSITIVE_INFINITY
        : smallestSprite(ask, pieces);
    const miss =
      squeezed || (legible && overW)
        ? 'hard'
        : legibilityMiss(
            ask,
            text,
            partsRef.current,
            pictureBox,
            drawn,
            numerals ? BAR_NUMERAL : BAR_COUNTED,
            ageMode,
          );
    if (miss === null) {
      if (legible)
        setAskTier({ ...askTier, mode, final: true, w: room.w, h: room.h, btn: judgedBtn });
      return;
    }
    const best = sameRoom ? askTier.best : null;
    // A miss only on the picture: the mode that draws it largest is kept for the end.
    const px = miss === 'soft' ? drawn : 0;
    const nextBest = miss === 'soft' && (!best || px > best.px) ? { mode, px } : best;
    const seen = `${(sameRoom && askTier.seen) || ''}${miss === 'soft' ? `${mode}:${px.toFixed(2)};` : ''}`;
    const prevBox = sameRoom ? askTier.boxOnly : undefined;
    const boxOnly = prevBox ?? (miss === 'box' ? mode : undefined);
    const next = order[order.indexOf(mode) + 1];
    setAskTier(
      next
        ? {
            mode: next,
            best: nextBest,
            boxOnly,
            final: false,
            w: room.w,
            h: room.h,
            seen,
            btn: judgedBtn,
            passed,
          }
        : {
            mode: boxOnly ?? nextBest?.mode ?? 'fit',
            best: nextBest,
            boxOnly,
            final: true,
            w: room.w,
            h: room.h,
            seen,
            btn: judgedBtn,
            passed,
          },
    );
  };
  // Judged once the layout has been still for two frames: a picture measures its own box after
  // its first frame, and a first frame drawn small is not the layout a child sees. `data-judging`
  // says a judgement is pending (the fit check waits for it before it measures).
  const judgeFrame = useRef(0);
  const scheduleJudge = useRef(() => {
    cancelAnimationFrame(judgeFrame.current);
    if (rootRef.current) rootRef.current.dataset.judging = 'true';
    judgeFrame.current = requestAnimationFrame(() => {
      judgeFrame.current = requestAnimationFrame(() => {
        if (rootRef.current) delete rootRef.current.dataset.judging;
        judge.current();
      });
    });
  });
  useLayoutEffect(() => scheduleJudge.current());
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new mode draws new parts to observe
  useLayoutEffect(() => {
    const ask = askRef.current;
    if (!ask || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => scheduleJudge.current());
    ro.observe(ask);
    for (const el of ask.querySelectorAll('.ni-npw__parts, .ni-npw__stimulus, .ni-npw__text')) {
      ro.observe(el);
    }
    return () => {
      ro.disconnect();
      cancelAnimationFrame(judgeFrame.current);
    };
  }, [mode]);

  const interactive = !disabled && !demoBusy;
  const values = texts.map(padValue);
  const complete = values.every((v) => v !== null);

  const typeKey = (key: PadKey) => {
    const i = Math.min(active, blanks.length - 1);
    const blank = blanks[i];
    if (!blank) return;
    const nextText = applyPadKey(texts[i] ?? '', key, blank.maxDigits);
    const next = [...texts];
    next[i] = nextText;
    setTexts(next);
    setInvite(null);
    // A full blank moves on to the next empty one (multi-blank sequences like 47 _ _ 50).
    const digits = nextText.replace('.', '').length;
    if (key !== 'back' && digits >= blank.maxDigits) {
      const after = next.findIndex((txt, j) => j > i && txt === '');
      if (after >= 0) setActive(after);
    }
  };

  const onKey = (key: PadKey) => {
    if (!interactive) return;
    if (key === '.' && !blanks[active]?.allowDecimal) return;
    trace('tap', `key-${key}`);
    typeKey(key);
  };

  // One debounce for every way to submit (Check button, desktop Enter): 06 §4.
  const submit = useSubmitGuard(() => {
    if (!interactive || !complete) return false;
    const model = formatModel('number-pad');
    if (!model) return false;
    const state = model.apply(model.initialState(config), {
      op: 'answer',
      args: { values: values as number[] },
    });
    const response = model.toResponse(state);
    if (!response) return false;
    onResponse(response);
    return true;
  });

  // ---------- demo mode (03 §6.3) ----------

  const blankIndex = (action: WidgetAction) => {
    const id = action.args?.blank;
    const i = blanks.findIndex((b) => b.id === id);
    return Math.max(i, 0);
  };

  useWidgetDemo(demo, {
    ops: OPS,
    play: async (action) => {
      setDemoBusy(true);
      setInvite(null);
      try {
        if (action.op === 'type' || action.op === 'answer') {
          const list: [number, number][] = [];
          if (action.op === 'type') {
            const v = Number(action.args?.value);
            if (Number.isFinite(v)) list.push([blankIndex(action), v]);
          } else if (Array.isArray(action.args?.values)) {
            (action.args.values as unknown[]).forEach((v, i) => {
              if (typeof v === 'number') list.push([i, v]);
            });
          } else if (typeof action.args?.value === 'number') {
            list.push([0, action.args.value]);
          }
          if (action.op === 'answer') {
            // `answer` replaces every entry, as the engine model does: blanks it doesn't name clear.
            const cleared = blanks.map(() => '');
            textsRef.current = cleared;
            setTexts(cleared);
          }
          for (const [i, v] of list) {
            setActive(i);
            const chars = String(v).split('') as PadKey[];
            let text = '';
            for (const ch of chars) {
              setPressedKey(ch);
              await pause(KEY_MS);
              if (!alive.current) return;
              text += ch;
              const next = [...textsRef.current];
              next[i] = text;
              textsRef.current = next;
              setTexts(next);
            }
            setPressedKey(null);
            await pause(KEY_MS);
            if (!alive.current) return;
          }
        } else if (action.op === 'highlight') {
          setHighlight(String(action.args?.token ?? ''));
          await pause(1200);
          if (alive.current) setHighlight(null);
        } else if (action.op === 'show-stimulus') {
          setHighlight('stimulus');
          await pause(1200);
          if (alive.current) setHighlight(null);
        }
      } finally {
        setPressedKey(null);
        setDemoBusy(false);
      }
    },
    invite: (action) => {
      setInvite(action);
      if (action?.op === 'type') setActive(blankIndex(action));
    },
  });

  // ---------- render ----------

  const invitedBlank = invite?.op === 'type' ? blankIndex(invite) : invite ? active : -1;
  // The guide's up-pointing hand hangs below the invited blank (kit `useInviteHand`), its fingertip
  // inside the blank's bottom edge and clear of its digits.
  const invitedId = invitedBlank >= 0 ? (blanks[invitedBlank]?.id ?? null) : null;
  const { hand: inviteHand, rootStyle: handRootStyle } = useInviteHand(
    rootRef,
    // Matched by value, not a selector: a config ID may hold any character (a quote included).
    (root) =>
      invitedId === null
        ? null
        : ([...root.querySelectorAll<HTMLElement>('[data-blank]')].find(
            (el) => el.dataset.blank === invitedId,
          ) ?? null),
    // Prefixed: an empty ID is valid, and an empty key would hide the hand.
    invitedId === null ? '' : `blank:${invitedId}`,
  );

  const fracBlankOther = new Map([
    ...fracBlankContext(config.expression?.tokens ?? []),
    ...fracBlankContext(exprTokensOf(config.stimulus)),
  ]);
  // A boxed digit (PUZ.10) is named by its place: "a missing ones digit".
  const digitBlankPlace = new Map(
    [...(config.expression?.tokens ?? []), ...exprTokensOf(config.stimulus)].flatMap((tok) =>
      tok.t === 'digits'
        ? [[tok.id, DIGIT_BLANK_KEYS[tok.d.length - 1 - tok.d.indexOf('blank')] ?? ''] as const]
        : [],
    ),
  );
  // The sentence is stepped down to share the question's width with a picture that prints numbers:
  // a box that grew as it filled would shrink the picture, or take the sentence onto two rows and
  // move the box, while the child types (#333; number-pad.css `data-blanks`).
  const closeBlanks = legible && besidePictureW(stimulus) > 0;
  const renderBlank = (id: string) => {
    const i = blanks.findIndex((b) => b.id === id);
    if (i < 0) return <span className="ni-expr__blank" />;
    const text = texts[i] ?? '';
    // Typed digits drawn with thousands commas on a grouping item (#17 slice 7a); the answer
    // itself stays the plain number.
    const shown = groupDigitText(text, group);
    const isActive = i === active && !disabled;
    // A box in a stacked fraction is named by its place and the number beside it, so a screen
    // reader hears "missing top number, over 8" (K02 slice 5c); never the answer.
    const inFrac = fracBlankOther.get(id);
    const digitPlace = digitBlankPlace.get(id);
    const name = digitPlace
      ? t(digitPlace)
      : inFrac
        ? t(inFrac.side === 'a' ? 'ui.widget.blank-frac-top' : 'ui.widget.blank-frac-bottom', {
            n: inFrac.other,
          })
        : blanks.length === 1
          ? t('ui.widget.answer')
          : t('ui.widget.blank', { n: i + 1 });
    const width = `${blankEm(blanks[i]?.maxDigits ?? 1, group)}em`;
    const prefix = config.unit ? UNIT_PREFIX[config.unit] : undefined;
    const suffix = config.unit ? UNIT_SUFFIX[config.unit] : undefined;
    return (
      <span className="ni-npw__slot" key={id}>
        {prefix ? <span className="ni-npw__unit">{prefix}</span> : null}
        <button
          type="button"
          className={[
            'ni-number',
            'ni-npw__blank',
            invitedBlank === i || highlight === id ? 'ni-invite' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          data-size="lg"
          // Same width empty or full, sized for the blank's digits (no jump as the child types).
          style={{
            minWidth:
              countable || pieces || closeBlanks ? `max(var(--target-min), ${width})` : width,
          }}
          data-state={isActive ? 'active' : 'idle'}
          data-empty={text === '' ? 'true' : undefined}
          data-blank={id}
          aria-label={`${name}: ${shown}`.trim()}
          aria-current={isActive ? 'true' : undefined}
          disabled={!interactive}
          onClick={() => {
            trace('tap', `blank-${id}`);
            setActive(i);
          }}
        >
          {text === '' ? <span className="ni-number__slot" /> : <span>{shown}</span>}
          {isActive ? <span className="ni-number__caret" /> : null}
        </button>
        {suffix ? <span className="ni-npw__unit">{suffix}</span> : null}
      </span>
    );
  };

  const expression = config.expression;
  const blankIdsInText = new Set([
    ...tokenBlankIds(expression?.tokens ?? []),
    ...(expressionInStimulus ? tokenBlankIds(stimulus.expr.tokens) : []),
  ]);
  const looseBlanks = blanks.filter((b) => !blankIdsInText.has(b.id));
  const hasText = Boolean(expression) || looseBlanks.length > 0;
  // The picture takes the question's height less the text under it; the text keeps its size.
  const pictureH = Math.max(
    MIN_PICTURE_H,
    Math.min(
      expression
        ? 220
        : stimulus.kind === 'area-model' && stimulus.unit === 'none' && !stimulus.split
          ? BARE_AREA_H_MAX
          : PICTURE_H_MAX,
      plan.ask.h - (hasText ? textH + ASK_PART_GAP : 0),
    ),
  );
  // A legible layout: the picture alone is scaled, into what the sentence leaves of the box.
  const picByKeys = rowed && !beside ? keyStrip : null;
  const pictureBox = picByKeys
    ? picByKeys
    : beside
      ? { w: askBox.w - (hasText ? textSize.w + ASK_GAP : 0), h: askBox.h }
      : { w: askBox.w, h: askBox.h - (hasText ? textH + ASK_PART_GAP : 0) };
  // The column algorithm's answer row shows the digits as they are typed (#17 slice 7a).
  const pvAnswer = stimulus.kind === 'pv-chart' && stimulus.op ? (texts[0] ?? '') : undefined;
  // Fit the cells directly to the space left by the unscaled sentence, in the compact picture card.
  const layout = tight ? countLayout(stimulus) : null;
  const inside = { w: pictureBox.w - SNUG_CARD, h: pictureBox.h - SNUG_CARD };
  // A line whose labels the scaled card would draw too small or touching is laid out from its
  // labels in the same compact card instead (#333).
  const labelledLine =
    legible &&
    stimulus.kind === 'number-line' &&
    isLabelledLine(stimulus) &&
    plainLineNumeralPx(stimulus, pictureBox) < NUMERAL_FLOOR_PX
      ? fitLabelledLine(stimulus, inside)
      : null;
  const fitted = layout && stimulus.kind === 'groups' ? fitPlates(layout, inside) : layout;
  const picture = fitted ? (
    <div className="ni-stimulus" data-kind={stimulus.kind}>
      <ObjectSetView
        layout={fitted}
        cell={cellToFit(fitted, inside.w, inside.h)}
        label={t('ui.widget.picture')}
      />
    </div>
  ) : stimulus.kind === 'none' ? null : labelledLine ? (
    <StimulusView spec={stimulus} line={labelledLine} />
  ) : !legible && stimulus.kind === 'rectangles' ? (
    // Rectangles (#239) are drawn small and not to scale: they grow to fill the picture's card.
    <Scaled maxWidth={Math.min(640, plan.ask.w)} maxHeight={pictureH} maxScale={RECT_MAX_SCALE}>
      <StimulusView spec={stimulus} maxWidth={Math.min(640, plan.ask.w)} maxHeight={pictureH} />
    </Scaled>
  ) : !legible ? (
    <StimulusView
      spec={stimulus}
      maxWidth={Math.min(640, plan.ask.w)}
      maxHeight={pictureH}
      pvAnswer={pvAnswer}
      renderBlank={expressionInStimulus ? renderBlank : undefined}
      barSteps={false}
    />
  ) : expressionInStimulus ? (
    // A sentence given as the stimulus is the sentence: never scaled.
    <StimulusView
      spec={stimulus}
      maxWidth={askBox.w}
      maxHeight={askBox.h}
      renderBlank={renderBlank}
    />
  ) : (
    <Scaled
      maxWidth={Math.max(1, pictureBox.w)}
      maxHeight={Math.max(1, pictureBox.h)}
      // Rectangles grow here too, where the room allows.
      maxScale={stimulus.kind === 'rectangles' ? RECT_MAX_SCALE : 1}
    >
      <StimulusView
        spec={stimulus}
        maxWidth={Math.max(MIN_PICTURE_H, pictureBox.w)}
        maxHeight={Math.max(MIN_PICTURE_H, pictureBox.h)}
        // Counted pieces beside the answer: flats in rows of four, the rods under them.
        baseTenRows={pieces && beside && !singleRow}
        pvAnswer={pvAnswer}
        barSteps={false}
      />
    </Scaled>
  );
  const parts = (
    <div ref={partsRef} className="ni-npw__parts" data-beside={beside ? 'true' : undefined}>
      {picture ? (
        <div
          className={highlight === 'stimulus' ? 'ni-invite ni-npw__stimulus' : 'ni-npw__stimulus'}
        >
          {picture}
        </div>
      ) : null}
      {hasText ? (
        <div ref={textRef} className="ni-npw__text" data-text={textStep || undefined}>
          {expression ? (
            <div className="ni-npw__expr">
              <ExpressionView
                expr={expression}
                renderBlank={renderBlank}
                breakAt={brk && brk.at > 0 ? brk : undefined}
              />
            </div>
          ) : null}
          {looseBlanks.length > 0 ? (
            <div className="ni-npw__answers">{looseBlanks.map((b) => renderBlank(b.id))}</div>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <div
      ref={rootRef}
      className="ni-npw"
      data-tier={tier}
      data-disabled={disabled ? 'true' : undefined}
      data-layout={plan.stacked && !rowed ? 'stack' : 'side'}
      // Counted base-ten pieces: what each mode drew them at (counted px), so a check can hold
      // the chosen one to the largest.
      data-judged={pieces && askTier.final && sameRoom ? askTier.seen : undefined}
      data-check={rowed ? 'beside' : plan.check}
      data-pad={rowed ? 'row' : undefined}
      data-pad-shape={rowed && rowPlan ? rowPlan.shape : undefined}
      data-ask={mode}
      data-count={
        tight ? 'tight' : singleRow ? 'blocks' : countable || pieces ? 'normal' : undefined
      }
      data-pic={picByKeys ? 'keys' : undefined}
      data-blanks={closeBlanks ? 'close' : undefined}
      style={
        picByKeys
          ? ({
              ...handRootStyle,
              '--npw-pic-w': `${picByKeys.w}px`,
              '--npw-pic-h': `${picByKeys.h}px`,
            } as CSSProperties)
          : handRootStyle
      }
    >
      <div ref={askRef} className="ni-npw__ask" style={{ maxWidth: askBox.w, maxHeight: askBox.h }}>
        {legible ? (
          parts
        ) : (
          <Scaled maxWidth={plan.ask.w} maxHeight={plan.ask.h}>
            {parts}
          </Scaled>
        )}
      </div>
      <div ref={actRef} className="ni-npw__controls">
        <NumberPadKeys
          onKey={onKey}
          onEnter={submit}
          allowDecimal={allowDecimal}
          disabled={!interactive}
          highlighted={pressedKey}
          shape={rowed && rowPlan ? rowPlan.shape : plan.shape}
          compact={rowed || plan.compact}
        />
        <CheckButton
          onPress={submit}
          disabled={!interactive || !complete}
          compact={rowed || plan.check === 'beside'}
        />
      </div>
      {inviteHand}
    </div>
  );
}

/** A boxed digit's name by its place, ones first. */
const DIGIT_BLANK_KEYS = [
  'ui.widget.blank-digit-ones',
  'ui.widget.blank-digit-tens',
  'ui.widget.blank-digit-hundreds',
];

const exprTokensOf = (s: ConfigFor<'number-pad'>['stimulus']): readonly ExpressionToken[] =>
  s.kind === 'expression' ? s.expr.tokens : [];

/** Each stacked fraction's box (`frac-<i>-a` / `-b`), its side and the number on the other side. */
function fracBlankContext(
  tokens: readonly ExpressionToken[],
): [string, { side: 'a' | 'b'; other: number }][] {
  return tokens.flatMap((tok, i): [string, { side: 'a' | 'b'; other: number }][] => {
    if (tok.t !== 'frac') return [];
    if (tok.a === 'blank' && typeof tok.b === 'number')
      return [[`frac-${i}-a`, { side: 'a', other: tok.b }]];
    if (tok.b === 'blank' && typeof tok.a === 'number')
      return [[`frac-${i}-b`, { side: 'b', other: tok.a }]];
    return [];
  });
}

/**
 * The blank ids an expression draws in its text: `blank` tokens, and a stacked fraction's blank top
 * or bottom (`frac-<token index>-a` / `-b`, as ExpressionView names them; K02 slice 5c, FRA.05).
 */
function tokenBlankIds(tokens: readonly ExpressionToken[]): string[] {
  return tokens.flatMap((tok, i) => {
    if (tok.t === 'blank' || tok.t === 'digits') return [tok.id];
    if (tok.t !== 'frac') return [];
    return [
      ...(tok.a === 'blank' ? [`frac-${i}-a`] : []),
      ...(tok.b === 'blank' ? [`frac-${i}-b`] : []),
    ];
  });
}

export default NumberPadWidget;
