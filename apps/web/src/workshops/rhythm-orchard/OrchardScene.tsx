// What the Rhythm Orchard draws around the shared workshop screen (05 §4 W12, rules 2, 3 and 6),
// without the runner or the store: an orchard by day (the pier's sky; a meadow from the mat's
// foot), one tree with the fruit waiting, the bandstand with its drum (one building), and one
// place per fruit the request will bring.
//
// The footer keeps the pier's height, so the widget's room is exactly the pier's. In the band, left
// to right: the request's progress beads (small), the orchard's ground, the tree with its picking
// basket, the bandstand (always at one place), and the fruit tray in fives (`../play/tray`).
//
// The orchard asks addition and multiplication facts, so nothing in the band may be counted as the
// question or its answer: the tree holds ONE fruit at most, never a group, a row or an array; the
// basket holds that one fruit at most; the bandstand has no fruit trees; no digit, no line of
// trees. The only countable fruit is the tray's, small, in its places.
//
// No hurry (05 §4: never a fail state; 04 §6.5): the fruit is ripe from the start and waits for
// ever. It sways at the beat (`./pacing`), set when the question appears and never changed while
// it is open; nothing falls, dims, shrinks or fills with time. A right answer at any speed picks
// it: it lies in the basket under the bare bough, then flies to its place. A wrong first try or a
// missed lesson turn: the fruit still hangs, and the empty basket waits under it. Reduced motion:
// the fruit hangs still.

import { materialArt, useNarrationText } from '@number-island/ui';
import type { CSSProperties } from 'react';
import { useEffect, useSyncExternalStore } from 'react';
import { Beads, mayRetry, type PlayGround } from '../play/PlayScreen';
import { type PaidLedger, type PaidView, viewFor } from '../play/payOrder';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, useTrayTally } from '../play/tray';
import './orchard.css';

// ---------------------------------------------------------------- colours and sizes

/** Felt colours, literal (the screen is not in a felt scene root): the kit's palette. */
export const FELT = {
  leaf: '#79a65f',
  leafLight: '#a9c98a',
  leafEdge: '#354d35',
  bark: '#a8794d',
  barkEdge: '#6b4a2b',
  wicker: '#d9b27a',
  wickerEdge: '#7a5233',
  roof: '#e2685c',
  roofEdge: '#8f3a34',
  post: '#f2e2c4',
  postEdge: '#a0835b',
  drum: '#e2685c',
  drumHead: '#efe6d6',
  cream: '#fbf3dc',
  ink: '#5a4a42',
} as const;

/** The footer picture's height (the band is 54 px; the picture overhangs top and bottom). */
const H = 50;
/** The bandstand, in the band. */
export const STAND_W = 46;
const STAND_H = 50;
/** The tree (its bough reaching right) with its picking basket. */
export const MOMENT_W = 98;
const TREE_W = 64;
/** The fruit on the bough and in the basket: the tray fruit's size and icon (`TRAY_ART`). */
const FRUIT = 34;

export type OrchardProduct = 'fruit';
export const isOrchardProduct = (id: string): id is OrchardProduct => id === 'fruit';

export function Fruit({ size }: { size: number }) {
  const Art = materialArt.fruit;
  return <Art size={size} />;
}

// ---------------------------------------------------------------- the tree and the basket

/**
 * The orchard's one tree: a felt canopy on a short trunk, no fruit of its own. `fruit`: the ripe
 * fruit hangs from the bough on a stem and sways at `beatMs` (one sway there and back, ±3°).
 */
