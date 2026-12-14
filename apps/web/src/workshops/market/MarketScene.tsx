// What the Market draws around the shared workshop screen (05 §4 W8, rules 2, 3 and 6), without
// the runner or the store: a sunny market square by day (margins only), the stall's table, the
// stall, and the island coins the request will bring.
//
// The footer keeps the pier's height, so the widget's room is exactly the pier's. In the band,
// left to right: the request's progress beads (small), the stall's table, the stall (always at one
// place), and one place per unit of the request's reward: empty, an island coin goes here. The
// stall stands between the money on the table and the island coins in the tray, so the two are
// never side by side. Each rise of the runner's `materialEarned` puts the next island coin in
// place at once (`../play/tray`).
//
// The table shows only what the item and the accepted answer say (`./heldCount`). Before that it
// is a bare table: no coins, no numbers. A make-change answer: the held count, the price on its
// sign, then each coin the child gave, smallest first, with the count it reaches on its own sign,
// ending on what was paid. A pay or count answer: the coins biggest first and their one total on a
// sign. Anything else right: an island coin on the stall's counter. A wrong answer, or a lesson
// turn answered wrong: an empty paper bag on the table. These are still pictures (reduced motion
// shows the same); they belong to the task that was answered and to its cue.

import { type ArtProps, materialArt, useNarrationText } from '@number-island/ui';
import { BillArt, CoinArt } from '@number-island/ui/scene-art';
import {
  type ComponentType,
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Beads, mayRetry, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, trayLabelKey, useTrayTally } from '../play/tray';
import { amountText, type CountStep, type MarketView, marketView, type Piece } from './heldCount';
import './market.css';

// ---------------------------------------------------------------- colours and sizes

/** Felt colours, literal (the screen is not in a felt scene root). */
const WOOD = { top: '#e6c999', face: '#d9b47e', edge: '#6b4a2b' };
/** The stall's table: painted blue felt, the Market's own colour (the sign's ink is on cream). */
const TABLE = { top: '#b5d6dd', face: '#93c0ca', edge: '#3e6c78', stitch: '#eef6f7' };
const AWNING = { red: '#d9715b', cream: '#fbf1dc', edge: '#9c4a35' };
const BAG = { fill: '#d9b47e', fold: '#c49a62', edge: '#7a5634' };

/** The footer picture's height (the band is 54 px; the picture overhangs 11 px top and bottom). */
const H = 50;
/** The table's height: the signs (24 px) stand in front of it. */
const TABLE_H = 20;
/** The money widgets' quarter, drawn in the band at this diameter: the dime is then 22 px. */
export const QUARTER_PX = 30.3;
/** A one-dollar bill in the band (the widgets' bill, 235 × 104). */
export const BILL_H = 22;
/** The widest the table is drawn. */
export const TABLE_MAX = 480;

// ---------------------------------------------------------------- the money on the table

/** One piece of the widgets' money at the band's size: a coin to scale, or a one-dollar bill. */
function Money({ piece }: { piece: Piece }) {
  return (
    <span className="flex flex-none items-end leading-[0]" data-money={piece}>
      {piece === 'dollar' ? (
        <BillArt dollars={1} height={BILL_H} plain />
      ) : (
        <CoinArt kind={piece} quarterPx={QUARTER_PX} />
      )}
    </span>
  );
}

/**
 * An amount on its own framed sign, written as the item writes its amounts. `price` takes the look
 * of the room's "Buy it for" card and `paid` the look of its "They gave" card, so a child sees
 * where the count starts and where it must end; the signs between are plain.
 */
function Sign({
  text,
  cents,
  part,
  style,
}: {
  text: string;
  cents: number;
  part: 'price' | 'step' | 'paid' | 'total';
  style?: CSSProperties;
}) {
  return (
    <span className="ni-market-sign flex-none" style={style} data-sign={part} data-cents={cents}>
      {text}
    </span>
  );
}

/** A sign's height, and the room between two signs, px. */
export const SIGN_H = 20;
const SIGN_GAP = 8;
/** A sign's width for an amount `chars` long ("$1.00" is 5): about 8.4 px a glyph and its frame. */
export const signWidth = (chars: number): number => Math.ceil(chars * 8.4 + 10);

