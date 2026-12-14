// What the Clock Tower & Ferry draws around the shared workshop screen (05 §4 W9, rules 2, 3 and
// 6), without the runner or the store: a harbour by day (the pier's sky; water from the mat's
// foot), the jetty, the tower with its ticket window, and the ferry tickets the request will bring.
//
// The footer keeps the pier's height, so the widget's room is exactly the pier's. In the band,
// left to right: the request's progress beads (small), the jetty up to the ticket window, the
// tower (always at one place), and one place per unit of the request's reward: empty, a ferry
// ticket goes here. Each rise of the runner's `materialEarned` puts the next ticket in place at
// once (`../play/tray`).
//
// No time is drawn anywhere: a clock face 50 px tall cannot be read to the minute, and a time in
// the band would be one the child is asked to read or set. The tower's face has its twelve marks
// and no hands. At the ticket window, after an accepted right answer, a ticket is stamped (the
// stamp is a little ferry, its stub punched); after a wrong answer, or a lesson turn answered
// wrong, a blank ticket lies there (no stamp, no hole). Before an answer the window is empty.
// These are still pictures (reduced motion shows the same); they belong to the task that was
// answered and to its cue. The ferry itself is kept for the summary, so it means one thing.

import { type ArtProps, materialArt, useNarrationText } from '@number-island/ui';
import type { ComponentType, CSSProperties } from 'react';
import { Beads, type PlayGround } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { TrayFlight, type TrayTally, trayCheers, trayLabelKey, useTrayTally } from '../play/tray';
import './tower.css';

// ---------------------------------------------------------------- colours and sizes

/** Felt colours, literal (the screen is not in a felt scene root): the kit's palette. */
export const FELT = {
  stone: '#e6ddcb',
  stoneEdge: '#a0937c',
  roof: '#c5633d',
  roofEdge: '#9d4a2b',
  face: '#fffbf2',
  rim: '#e2a62a',
  wood: '#c89a69',
  woodTop: '#dcb88e',
  woodEdge: '#8e6741',
  paper: '#f6eedb',
  paperEdge: '#8e6741',
  sea: '#3f5e8a',
  seaLight: '#e2e9ee',
  ink: '#5a4a42',
} as const;

/** The footer picture's height (the band is 54 px; the picture overhangs 11 px top and bottom). */
const H = 50;
/** The tower in the band: inside the footer picture's 50 px. */
export const TOWER_W = 44;
const TOWER_H = 54;
/** The tower in the band: 49 px tall, inside the footer picture's 50 px (as the Market's stall). */
export const TOWER_BAND = 40;

// ---------------------------------------------------------------- the ticket at the window

/** The ticket's outline: notched corners, as the island's ticket (64 × 34 box). */
const STUB_PATH =
  'M6 2H58a4 4 0 0 0 4 4V12a5 5 0 0 0 0 10V28a4 4 0 0 0-4 4H6a4 4 0 0 0-4-4V22a5 5 0 0 0 0-10V6a4 4 0 0 0 4-4Z';

/**
 * The ticket at the window. `stamped`: its stub is coral and punched (a hole), and a round stamp
 * with a little ferry sits on it: the ticket is made. Not stamped: a blank paper ticket, the same
 * shape, nothing on it.
 */
