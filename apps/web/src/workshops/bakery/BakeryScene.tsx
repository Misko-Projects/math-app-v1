// What the Bakery draws around the shared workshop screen (05 §4 W7, rules 2, 3 and 6), without
// the runner or the store: a warm bakery floor by day (margins only), the counter, the bread oven
// and the bread the request will bake.
//
// The footer keeps the pier's height, so the widget's room is exactly the pier's. On the floor,
// left to right: the request's progress beads (small), the counter, the bread oven (always at one
// place), and one place per unit of the request's reward: empty, a loaf goes here. Each rise of
// the runner's `materialEarned` puts the next loaf in place at once (`../play/tray`).
//
// The counter shows only what the item and the accepted answer say (`./counter`). Before that it
// is a plain counter: no ticks, no numbers. A fraction: its measuring line from 0 to the wholes,
// a tick at each part, the wholes numbered, the fraction where it sits (a loaf standing at its
// place, or a long loaf from 0 to it), and the fraction written as the widgets write it. A share:
// the room's own seagull on its post with exactly what was left over, in the room's own sprite.
// Anything else right: a loaf in the oven's mouth. A wrong answer, or a lesson turn answered
// wrong: flat bread on the counter. These are still pictures (reduced motion shows the same);
// they belong to the task that was answered and to its cue.

import { useNarrationText } from '@number-island/ui';
import { FracNumeral, ObjectSprite, SeagullArt } from '@number-island/ui/scene-art';
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Beads, mayRetry, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, trayLabelKey, useTrayTally } from '../play/tray';
import { type BakeryView, bakeryView } from './counter';
import './bakery.css';

// ---------------------------------------------------------------- colours and sizes

/** Felt colours, literal (the screen is not in a felt scene root). */
export const WOOD = { top: '#e6c999', face: '#d9b47e', edge: '#6b4a2b' };
const INK = '#4a3220';
export const CRUST = { fill: '#d99a4e', light: '#efc27f', edge: '#8a5626' };
const DOUGH = { fill: '#e7b36a', edge: '#8a5626' };
const OVEN = { fill: '#e2876b', light: '#f0a98f', edge: '#9c4a35', mouth: '#5b3524' };

/** The footer picture's height (the band is 54 px; the picture overhangs 11 px top and bottom). */
const H = 50;
/** The counter's top edge, where its measuring line is drawn. */
const LINE_Y = 26;
const TICK_PART = 10;
const TICK_WHOLE = 15;
const LABEL_PX = 20;
/** The baker's sign at the counter's left end (a FracNumeral of one-digit parts), and the room before the line's 0. */
const SIGN_W = 42;
const SIGN_GAP = 26;
const END_PAD = 14;
/** The widest the counter is drawn. */
export const COUNTER_MAX = 480;
/** A counted leftover beside the seagull (the room's sprite), drawn 22 px or more. */
export const LEFTOVER = 26;
export const GULL_W = 43;
const GULL_H = 50;

// ---------------------------------------------------------------- bread

/**
 * A loaf (the product): a round felt loaf in the kit bread's colours, drawn nearly as tall as it
 * is wide, so ten of them fit the tray at 26 px and each is counted at 22 px or more both ways.
 */