/**
 * The told count's timing, ms (with motion): the price is there at once; then each coin lands
 * (`COIN_IN` long) and, `SIGN_AFTER` later, the count it reaches appears (`SIGN_IN` long), the
 * next coin `STEP_MS` after the one before. Five coins end before 1.5 s (`countEndsMs`).
 */
export const COUNT_TIMING = {
  firstMs: 150,
  STEP_MS: 240,
  COIN_IN: 220,
  SIGN_AFTER: 120,
  SIGN_IN: 200,
};
const coinDelay = (i: number) => COUNT_TIMING.firstMs + i * COUNT_TIMING.STEP_MS;
const signDelay = (i: number) => coinDelay(i) + COUNT_TIMING.SIGN_AFTER;
/** When the told count of `n` coins is still. */
export const countEndsMs = (n: number): number =>
  n === 0
    ? 0
    : Math.max(coinDelay(n - 1) + COUNT_TIMING.COIN_IN, signDelay(n - 1) + COUNT_TIMING.SIGN_IN);

/** Where the held count's signs and coins stand, from its left end, px; `width` is all of it. */
export function countLayout(view: Extract<MarketView, { kind: 'count' }>) {
  const texts = [view.price, ...view.steps.map((s) => s.total)].map((c) => amountText(c, 'money'));
  const w = signWidth(Math.max(...texts.map((t) => t.length)));
  const pitch = w + SIGN_GAP;
  const signs = texts.map((text, i) => ({
    text,
    cents: i === 0 ? view.price : (view.steps[i - 1] as CountStep).total,
    x: i * pitch,
  }));
  // A hop: each coin stands over the room between the count before it and the count it reaches.
  const coins = view.steps.map((s, i) => ({ piece: s.piece, cx: (i + 1) * pitch - SIGN_GAP / 2 }));
  return { w, signs, coins, width: signs.length * pitch - SIGN_GAP };
}

/**
 * The held count (make-change): the price, then each coin with the count it reaches, to what was
 * paid. The amounts stand on one row of signs along the table's front, all one width, so the
 * count reads left to right in even steps; each coin stands over the room between the count
 * before it and the count it reaches (a hop, as on the widget's count-up line). The widgets'
 * coins print no value: the signs carry it. With motion it is told in order (`COUNT_TIMING`).
 */
function HeldCount({ view }: { view: Extract<MarketView, { kind: 'count' }> }) {
  const L = countLayout(view);
  const n = view.steps.length;
  return (
    <span
      className="absolute bottom-0 left-1"
      style={{ width: L.width, height: H }}
      data-testid="market-count"
      data-price={view.price}
      data-paid={view.paid}
    >
      {L.signs.map((s, i) => (
        <Sign
          // biome-ignore lint/suspicious/noArrayIndexKey: a sign has no identity beyond its place
          key={`s${i}`}
          text={s.text}
          cents={s.cents}
          part={i === 0 ? 'price' : i === n ? 'paid' : 'step'}
          style={
            {
              position: 'absolute',
              left: s.x,
              bottom: 0,
              width: L.w,
              height: SIGN_H,
              ...(i > 0
                ? { '--d': `${signDelay(i - 1)}ms`, '--t': `${COUNT_TIMING.SIGN_IN}ms` }
                : {}),
            } as CSSProperties
          }
        />
      ))}
      {L.coins.map((c, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a coin has no identity beyond its place
          key={`c${i}`}
          className="ni-market-lay absolute flex justify-center"
          style={
            {
              left: c.cx - 20,
              width: 40,
              bottom: SIGN_H - 2,
              '--d': `${coinDelay(i)}ms`,
              '--t': `${COUNT_TIMING.COIN_IN}ms`,
            } as CSSProperties
          }
          data-count-coin={i}
        >
          <Money piece={c.piece} />
        </span>
      ))}
    </span>
  );
}