export function WindowTicket({ stamped, width = 64 }: { stamped: boolean; width?: number }) {
  const h = (width * 34) / 64;
  return (
    <svg
      width={width}
      height={h}
      viewBox="0 0 64 34"
      aria-hidden="true"
      data-part="window-ticket"
      data-stamped={stamped ? 'true' : 'false'}
    >
      <path d={STUB_PATH} fill={FELT.paper} />
      {stamped ? (
        <g>
          <path
            d="M6 2H18V32H6a4 4 0 0 0-4-4V22a5 5 0 0 0 0-10V6a4 4 0 0 0 4-4Z"
            fill={FELT.roof}
          />
          {/* The punched hole: the jetty's planks show through it. */}
          <circle
            cx="10.5"
            cy="17"
            r="3.4"
            fill={FELT.woodTop}
            stroke={FELT.roofEdge}
            strokeWidth="1.4"
          />
          {/* The stamp: a ring of sea ink with a little ferry. */}
          <g transform="rotate(-10 41 17)">
            <circle cx="41" cy="17" r="11" fill="none" stroke={FELT.sea} strokeWidth="2.2" />
            <path d="M33.5 18.5H48.5L46 22.5H36Z" fill={FELT.sea} />
            <rect x="37" y="13" width="7.5" height="5" rx="1.2" fill={FELT.sea} />
            <path d="M42.5 13V10.5" stroke={FELT.sea} strokeWidth="2" strokeLinecap="round" />
          </g>
        </g>
      ) : null}
      <path
        d="M18 4.5V29.5"
        stroke={FELT.paperEdge}
        strokeWidth="1.6"
        strokeDasharray="2 2.6"
        strokeLinecap="round"
      />
      <path
        d={STUB_PATH}
        fill="none"
        stroke={FELT.paperEdge}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** What the window shows for the moment on screen: nothing, a stamped ticket, a blank ticket. */
export type TowerView = null | 'stamped' | 'blank';

export function viewFor(moment: Pick<SceneMoment, 'cue' | 'given' | 'missed'>): TowerView {
  if (!moment.given) return null;
  // A lesson turn answered wrong shows the blank ticket too, though no cue is on screen.
  if (!moment.cue) return moment.missed ? 'blank' : null;
  return moment.cue.kind === 'right' ? 'stamped' : 'blank';
}

/** The band's jetty is at most this wide, px (it ends at the ticket window). */
export const JETTY_MAX = 200;

/**
 * A short jetty: three long boards running its length (no cross joints, so it never reads as a
 * strip of equal units to count) on three mooring posts standing in the water.
 */
export function Jetty({ w, h = 22 }: { w: number; h?: number }) {
  const deck = 12;
  const posts = [10, w / 2, w - 10];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" data-part="jetty">
      {posts.map((px) => (
        <rect
          key={px}
          x={px - 3}
          y={deck - 2}
          width="6"
          height={h - deck + 1}
          rx="2"
          fill={FELT.woodEdge}
        />
      ))}
      <rect x="1" y="1" width={w - 2} height={deck} rx="3" fill="#d2a874" />
      <path
        d={`M5 ${1 + deck / 3}H${w - 5}M5 ${1 + (2 * deck) / 3}H${w - 5}`}
        stroke={FELT.woodEdge}
        strokeWidth="1.1"
        opacity="0.65"
      />
      <rect
        x="1"
        y="1"
        width={w - 2}
        height={deck}
        rx="3"
        fill="none"
        stroke={FELT.woodEdge}
        strokeWidth="1.8"
      />
    </svg>
  );
}

/** One stitched wave in the open water (decoration; nothing to read or count). */
function Wave({ w = 34 }: { w?: number }) {
  const n = Math.max(2, Math.round(w / 12));
  const step = (w - 4) / n;
  const d = Array.from({ length: n }, () => `q${step / 2} -4 ${step} 0`).join(' ');
  return (
    <svg width={w} height="10" viewBox={`0 0 ${w} 10`} aria-hidden="true" data-part="wave">
      <path
        d={`M2 7 ${d}`}
        fill="none"
        stroke="#fffbf2"
        strokeWidth="1.8"
        strokeDasharray="3 2.4"
        strokeLinecap="round"
        opacity="0.9"
      />
    </svg>
  );
}

/**
 * The open water and the short jetty up to the ticket window; at the window's end the ticket of
 * the moment (stamped or blank) lies on the jetty's last boards.
 */
export function JettyPlace({
  view,
  momentKey,
  retry = true,
}: {
  view: TowerView;
  momentKey: string | number;
  /** Whether the child may try this item again (only after an `again` cue). */
  retry?: boolean;
}) {
  const t = useNarrationText();
  const label =
    view === 'stamped'
      ? t('ui.tower.stamped')
      : view === 'blank'
        ? t(retry ? 'ui.tower.blank' : 'ui.tower.blank-done')
        : t('ui.tower.tower');
  return (
    <div className="relative flex min-w-0 flex-1 items-end justify-end" style={{ height: H }}>
      {/* Said without moving focus (06): what the picture shows; never a time or a number. */}
      <span className="sr-only" aria-live="polite" data-testid="tower-said">
        {view ? label : ''}
      </span>
      {/* The open water: one or two stitched waves, nothing else (the ferry is the summary's). */}
      <div
        className="flex min-w-0 flex-1 items-end justify-around self-stretch overflow-hidden pb-[6px]"
        aria-hidden="true"
        data-part="open-water"
      >
        <span className="mb-[14px] leading-[0]">
          <Wave />
        </span>
        <span className="leading-[0] max-[899px]:hidden">
          <Wave w={46} />
        </span>
      </div>
      <div
        className="relative flex-none leading-[0]"
        style={{ width: JETTY_MAX, height: H }}
        data-testid="tower-jetty"
      >
        <span className="absolute bottom-0 left-0 leading-[0]">
          <Jetty w={JETTY_MAX} />
        </span>
        <div
          key={momentKey}
          role="img"
          aria-label={label}
          className={`absolute right-1 bottom-[9px] leading-[0] ${view ? 'ni-tower-ticket' : ''}`}
          style={{ width: 64, height: 34 }}
          data-testid="tower-window"
          data-view={view ?? 'idle'}
        >
          {view ? <WindowTicket stamped={view === 'stamped'} /> : null}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the tower

/** The tower's plain face: its twelve marks, no hands (no time is ever shown). */
function PlainFace({ x, y, r }: { x: number; y: number; r: number }) {
  // Twelve small dots just inside the rim (the quarters a little larger): marks, never rays.
  const marks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return {
      cx: x + Math.sin(a) * (r - 2),
      cy: y - Math.cos(a) * (r - 2),
      r: i % 3 === 0 ? 0.85 : 0.6,
    };
  });
  return (
    <g data-part="face">
      <circle cx={x} cy={y} r={r} fill={FELT.face} stroke={FELT.stoneEdge} strokeWidth="1.6" />
      {marks.map((m) => (
        <circle key={`${m.cx}-${m.cy}`} cx={m.cx} cy={m.cy} r={m.r} fill={FELT.ink} data-mark="" />
      ))}
    </g>
  );
}

/**
 * The clock tower: a felt stone shaft with a coral roof and a plain face, and at its foot the
 * ticket window (a little sunshine awning over a wooden counter). At one place in the band
 * whatever the answer.
 */
export function Tower({ size = TOWER_W }: { size?: number }) {
  return (
    <svg
      width={size}
      height={(TOWER_H * size) / TOWER_W}
      viewBox={`0 0 ${TOWER_W} ${TOWER_H}`}
      aria-hidden="true"
      data-part="tower"
      overflow="visible"
    >
      <rect
        x="9"
        y="14"
        width="26"
        height="39"
        rx="2"
        fill={FELT.stone}
        stroke={FELT.stoneEdge}
        strokeWidth="1.6"
      />
      <path
        d="M13 26H31M13 38H31"
        stroke={FELT.stoneEdge}
        strokeWidth="1"
        strokeDasharray="3 2.4"
        opacity="0.9"
      />
      <path
        d="M6 15L22 1L38 15Z"
        fill={FELT.roof}
        stroke={FELT.roofEdge}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <PlainFace x={22} y={22} r={7} />
      {/* The ticket window: an opening, a sunshine awning, a counter board. */}
      <rect x="14" y="36" width="16" height="11" rx="1.5" fill="#6d5340" />
      <path
        d="M12 36H32L30 32H14Z"
        fill={FELT.rim}
        stroke="#b07f1c"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect
        x="12"
        y="46"
        width="20"
        height="3.5"
        rx="1"
        fill={FELT.wood}
        stroke={FELT.woodEdge}
        strokeWidth="1.2"
      />
      <path d="M2 53H42" stroke={FELT.woodEdge} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- the tickets (the tray)

/** A tray place is this wide; the ticket's art box is larger (the ticket itself is drawn about 31 × 23 px). */
export const TRAY_SLOT = 30;
export const TRAY_ART = 38;

/** An empty place for a ticket: a dashed ticket outline. */
function TicketPlace() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" data-ticket-piece="empty">
      <rect
        x="2.5"
        y="7.5"
        width="25"
        height="15"
        rx="2.5"
        fill="none"
        stroke={FELT.woodEdge}
        strokeWidth="1.7"
        strokeDasharray="3 2.4"
      />
    </svg>
  );
}

/**
 * The request's places for tickets, one per unit of its reward: the set ones are the tickets
 * earned, in fives. A wrong first try makes the next empty place wobble once; a right answer with
 * every ticket already in place makes the row hop.
 */
export function TicketTray({
  total,
  made,
  wobble = false,
  wobbleKey,
  hop = false,
  Ticket = materialArt.ticket,
}: {
  total: number;
  made: number;
  wobble?: boolean;
  wobbleKey?: string | number;
  hop?: boolean;
  Ticket?: ComponentType<ArtProps>;
}) {
  const label = useNarrationText()(trayLabelKey('ui.tower.tray', made), { n: made });
  const count = Math.max(total, made);
  const groups = Array.from({ length: Math.ceil(count / 5) }, (_, g) =>
    Array.from({ length: Math.min(5, count - g * 5) }, (_, k) => g * 5 + k),
  );
  return (
    <div
      role="img"
      aria-label={label}
      className="ni-tower-tray relative flex h-12 items-center"
      data-testid="tower-tray"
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
                className="ni-tower-slot relative flex h-[30px] w-[30px] flex-none items-center justify-center leading-[0]"
                style={{ '--i': i } as CSSProperties}
                data-tower-slot={i}
                data-set={i < made ? 'true' : undefined}
                data-newest={i === made - 1 ? 'true' : undefined}
                data-wobble={wobbles ? 'true' : undefined}
              >
                {i < made ? (
                  <span
                    className="ni-tower-piece absolute"
                    style={{ left: (TRAY_SLOT - TRAY_ART) / 2, top: (TRAY_SLOT - TRAY_ART) / 2 }}
                  >
                    <Ticket size={TRAY_ART} />
                  </span>
                ) : (
                  <TicketPlace />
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

/** The harbour by day: the pier's sky, water from the mat's foot (the jetty is in the footer). */
export const towerGround: PlayGround = {
  frame: 'ni-tower',
  strip: 'ni-tower__water',
};

/** The footer of a tower task: the beads (small), the jetty and its window, the tower, the tickets. */
export function TowerBottom({
  done,
  total,
  reward,
  tally,
  moment,
  Ticket = materialArt.ticket,
}: {
  done: number;
  total: number;
  /** Places for tickets: the request's reward units. */
  reward: number;
  tally: TrayTally;
  moment: Pick<SceneMoment, 'key' | 'cue' | 'given' | 'missed'>;
  Ticket?: ComponentType<ArtProps>;
}) {
  const { lit, glow } = useTrayTally(tally);
  const view = viewFor(moment);
  return (
    <div className="flex w-full items-center gap-3">
      <div className="ni-tower-beads flex min-w-0 flex-none max-[899px]:-my-2">
        <Beads done={done} total={total} />
      </div>
      <div className="-my-[11px] flex min-w-0 flex-1">
        <JettyPlace view={view} momentKey={moment.key} retry={moment.cue?.kind === 'again'} />
      </div>
      <div className="-my-[11px] flex-none leading-[0]" data-testid="tower-building">
        <Tower size={TOWER_BAND} />
      </div>
      {/* Upright (under 900 px) the fives stack, 60 px tall: the band keeps the footer's height. */}
      <div className="-my-2.5 flex flex-none items-center max-[899px]:-my-4">
        <TicketTray
          total={reward}
          made={lit}
          wobble={moment.cue?.kind === 'again'}
          wobbleKey={moment.key}
          hop={trayCheers(glow, moment)}
          Ticket={Ticket}
        />
      </div>
    </div>
  );
}

/**
 * Over the workshop area (`../play/tray`): when `materialEarned` rises (a right answer), the next
 * ticket is in place at once and one flies into it from the middle of the widget (700 ms).
 * Reduced motion: the ticket is simply there.
 */
export function TicketFlight(props: {
  earned: number;
  reward: number;
  phase: SceneMoment['phase'];
  cue: SceneMoment['cue'];
  tally: TrayTally;
  momentKey: string | number;
}) {
  const Ticket = materialArt.ticket;
  return (
    <TrayFlight
      {...props}
      target={(i) => `[data-tower-slot="${i}"]`}
      testId="tower-flight"
      size={44}
    >
      <Ticket size={64} />
    </TrayFlight>
  );
}