export function FruitTree({ fruit, beatMs }: { fruit: boolean; beatMs: number }) {
  return (
    <span className="relative inline-block leading-[0]" style={{ width: TREE_W, height: H }}>
      <svg
        width={TREE_W}
        height={H}
        viewBox={`0 0 ${TREE_W} 50`}
        aria-hidden="true"
        data-part="tree"
      >
        {/* The bough the fruit hangs from, reaching out of the crown. */}
        <path
          d="M38 22C43 20 47 18.5 51 18.5"
          fill="none"
          stroke={FELT.barkEdge}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M38 22C43 20 47 18.5 51 18.5"
          fill="none"
          stroke={FELT.bark}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path d="M22 49V30H28V49Z" fill={FELT.bark} />
        <path d="M22 49V30H28V49" fill="none" stroke={FELT.barkEdge} strokeWidth="1.6" />
        <path
          d="M25 3C36 3 45 10 45 19C45 27 38 32 30 31C27 34 23 34 20 31C12 32 5 27 5 19C5 10 14 3 25 3Z"
          fill={FELT.leaf}
        />
        <path
          d="M12 17C13 12 18 8.5 24 8"
          fill="none"
          stroke={FELT.leafLight}
          strokeWidth="1.3"
          strokeDasharray="2.4 2"
          strokeLinecap="round"
        />
        <path
          d="M25 3C36 3 45 10 45 19C45 27 38 32 30 31C27 34 23 34 20 31C12 32 5 27 5 19C5 10 14 3 25 3Z"
          fill="none"
          stroke={FELT.leafEdge}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M1 49H63" stroke={FELT.barkEdge} strokeWidth="2" strokeLinecap="round" />
      </svg>
      {fruit ? (
        // Hung from the bough's end (x 50, y 18): a short stem, then the fruit, 34 px, ending at the ground line.
        <span
          className="ni-orchard-sway absolute leading-[0]"
          style={{ left: 33, top: 17, '--beat': `${beatMs}ms` } as CSSProperties}
          data-part="tree-fruit"
          data-beat={beatMs}
        >
          <svg
            width="2"
            height="4"
            viewBox="0 0 2 4"
            aria-hidden="true"
            className="ms-[16px] block"
          >
            <path d="M1 0V4" stroke={FELT.barkEdge} strokeWidth="1.6" />
          </svg>
          <span className="-mt-[5px] block leading-[0]">
            <Fruit size={FRUIT} />
          </span>
        </span>
      ) : null}
    </span>
  );
}