/** The till (pay, count): the pieces biggest first, in fives, and their one total on a sign. */
function Till({ view }: { view: Extract<MarketView, { kind: 'till' }> }) {
  const groups: Piece[][] = [];
  for (let i = 0; i < view.pieces.length; i += 5) groups.push(view.pieces.slice(i, i + 5));
  return (
    <span
      className="absolute bottom-[16px] left-1 flex items-end gap-[10px]"
      data-testid="market-till"
      data-total={view.total}
    >
      {groups.map((g, gi) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a five has no identity beyond its place
        <span key={gi} className="flex items-end gap-[3px]" data-five={gi}>
          {g.map((p, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a piece has no identity beyond its place
            <Money key={i} piece={p} />
          ))}
        </span>
      ))}
      <Sign text={amountText(view.total, view.unit)} cents={view.total} part="total" />
    </span>
  );
}

/**
 * The stall's table, in every state: a wooden top and its front board, low enough that the signs
 * stand in front of it and the coins above it (nothing counted is drawn over it).
 */
function Table({ w }: { w: number }) {
  const h = TABLE_H;
  return (
    <svg
      className="absolute bottom-0 left-0"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      data-part="table"
    >
      <rect x="1" y="1" width={w - 2} height={h - 2} rx="4" fill={TABLE.face} />
      <rect x="1" y="1" width={w - 2} height="6" rx="3" fill={TABLE.top} />
      <path
        d={`M8 ${h - 5}H${w - 8}`}
        stroke={TABLE.stitch}
        strokeWidth="1.4"
        strokeDasharray="4 3"
        opacity="0.9"
      />
      <rect
        x="1"
        y="1"
        width={w - 2}
        height={h - 2}
        rx="4"
        fill="none"
        stroke={TABLE.edge}
        strokeWidth="1.8"
      />
    </svg>
  );
}