export function Loaf({ size = 34 }: { size?: number }) {
  const dome =
    'M1.5 21.5C.5 10 5.5 2.5 12 2.5S23.5 10 22.5 21.5Q22.3 23 20.5 23H3.5Q1.7 23 1.5 21.5Z';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" data-part="loaf">
      <path d={dome} fill={CRUST.fill} />
      <path
        d="M5 12C6 7.5 8.5 5 12 4.6"
        stroke={CRUST.light}
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M7.5 15.5l2.5-4.5M11 16.5l2.5-4.5M14.5 15.5l2.5-4.5"
        stroke={CRUST.edge}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d={dome} fill="none" stroke={CRUST.edge} strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

/** A long loaf lying along the counter from x0 to x1, its end exactly at x1. */
function LongLoaf({ x0, x1, y, h = 14 }: { x0: number; x1: number; y: number; h?: number }) {
  const r = Math.min(h / 2, (x1 - x0) / 2);
  const d = `M${x0} ${y + h}V${y + r}Q${x0} ${y} ${x0 + r} ${y}H${x1 - r}Q${x1} ${y} ${x1} ${y + r}V${y + h}Z`;
  return (
    // With motion it grows from 0 to its tick (`ni-bakery-grow`, 700 ms), ending on this still.
    <g className="ni-bakery-grow" data-part="long-loaf" data-x0={x0} data-x1={x1}>
      <path d={d} fill={CRUST.fill} stroke={CRUST.edge} strokeWidth="1.6" strokeLinejoin="round" />
      <path
        d={`M${x0 + r} ${y + 4}H${x1 - r}`}
        stroke={CRUST.light}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  );
}

// ---------------------------------------------------------------- the counter

/** The counter's plank: the place, in every state. */
function Plank({ w }: { w: number }) {
  return (
    <g data-part="plank">
      <rect x="1" y={LINE_Y} width={w - 2} height={H - LINE_Y - 1} rx="6" fill={WOOD.face} />
      <rect x="1" y={LINE_Y} width={w - 2} height="7" rx="3" fill={WOOD.top} />
      <path
        d={`M8 ${H - 4}H${w - 8}`}
        stroke="#fbf1dc"
        strokeWidth="1.4"
        strokeDasharray="4 3"
        opacity="0.9"
      />
      <rect
        x="1"
        y={LINE_Y}
        width={w - 2}
        height={H - LINE_Y - 1}
        rx="6"
        fill="none"
        stroke={WOOD.edge}
        strokeWidth="1.8"
      />
    </g>
  );
}

/** Where the line runs in a counter `w` wide (after the sign at its left end), and the x of a value on it. */
export function lineGeometry(w: number, max: number, signed: boolean) {
  const x0 = signed ? SIGN_W + SIGN_GAP : END_PAD;
  const x1 = w - END_PAD;
  const unit = (x1 - x0) / max;
  return { x0, x1, unit, at: (v: number) => x0 + v * unit };
}

function CounterLine({ view, w }: { view: Extract<BakeryView, { kind: 'line' }>; w: number }) {
  const { max, parts, mark } = view;
  const g = lineGeometry(w, max, mark !== null);
  const ticks = Array.from({ length: max * parts + 1 }, (_, k) => k);
  const xm = mark ? g.at(mark.a / mark.b) : 0;
  return (
    <>
      <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true" overflow="visible">
        <Plank w={w} />
        {mark && mark.a > 0 ? <LongLoaf x0={g.x0} x1={xm} y={LINE_Y - 15} /> : null}
        <path
          d={`M${g.x0} ${LINE_Y}H${g.x1}`}
          stroke={INK}
          strokeWidth="3"
          strokeLinecap="round"
          data-part="line"
        />
        {ticks.map((k) => {
          const isWhole = k % parts === 0;
          const x = g.at(k / parts);
          return (
            <path
              key={k}
              d={`M${x} ${LINE_Y}V${LINE_Y - (isWhole ? TICK_WHOLE : TICK_PART)}`}
              stroke={INK}
              strokeWidth={isWhole ? 3 : 2.4}
              strokeLinecap="round"
              data-tick={k}
              data-x={x}
            />
          );
        })}
        {Array.from({ length: max + 1 }, (_, n) => (
          <text
            // biome-ignore lint/suspicious/noArrayIndexKey: wholes have no identity beyond their place
            key={n}
            x={g.at(n)}
            y={H - 7}
            textAnchor="middle"
            fontFamily="var(--font-display)"
            fontWeight="800"
            fontSize={LABEL_PX}
            fill={INK}
            data-whole={n}
          >
            {n}
          </text>
        ))}
      </svg>
      {mark ? (
        // The baker's sign names the loaf, then the line measures it: a framed board standing on
        // the counter's left end, before the 0, never beside a whole number's label.
        <span
          className="ni-bakery-sign absolute leading-none"
          style={{ left: 2, width: SIGN_W, top: 1, height: H - 4 }}
          data-testid="bakery-sign"
          data-a={mark.a}
          data-b={mark.b}
        >
          <FracNumeral a={mark.a} b={mark.b} />
        </span>
      ) : null}
    </>
  );
}

/** The room's seagull on its post, with exactly what was left over, counted in fives' order. */
function GullCounter({ w, leftover, sprite }: { w: number; leftover: number; sprite: string }) {
  const right = w - GULL_W - 4;
  return (
    <>
      {/* The seagull sits on its post behind the counter's end: the counter hides the post's foot. */}
      <span
        className="absolute leading-[0]"
        style={{ left: right, top: H - GULL_H, width: GULL_W, height: GULL_H }}
        data-testid="bakery-gull"
      >
        <SeagullArt />
      </span>
      <svg
        className="relative"
        width={w}
        height={H}
        viewBox={`0 0 ${w} ${H}`}
        aria-hidden="true"
        overflow="visible"
      >
        <Plank w={w} />
      </svg>
      <span
        className="absolute flex items-end gap-1"
        style={{ right: GULL_W + 10, top: LINE_Y - LEFTOVER }}
        data-testid="bakery-leftovers"
        data-n={leftover}
      >
        {Array.from({ length: leftover }, (_, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: leftovers have no identity beyond their place
            key={i}
            // With motion each hops to the gull in turn (`ni-bakery-hop-in`), ending where it rests.
            className="ni-bakery-hop-in inline-block flex-none leading-[0]"
            style={{ width: LEFTOVER, height: LEFTOVER, '--i': i } as CSSProperties}
            data-leftover={i}
          >
            <ObjectSprite sprite={sprite as never} />
          </span>
        ))}
      </span>
    </>
  );
}

/** Flat bread on the counter, near the oven: the same warm dough, nothing sad. */
function FlatBread({ w }: { w: number }) {
  const x = w - 124;
  const top = LINE_Y - 9;
  return (
    <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true" overflow="visible">
      <Plank w={w} />
      <g data-part="flat-bread">
        <path
          d={`M${x} ${LINE_Y}C${x + 2} ${top + 2} ${x + 16} ${top} ${x + 52} ${top}C${x + 88} ${top} ${x + 102} ${top + 2} ${x + 104} ${LINE_Y}Z`}
          fill={DOUGH.fill}
          stroke={DOUGH.edge}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d={`M${x + 14} ${top + 4}H${x + 90}`}
          stroke="#f3cf93"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setW(Math.floor(el.getBoundingClientRect().width));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** What the Bakery shows for the moment on screen. */
export function viewFor(moment: Pick<SceneMoment, 'cue' | 'given' | 'missed'>): BakeryView {
  if (!moment.given) return null;
  // A lesson turn answered wrong shows the flat bread too, though no cue is on screen.
  if (!moment.cue) return moment.missed ? bakeryView(moment.given, false) : null;
  return bakeryView(moment.given, moment.cue.kind === 'right');
}

/** The counter, beside the oven: plain, the measuring line, the seagull, or flat bread. */
export function CounterPlace({
  view,
  momentKey,
  retry = true,
}: {
  view: BakeryView;
  momentKey: string | number;
  /** Whether the child may try this item again (`mayRetry`: not after the last try): else the last try's line. */
  retry?: boolean;
}) {
  const t = useNarrationText();
  const [ref, slot] = useWidth<HTMLDivElement>();
  const w = Math.min(slot, COUNTER_MAX);
  const label =
    view === null
      ? t('ui.bakery.bakery')
      : view.kind === 'flat'
        ? t(retry ? 'ui.bakery.flat' : 'ui.bakery.flat-done')
        : view.kind === 'line'
          ? t(view.mark ? 'ui.bakery.line' : 'ui.bakery.cut')
          : view.kind === 'gull'
            ? t(view.leftover > 0 ? 'ui.bakery.gull' : 'ui.bakery.gull.none')
            : t('ui.bakery.loaf');
  let picture: ReactNode = null;
  if (w > 0) {
    if (view?.kind === 'line') picture = <CounterLine view={view} w={w} />;
    else if (view?.kind === 'gull')
      picture = <GullCounter w={w} leftover={view.leftover} sprite={view.sprite} />;
    else if (view?.kind === 'flat') picture = <FlatBread w={w} />;
    else
      picture = (
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
          <Plank w={w} />
        </svg>
      );
  }
  return (
    <div ref={ref} className="flex min-w-0 flex-1 justify-end">
      {/* Said without moving focus (06): what the picture shows; never a number or the room's sprite. */}
      <span className="sr-only" aria-live="polite" data-testid="bakery-said">
        {view ? label : ''}
      </span>
      <div
        key={momentKey}
        role="img"
        aria-label={label}
        className="relative flex-none leading-[0]"
        style={{ width: w, height: H }}
        data-testid="bakery-counter"
        data-view={view === null ? 'idle' : view.kind}
      >
        {picture}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the oven

export const OVEN_W = 56;
const OVEN_H = 54;
/** The oven in the band: 49 px tall, inside the footer picture's 50. */
const OVEN_BAND = 51;
/** The bread oven: at one place in the band whatever the answer; after a right answer with nothing else to show, a loaf sits in its mouth. */
export function Oven({ loaf = false, size = OVEN_BAND }: { loaf?: boolean; size?: number }) {
  const k = size / OVEN_W;
  return (
    <span className="relative inline-block leading-[0]" data-loaf={loaf ? 'true' : undefined}>
      <svg
        width={size}
        height={OVEN_H * k}
        viewBox={`0 0 ${OVEN_W} ${OVEN_H}`}
        aria-hidden="true"
        data-part="oven"
        overflow="visible"
      >
        <path d="M37 14V3h8v15Z" fill="#c9b8a4" stroke="#7d6a55" strokeWidth="1.6" />
        <path d="M3 53V34C3 17 14 9 28 9S53 17 53 34V53Z" fill={OVEN.fill} />
        <path
          d="M10 30C12 20 19 15 28 15"
          stroke={OVEN.light}
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M14 53V41C14 33 20 28 28 28S42 33 42 41V53Z" fill={OVEN.mouth} />
        <path
          d="M3 53V34C3 17 14 9 28 9S53 17 53 34V53Z"
          fill="none"
          stroke={OVEN.edge}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M14 53V41C14 33 20 28 28 28S42 33 42 41V53"
          fill="none"
          stroke={OVEN.edge}
          strokeWidth="1.6"
        />
        <path d="M1 53H55" stroke={OVEN.edge} strokeWidth="2" strokeLinecap="round" />
      </svg>
      {loaf ? (
        // The loaf just baked, the size of a loaf in the tray, in the oven's mouth.
        <span
          className="absolute leading-[0]"
          style={{ left: 15 * k, top: OVEN_H * k - TRAY_LOAF }}
          data-part="oven-loaf"
        >
          <Loaf size={TRAY_LOAF} />
        </span>
      ) : null}
    </span>
  );
}

// ---------------------------------------------------------------- the bread (the tray)

/** A loaf in the tray: the art box. */
export const TRAY_LOAF = 26;

/** An empty place for a loaf: a dashed loaf outline. */
function LoafPlace() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" data-loaf-piece="empty">
      <path
        d="M1.5 21.5C.5 10 5.5 2.5 12 2.5S23.5 10 22.5 21.5Q22.3 23 20.5 23H3.5Q1.7 23 1.5 21.5Z"
        fill="none"
        stroke={WOOD.edge}
        strokeWidth="1.7"
        strokeDasharray="3 2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The request's places for bread, one per unit of its reward: the set ones are the loaves baked,
 * in fives. A wrong first try makes the next empty place wobble once; a right answer with every
 * loaf already in place makes the row hop.
 */
export function BreadTray({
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
  const label = useNarrationText()(trayLabelKey('ui.bakery.tray', made), { n: made });
  const count = Math.max(total, made);
  const groups = Array.from({ length: Math.ceil(count / 5) }, (_, g) =>
    Array.from({ length: Math.min(5, count - g * 5) }, (_, k) => g * 5 + k),
  );
  return (
    <div
      role="img"
      aria-label={label}
      className="ni-bakery-tray relative flex h-12 items-center"
      data-testid="bakery-tray"
      data-made={made}
      data-total={count}
      data-hop={hop ? 'true' : undefined}
    >
      {groups.map((group, g) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: groups have no identity beyond their place
        <span key={g} className="flex flex-none items-center gap-0.5" data-five={g}>
          {group.map((i) => {
            const wobbles = wobble && i === made;
            return (
              <span
                key={wobbles ? `w${wobbleKey}` : i}
                className="ni-bakery-slot relative flex w-[26px] flex-none justify-center leading-[0]"
                style={{ '--i': i } as CSSProperties}
                data-bakery-slot={i}
                data-set={i < made ? 'true' : undefined}
                data-newest={i === made - 1 ? 'true' : undefined}
                data-wobble={wobbles ? 'true' : undefined}
              >
                {i < made ? <Loaf size={TRAY_LOAF} /> : <LoafPlace />}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the ground and the footer

/** The Bakery by day: the pier's sky, a warm floor from the mat's foot (the counter is in the footer). */
export const bakeryGround: PlayGround = {
  frame: 'ni-bakery',
  strip: 'ni-bakery__floor',
};

/** The footer of a Bakery task: the beads (small), the counter, the oven, the bread. */
export function BakeryBottom({
  done,
  total,
  reward,
  tally,
  moment,
}: {
  done: number;
  total: number;
  /** Places for bread: the request's reward units. */
  reward: number;
  tally: TrayTally;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
}) {
  const { lit, glow } = useTrayTally(tally);
  const view = viewFor(moment);
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-bakery-beads flex min-w-0 flex-none max-[899px]:-my-2">
        <Beads done={done} total={total} />
      </div>
      <div className="-my-[11px] flex min-w-0 flex-1">
        <CounterPlace view={view} momentKey={moment.key} retry={mayRetry(moment.cue)} />
      </div>
      <div className="-my-[11px] flex-none leading-[0]" data-testid="bakery-oven">
        <Oven loaf={view?.kind === 'loaf'} />
      </div>
      {/* Upright (under 900 px) the fives stack, 60 px tall: the band keeps the footer's height. */}
      <div className="-my-2.5 flex flex-none items-center max-[899px]:-my-4">
        <BreadTray
          total={reward}
          made={lit}
          wobble={moment.cue?.kind === 'again'}
          wobbleKey={moment.key}
          hop={trayCheers(glow, moment)}
        />
      </div>
    </div>
  );
}

/**
 * Over the workshop area (`../play/tray`): when `materialEarned` rises (a right answer), the next
 * loaf is in place at once and a loaf flies into it from the middle of the widget (700 ms).
 * Reduced motion: the loaf is simply there.
 */
export function BreadFlight(props: {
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
      target={(i) => `[data-bakery-slot="${i}"]`}
      testId="bakery-flight"
      size={44}
    >
      <Loaf size={52} />
    </TrayFlight>
  );
}