/** The picking basket under the tree: empty (waiting), or holding the one fruit just picked. */
export function PickBasket({ holding }: { holding: boolean }) {
  return (
    <span
      className="relative inline-block leading-[0]"
      style={{ width: 32, height: 40 }}
      data-part="basket"
      data-holding={holding ? 'true' : 'false'}
    >
      {holding ? (
        <span
          className="absolute leading-[0]"
          style={{ left: -1, top: 0 }}
          data-part="basket-fruit"
        >
          <Fruit size={FRUIT} />
        </span>
      ) : null}
      <svg
        width="32"
        height="19"
        viewBox="0 0 26 16"
        aria-hidden="true"
        className="absolute bottom-0 left-0"
      >
        <path d="M1 2H25L22 15H4Z" fill={FELT.wicker} />
        <path
          d="M3 6.5H23M4 10.5H22"
          stroke={FELT.wickerEdge}
          strokeWidth="1"
          strokeDasharray="2.2 1.8"
        />
        <path
          d="M1 2H25L22 15H4Z"
          fill="none"
          stroke={FELT.wickerEdge}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** What the tree shows for the moment on screen (`../play/payOrder` `viewFor`). */
export type OrchardView = PaidView<OrchardProduct>;

function viewLabel(view: OrchardView, retry: boolean): string {
  if (!view) return 'ui.orchard.orchard';
  if (view.made) return 'ui.orchard.picked';
  return retry ? 'ui.orchard.waiting' : 'ui.orchard.waiting-done';
}

/**
 * The tree's place: the fruit on the bough while one is still to pick (`waits`), or picked into
 * the basket; after a wrong try, the fruit hanging and the empty basket under it.
 */
export function TreePlace({
  view,
  waits,
  beatMs,
  momentKey,
  retry = true,
}: {
  view: OrchardView;
  /** A fruit is still to be picked in this request (the tray is not full). */
  waits: boolean;
  beatMs: number;
  momentKey: string | number;
  retry?: boolean;
}) {
  const t = useNarrationText();
  const label = t(viewLabel(view, retry));
  const picked = view?.made === true;
  return (
    <div className="relative flex min-w-0 flex-1 items-end justify-end" style={{ height: H }}>
      {/* Said without moving focus (06): what the picture shows; never a number. */}
      <span className="sr-only" aria-live="polite" data-testid="orchard-said">
        {view ? label : ''}
      </span>
      <div
        role="img"
        aria-label={label}
        className="relative flex flex-none items-end justify-start gap-0 leading-[0]"
        style={{ width: MOMENT_W, height: H }}
        data-testid="orchard-moment"
        data-view={view ? (view.made ? 'picked' : 'waiting') : 'idle'}
      >
        <FruitTree key={momentKey} fruit={waits && !picked} beatMs={beatMs} />
        {view ? (
          <span key={`b${momentKey}`} className="ni-orchard-moment leading-[0]">
            <PickBasket holding={picked} />
          </span>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the bandstand

/**
 * The Rhythm Orchard as one building: a little felt bandstand (a coral roof with a cream stitch,
 * two posts) with its drum. No fruit trees: the band's one fruit is the tree's. At one place in the
 * band whatever the answer.
 */
export function Bandstand({ size = STAND_W }: { size?: number }) {
  return (
    <svg
      width={size}
      height={(STAND_H * size) / STAND_W}
      viewBox={`0 0 ${STAND_W} ${STAND_H}`}
      aria-hidden="true"
      data-part="bandstand"
      overflow="visible"
    >
      {/* Floor and posts. */}
      <path d="M3 44H43V48H3Z" fill={FELT.post} stroke={FELT.postEdge} strokeWidth="1.5" />
      <path d="M7 44V18M39 44V18" stroke={FELT.postEdge} strokeWidth="4" strokeLinecap="round" />
      <path d="M7 44V18M39 44V18" stroke={FELT.post} strokeWidth="1.6" strokeLinecap="round" />
      {/* The roof, with a finial. */}
      <path d="M1 19L23 5L45 19Z" fill={FELT.roof} />
      <path
        d="M6 17L23 7.5L40 17"
        fill="none"
        stroke={FELT.cream}
        strokeWidth="1.2"
        strokeDasharray="2.4 2"
      />
      <path
        d="M1 19L23 5L45 19Z"
        fill="none"
        stroke={FELT.roofEdge}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="4" r="2.4" fill={FELT.cream} stroke={FELT.roofEdge} strokeWidth="1.2" />
      {/* The drum on the floor, with its two sticks. */}
      <path d="M14 30V41Q23 45 32 41V30Z" fill={FELT.drum} />
      <path d="M15 32L19 40L23 32L27 40L31 32" fill="none" stroke={FELT.cream} strokeWidth="1.3" />
      <path d="M14 30V41Q23 45 32 41V30" fill="none" stroke={FELT.roofEdge} strokeWidth="1.5" />
      <ellipse
        cx="23"
        cy="30"
        rx="9"
        ry="3"
        fill={FELT.drumHead}
        stroke={FELT.roofEdge}
        strokeWidth="1.4"
      />
      <path
        d="M19 28L13 22M27 28L33 22"
        stroke={FELT.barkEdge}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M0 49H46" stroke={FELT.barkEdge} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- the fruit tray

/** A tray place is this wide; the fruit's art box is a little larger. */
export const TRAY_SLOT = 28;
export const TRAY_ART = 34;

/** An empty place: a dashed round outline of a fruit. */
function FruitPlace() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" data-fruit-piece="empty">
      <circle
        cx="14"
        cy="15"
        r="10"
        fill="none"
        stroke={FELT.wickerEdge}
        strokeWidth="1.7"
        strokeDasharray="3 2.4"
      />
    </svg>
  );
}

/**
 * The ghost (G1+, `timedChallenges` on; `./ghost`): a stitched leaf outline over the place the
 * child's own best run had reached. No number, no time, no word; it never changes colour.
 */
function GhostLeaf() {
  return (
    <svg
      width="16"
      height="12"
      viewBox="0 0 16 12"
      aria-hidden="true"
      className="absolute -top-[11px] left-[6px]"
      data-testid="orchard-ghost"
    >
      {/* Above the place's dashed circle (which starts 5 px down the slot), never touching it. */}
      <path
        d="M1.5 10C2 4 7 1 14.5 1.5C14 8 9 11 1.5 10ZM2.5 9.5L10 4"
        fill="none"
        stroke={FELT.leafEdge}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * The request's places for fruit, one per unit of its reward: the set ones are the fruit picked,
 * in fives. A wrong first try makes the next empty place wobble once; a right answer with every
 * fruit already in place makes the row hop. `ghostAt`: the place the ghost leaf marks, or none.
 */
export function FruitTray({
  total,
  made,
  wobble = false,
  wobbleKey,
  hop = false,
  ghostAt = null,
}: {
  total: number;
  made: number;
  wobble?: boolean;
  wobbleKey?: string | number;
  hop?: boolean;
  ghostAt?: number | null;
}) {
  const label = useNarrationText()('ui.orchard.tray', { n: made });
  const count = Math.max(total, made);
  const groups = Array.from({ length: Math.ceil(count / 5) }, (_, g) =>
    Array.from({ length: Math.min(5, count - g * 5) }, (_, k) => g * 5 + k),
  );
  return (
    <div
      role="img"
      aria-label={label}
      className="ni-orchard-tray relative flex items-center"
      data-testid="orchard-tray"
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
                className="ni-orchard-slot relative flex h-[28px] w-[28px] flex-none items-center justify-center leading-[0]"
                style={{ '--i': i } as CSSProperties}
                data-fruit-slot={i}
                data-set={i < made ? 'true' : undefined}
                data-newest={i === made - 1 ? 'true' : undefined}
                data-wobble={wobbles ? 'true' : undefined}
              >
                {i < made ? (
                  <span
                    className="absolute"
                    style={{ left: (TRAY_SLOT - TRAY_ART) / 2, top: (TRAY_SLOT - TRAY_ART) / 2 }}
                    data-fruit-piece="set"
                  >
                    <Fruit size={TRAY_ART} />
                  </span>
                ) : (
                  <FruitPlace />
                )}
                {ghostAt === i ? <GhostLeaf /> : null}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the ground and the footer

/** The orchard by day: the pier's sky, a meadow from the mat's foot. */
export const orchardGround: PlayGround = {
  frame: 'ni-orchard',
  strip: 'ni-orchard__meadow',
};

export const usePaid = (ledger: PaidLedger) => useSyncExternalStore(ledger.subscribe, ledger.get);

/** The footer of an orchard task: the beads (small), the tree, the bandstand, the tray. */
export function OrchardBottom({
  done,
  total,
  order,
  tally,
  ledger,
  moment,
  beatMs,
  ghostAt = null,
}: {
  done: number;
  total: number;
  /** The request's units (all fruit). */
  order: readonly OrchardProduct[];
  tally: TrayTally;
  ledger: PaidLedger;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
  /** The beat for the question on screen (`./pacing`). */
  beatMs: number;
  ghostAt?: number | null;
}) {
  const { lit, glow } = useTrayTally(tally);
  const paid = usePaid(ledger);
  const view = viewFor(moment, order, paid, lit);
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-orchard-beads flex min-w-0 flex-none max-[899px]:-my-2">
        <Beads done={done} total={total} />
      </div>
      <div className="-my-[11px] flex min-w-0 flex-1">
        <TreePlace
          view={view}
          waits={lit < order.length}
          beatMs={beatMs}
          momentKey={moment.key}
          retry={mayRetry(moment.cue)}
        />
      </div>
      <div className="-my-[11px] flex-none leading-[0]" data-testid="orchard-building">
        <Bandstand />
      </div>
      <div className="-my-2.5 flex flex-none items-center max-[899px]:-my-4">
        <FruitTray
          total={order.length}
          made={lit}
          wobble={moment.cue?.kind === 'again'}
          wobbleKey={moment.key}
          hop={trayCheers(glow, moment)}
          ghostAt={ghostAt}
        />
      </div>
    </div>
  );
}

/**
 * Over the workshop area (`../play/tray`): when `materialEarned` rises (a right answer), the next
 * fruit is in place at once and a fruit flies into it from the middle of the widget (700 ms); the
 * ledger records which task paid it. Reduced motion: it is simply there.
 */
export function FruitFlight(props: {
  earned: number;
  order: readonly OrchardProduct[];
  phase: SceneMoment['phase'];
  cue: SceneMoment['cue'];
  tally: TrayTally;
  ledger: PaidLedger;
  momentKey: string | number;
}) {
  const { earned, order, ledger, momentKey, ...rest } = props;
  useEffect(() => {
    const last = ledger.get();
    const next = last ? last.unit + 1 : 0;
    if (earned > next && earned <= order.length) ledger.set({ key: momentKey, unit: earned - 1 });
  }, [earned, momentKey, ledger, order.length]);
  return (
    <TrayFlight
      {...rest}
      earned={earned}
      reward={order.length}
      momentKey={momentKey}
      target={(i) => `[data-fruit-slot="${i}"]`}
      testId="orchard-flight"
      size={44}
    >
      <Fruit size={52} />
    </TrayFlight>
  );
}