/** An empty paper bag standing on the table: the customer's shopping is not done yet. */
function EmptyBag() {
  return (
    <svg
      className="absolute"
      style={{ right: 10, bottom: TABLE_H - 3 }}
      width="34"
      height="38"
      viewBox="0 0 34 38"
      aria-hidden="true"
      data-part="bag"
    >
      <path
        d="M4 8H30L32 37H2Z"
        fill={BAG.fill}
        stroke={BAG.edge}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M4 8L8 2H26L30 8"
        fill={BAG.fold}
        stroke={BAG.edge}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9 14H25"
        stroke="#f3e2c0"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="3 2.5"
      />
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

/**
 * The amounts the table shows, as a screen reader reads them: the held count's signs in order
 * (the price, each count reached, what was paid), or the till's one total, written as the signs
 * write them. Nothing for any other view (and so nothing before an answer is accepted).
 */
export function moneyDescription(view: MarketView): string | undefined {
  if (view?.kind === 'count')
    return countLayout(view)
      .signs.map((s) => s.text)
      .join(', ');
  if (view?.kind === 'till') return amountText(view.total, view.unit);
  return undefined;
}

/** What the Market shows for the moment on screen. */
export function viewFor(moment: Pick<SceneMoment, 'cue' | 'given' | 'missed'>): MarketView {
  if (!moment.given) return null;
  // A lesson turn answered wrong shows the empty bag too, though no cue is on screen.
  if (!moment.cue) return moment.missed ? marketView(moment.given, false) : null;
  return marketView(moment.given, moment.cue.kind === 'right');
}

/** The stall's table, beside the stall: bare, the held count, the till, or the empty bag. */
export function TablePlace({
  view,
  momentKey,
  retry = true,
}: {
  view: MarketView;
  momentKey: string | number;
  /** Whether the child may try this item again (`mayRetry`: not after the last try): else the last try's line. */
  retry?: boolean;
}) {
  const t = useNarrationText();
  const [ref, slot] = useWidth<HTMLDivElement>();
  const w = Math.min(slot, TABLE_MAX);
  const label =
    view === null
      ? t('ui.market.market')
      : view.kind === 'bag'
        ? t(retry ? 'ui.market.bag' : 'ui.market.bag-done')
        : view.kind === 'count'
          ? t('ui.market.count')
          : view.kind === 'till'
            ? t('ui.market.till')
            : t('ui.market.coin');
  let picture: ReactNode = null;
  if (w > 0) {
    picture = (
      <>
        <Table w={w} />
        {view?.kind === 'count' ? <HeldCount view={view} /> : null}
        {view?.kind === 'till' ? <Till view={view} /> : null}
        {view?.kind === 'bag' ? <EmptyBag /> : null}
      </>
    );
  }
  return (
    <div ref={ref} className="flex min-w-0 flex-1 justify-end">
      {/* Said without moving focus (06): what the picture shows; never a number. */}
      <span className="sr-only" aria-live="polite" data-testid="market-said">
        {view ? label : ''}
      </span>
      <div
        key={momentKey}
        role="img"
        aria-label={label}
        // After an accepted answer, the amounts on the table for a screen reader to explore (the
        // live region above stays a short line with no number).
        aria-description={moneyDescription(view)}
        className="relative flex-none leading-[0]"
        style={{ width: w, height: H }}
        data-testid="market-table"
        data-view={view === null ? 'idle' : view.kind}
      >
        {picture}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the stall

export const STALL_W = 56;
const STALL_H = 54;
/** The stall in the band: inside the footer picture's 50 px. */
const STALL_BAND = 51;

/**
 * The market stall: a striped felt awning on two posts over a counter with a wooden till box. At
 * one place in the band whatever the answer; after a right answer with nothing else to show, an
 * island coin lies on its counter.
 */
export function Stall({
  coin = false,
  size = STALL_BAND,
  Coin = materialArt.coin,
}: {
  coin?: boolean;
  size?: number;
  Coin?: ComponentType<ArtProps>;
}) {
  const k = size / STALL_W;
  const stripes = [0, 1, 2, 3, 4, 5, 6];
  return (
    <span className="relative inline-block leading-[0]" data-coin={coin ? 'true' : undefined}>
      <svg
        width={size}
        height={STALL_H * k}
        viewBox={`0 0 ${STALL_W} ${STALL_H}`}
        aria-hidden="true"
        data-part="stall"
        overflow="visible"
      >
        <path d="M7 16V53M49 16V53" stroke={WOOD.edge} strokeWidth="3" strokeLinecap="round" />
        {stripes.map((i) => (
          <path
            key={i}
            d={`M${3 + i * 7.15} 6H${10.15 + i * 7.15}V17Q${6.6 + i * 7.15} 22 ${3 + i * 7.15} 17Z`}
            fill={i % 2 === 0 ? AWNING.red : AWNING.cream}
          />
        ))}
        <path
          d="M3 6H53V17Q49.4 22 45.85 17Q42.3 22 38.7 17Q35.1 22 31.55 17Q28 22 24.4 17Q20.8 22 17.25 17Q13.7 22 10.15 17Q6.6 22 3 17Z"
          fill="none"
          stroke={AWNING.edge}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M2 6L8 1H48L54 6Z"
          fill={AWNING.red}
          stroke={AWNING.edge}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <rect
          x="3"
          y="36"
          width="50"
          height="17"
          rx="3"
          fill={WOOD.face}
          stroke={WOOD.edge}
          strokeWidth="1.8"
        />
        <rect x="3" y="36" width="50" height="5" rx="2" fill={WOOD.top} />
        <rect
          x="31"
          y="27"
          width="17"
          height="10"
          rx="2"
          fill="#b98a56"
          stroke={WOOD.edge}
          strokeWidth="1.6"
        />
        <path d="M35 32H44" stroke={WOOD.edge} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M1 53H55" stroke={WOOD.edge} strokeWidth="2" strokeLinecap="round" />
      </svg>
      {coin ? (
        // The island coin just earned, the size of one in the tray, on the counter.
        <span
          className="absolute leading-[0]"
          style={{ left: 7 * k - 6, top: 36 * k - 28 }}
          data-part="stall-coin"
        >
          <Coin size={TRAY_ART} />
        </span>
      ) : null}
    </span>
  );
}

// ---------------------------------------------------------------- the island coins (the tray)

/** A tray place is this wide; the island coin's art box is larger (its disc is about 22 px). */
export const TRAY_SLOT = 26;
export const TRAY_ART = 34;

/** An empty place for an island coin: a dashed ring. */
function CoinPlace() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" data-coin-piece="empty">
      <circle
        cx="13"
        cy="13"
        r="10.5"
        fill="none"
        stroke={WOOD.edge}
        strokeWidth="1.7"
        strokeDasharray="3 2.4"
      />
    </svg>
  );
}

/**
 * The request's places for island coins, one per unit of its reward: the set ones are the coins
 * earned, in fives. A wrong first try makes the next empty place wobble once; a right answer with
 * every coin already in place makes the row hop.
 */
export function CoinTray({
  total,
  made,
  wobble = false,
  wobbleKey,
  hop = false,
  Coin = materialArt.coin,
}: {
  total: number;
  made: number;
  wobble?: boolean;
  wobbleKey?: string | number;
  hop?: boolean;
  Coin?: ComponentType<ArtProps>;
}) {
  const label = useNarrationText()(trayLabelKey('ui.market.tray', made), { n: made });
  const count = Math.max(total, made);
  const groups = Array.from({ length: Math.ceil(count / 5) }, (_, g) =>
    Array.from({ length: Math.min(5, count - g * 5) }, (_, k) => g * 5 + k),
  );
  return (
    <div
      role="img"
      aria-label={label}
      className="ni-market-tray relative flex h-12 items-center"
      data-testid="market-tray"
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
                className="ni-market-slot relative flex h-[26px] w-[26px] flex-none items-center justify-center leading-[0]"
                style={{ '--i': i } as CSSProperties}
                data-market-slot={i}
                data-set={i < made ? 'true' : undefined}
                data-newest={i === made - 1 ? 'true' : undefined}
                data-wobble={wobbles ? 'true' : undefined}
              >
                {i < made ? (
                  <span
                    className="ni-market-piece absolute"
                    style={{ left: (TRAY_SLOT - TRAY_ART) / 2, top: (TRAY_SLOT - TRAY_ART) / 2 }}
                  >
                    <Coin size={TRAY_ART} />
                  </span>
                ) : (
                  <CoinPlace />
                )}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the ground and the footer

/** The Market by day: the pier's sky, a sunny square from the mat's foot (the table is in the footer). */
export const marketGround: PlayGround = {
  frame: 'ni-market',
  strip: 'ni-market__square',
};

/** The footer of a Market task: the beads (small), the table, the stall, the island coins. */
export function MarketBottom({
  done,
  total,
  reward,
  tally,
  moment,
  Coin = materialArt.coin,
}: {
  done: number;
  total: number;
  /** Places for island coins: the request's reward units. */
  reward: number;
  tally: TrayTally;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
  Coin?: ComponentType<ArtProps>;
}) {
  const { lit, glow } = useTrayTally(tally);
  const view = viewFor(moment);
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-market-beads flex min-w-0 flex-none max-[899px]:-my-2">
        <Beads done={done} total={total} />
      </div>
      <div className="-my-[11px] flex min-w-0 flex-1">
        <TablePlace view={view} momentKey={moment.key} retry={mayRetry(moment.cue)} />
      </div>
      <div className="-my-[11px] flex-none leading-[0]" data-testid="market-stall">
        <Stall coin={view?.kind === 'coin'} Coin={Coin} />
      </div>
      {/* Upright (under 900 px) the fives stack, 60 px tall: the band keeps the footer's height. */}
      <div className="-my-2.5 flex flex-none items-center max-[899px]:-my-4">
        <CoinTray
          total={reward}
          made={lit}
          wobble={moment.cue?.kind === 'again'}
          wobbleKey={moment.key}
          hop={trayCheers(glow, moment)}
          Coin={Coin}
        />
      </div>
    </div>
  );
}

/**
 * Over the workshop area (`../play/tray`): when `materialEarned` rises (a right answer), the next
 * island coin is in place at once and one flies into it from the middle of the widget (700 ms).
 * Reduced motion: the coin is simply there.
 */
export function CoinFlight(props: {
  earned: number;
  reward: number;
  phase: SceneMoment['phase'];
  cue: SceneMoment['cue'];
  tally: TrayTally;
  momentKey: string | number;
}) {
  const Coin = materialArt.coin;
  return (
    <TrayFlight
      {...props}
      target={(i) => `[data-market-slot="${i}"]`}
      testId="market-flight"
      size={44}
    >
      <Coin size={64} />
    </TrayFlight>
  );
}
