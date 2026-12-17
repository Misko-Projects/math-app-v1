import {
  type CountPic,
  type NarrationKey,
  type SpokenCard,
  type SpokenToken,
  spokenTokenText,
} from '@number-island/shared';
import { type CSSProperties, Fragment, type ReactNode } from 'react';
import { useNarrationText } from '../../preferences/UiProvider';
import { pictureProps } from './a11y';
import { CoinArt } from './CoinArt';
import { markDigit } from './markDigit';
import './spoken-card.css';

/**
 * K27 (#240): the spoken-number card. A format without a picture slot shows here the numbers its
 * prompt says ("+7", "46", "79¢", "6:55"), in the prompt's own form and never the finished state.
 * The play screen draws it beside the speaker bubble while the prompt's words are not on screen
 * (`SpokenNumberCard`).
 *
 * A flat sand felt tag with a wood edge and the kit's cream stitch (a felt piece's look, never the
 * sunshine of Check and the keys): no lift, no press state, not focusable, so it reads as a sign
 * and never as a key. One line: each number with the signs before it ("84 − 56 = ?"), the digits'
 * cap height centred in the card. Pictures, never words: a move's hop over its own number points
 * its way (right for +, left for −); minutes add a small clock, money the tray's silver coin, a
 * count a small picture of what it counts, drawn as its activity draws it (CountPicture). Its
 * accessible name says each number once, in full ("4 rectangles, 2 squares", "Back 75 minutes",
 * "4 groups of 2"), never the answer.
 */
export function SpokenCardView({ card }: { card: SpokenCard }) {
  const t = useNarrationText();
  const lines = spokenLines(card.tokens);
  const marked = (d: string) => t('ui.widget.expr.marked', { d });
  return (
    <div className="ni-spoken" data-spoken-card="" {...pictureProps(spokenLabel(card.tokens, t))}>
      {lines.map((line, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a card's lines never reorder
        <Fragment key={i}>
          {/* Two numbers with no sign between them ("587,236" and "100,000") are kept apart by
              a stitch, so they never read as one number; not the number after rows or groups,
              which is how many in each ("4 [row] 2", 4 rows of 2). */}
          {i > 0 && line[0]?.t !== 'sign' && !eachAfter(lines[i - 1]) ? (
            <span className="ni-spoken__sep" aria-hidden="true" />
          ) : null}
          <div className="ni-spoken__line" aria-hidden="true">
            {line.map((k, j) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a line's tokens never reorder
              <SpokenTokenView key={j} token={k} marked={marked} />
            ))}
          </div>
        </Fragment>
      ))}
    </div>
  );
}

/** A line ending in rows or groups: a number right after it says how many in each. */
const eachAfter = (line: readonly SpokenToken[] | undefined) => {
  const k = line?.at(-1);
  return k?.t === 'count' && (k.pic === 'row' || k.pic === 'group');
};

type Say = (key: NarrationKey, vars?: Record<string, string | number>) => string;

/**
 * The card's accessible name: each number once, as the prompt says it. A count with its picture's
 * words ("6 sides", "4 rectangles, 2 squares"), a number after rows or groups as "of" ("4 rows of
 * 2"), minutes as a move back or on ("Back 75 minutes"), a marked digit after its number.
 */
export function spokenLabel(tokens: readonly SpokenToken[], t: Say): string {
  let out = '';
  tokens.forEach((k, i) => {
    const prev = tokens[i - 1];
    let text = spokenTokenText(k);
    if (k.t === 'count') {
      text = t(`ui.spoken.${k.pic}.${k.v === 1 ? 'one' : 'many'}` as NarrationKey, { n: k.v });
    } else if (k.t === 'move' && k.unit === 'min') {
      text = t(k.v < 0 ? 'ui.clock.earlier' : 'ui.clock.later', { minutes: Math.abs(k.v) });
    } else if (k.t === 'num' && k.mark !== undefined) {
      const digits = String(Math.abs(k.v));
      text += `, ${t('ui.widget.expr.marked', { d: digits[digits.length - 1 - k.mark] as string })}`;
    } else if (
      k.t === 'num' &&
      prev?.t === 'count' &&
      (prev.pic === 'row' || prev.pic === 'group')
    ) {
      text = t('ui.spoken.of', { n: text });
    }
    // Two counts in a row are two things said ("4 rectangles, 2 squares").
    const sep = prev?.t === 'count' && k.t === 'count' ? ', ' : ' ';
    out += i === 0 ? text : sep + text;
  });
  return out;
}

/** The card's groups, in one line: each holds one number (or "?") and the signs before it. */
export function spokenLines(tokens: readonly SpokenToken[]): SpokenToken[][] {
  const lines: SpokenToken[][] = [];
  let line: SpokenToken[] = [];
  for (const k of tokens) {
    line.push(k);
    const value = k.t !== 'sign' || k.v === '?';
    if (value) {
      lines.push(line);
      line = [];
    }
  }
  if (line.length) lines.push(line);
  return lines;
}

function SpokenTokenView({
  token: k,
  marked,
}: {
  token: SpokenToken;
  marked: (d: string) => string;
}): ReactNode {
  const text = spokenTokenText(k);
  if (k.t === 'sign') return <span className="ni-spoken__sign">{text}</span>;
  const numeral = (
    <span className="ni-spoken__num">
      {k.t === 'num' && k.mark !== undefined ? markDigit(text, k.mark, marked) : text}
    </span>
  );
  switch (k.t) {
    case 'move':
      // The hop sits over its own number (the clock, for minutes, beside them both).
      return (
        <span className="ni-spoken__move" data-way={k.v < 0 ? 'back' : 'on'}>
          {k.unit === 'min' ? <ClockPicture /> : null}
          <HopPicture back={k.v < 0} />
          {numeral}
        </span>
      );
    case 'money':
      return (
        <span className="ni-spoken__row">
          <CoinArt kind="quarter" quarterPx={34} className="ni-spoken__coin" />
          {numeral}
        </span>
      );
    case 'count':
      return (
        <span className="ni-spoken__row">
          {numeral}
          {k.pic === 'rectangle' || k.pic === 'square' ? (
            <PiecePicture pic={k.pic} />
          ) : (
            <CountPicture pic={k.pic} />
          )}
        </span>
      );
    default:
      return numeral;
  }
}

/**
 * The hop: number-line-jump's hop-button glyph (its HopArrow: a solid arc and a solid head, the
 * same paths), cropped to its ink so it sits low over the number, pointing the way it goes.
 */
function HopPicture({ back }: { back: boolean }) {
  return (
    <svg className="ni-spoken__hop" viewBox="3 10 50 25" aria-hidden="true">
      <g transform={back ? 'translate(56 0) scale(-1 1)' : undefined}>
        <path d="M6 32C12 12 34 6 46 22" className="ni-spoken__arc" />
        <path d="M50 12 48 30 33 23Z" className="ni-spoken__tip" />
      </g>
    </svg>
  );
}

/** A small clock face: the move is in minutes (and, in kindergarten, clock-set's own clock). */
export function ClockPicture() {
  return (
    <svg className="ni-spoken__clock" viewBox="0 0 22 22" aria-hidden="true" data-pic="clock">
      <circle cx="11" cy="11" r="9.5" className="ni-spoken__face" />
      <path d="M11 5.5 V11 L15 13" className="ni-spoken__hands" />
    </svg>
  );
}

/** The puzzle piece the number counts, in the grid's own felt and edge (theme.css --piece-*). */
function PiecePicture({ pic }: { pic: 'rectangle' | 'square' }) {
  const w = pic === 'rectangle' ? 37 : 23;
  return (
    <svg
      className="ni-spoken__piece"
      viewBox={`0 0 ${w} 23`}
      width={w}
      height={23}
      aria-hidden="true"
      data-pic={pic}
    >
      <rect
        x="1.5"
        y="1.5"
        width={w - 3}
        height="20"
        rx="3"
        fill={`var(--piece-${pic})`}
        stroke={`var(--piece-${pic}-edge)`}
        strokeWidth="3"
      />
      {pic === 'rectangle' ? <path d={`M${w / 2} 4.5v14`} className="ni-spoken__half" /> : null}
    </svg>
  );
}

/** Three counters in a tray or a group's loop: the things an array or a group holds. */
const dots = (pts: readonly (readonly [number, number])[]) =>
  pts.map(([x, y]) => (
    <circle key={`${x} ${y}`} cx={x} cy={y} r="5.5" className="ni-spoken__dot" />
  ));

/** A wedge of a pie: one of the equal parts fraction-cut cuts (its empty or filled part's paint). */
const WEDGE = 'M4 30V6A24 24 0 0 1 28 30Z';
/** A shape-sort side: a felt stick (a wide deep line under a narrower light one). */
const stick = (d: string) => (
  <>
    <path d={d} className="ni-spoken__stick-edge" />
    <path d={d} className="ni-spoken__stick" />
  </>
);

/**
 * The pictures a count stands beside (#240), one a meaning, each at least the numerals' cap height
 * in design units of px at 40 px numerals, scaled with them (`--pic-h`), strokes 3 units:
 * - part / filled: a wedge as fraction-cut paints an empty and a filled part;
 * - side: a felt stick; same-side: the stick with shape-sort's equal-side tick; corner: two sticks
 *   at a square corner with shape-sort's square-corner box; face: one flat face, the yellow top
 *   of a pale box (alone, a parallelogram would read as a flat shape among the solids);
 * - row / column: three counters in a tray, across or up; group: three in a round loop, as the
 *   groups' containers hold them; tile: one garden square.
 */
const PICS: Record<
  Exclude<CountPic, 'rectangle' | 'square'>,
  { w: number; h: number; body: ReactNode }
> = {
  part: { w: 32, h: 32, body: <path d={WEDGE} className="ni-spoken__part" /> },
  filled: { w: 32, h: 32, body: <path d={WEDGE} className="ni-spoken__part" data-filled="" /> },
  side: { w: 34, h: 32, body: stick('M7 26 27 6') },
  'same-side': {
    w: 34,
    h: 32,
    body: (
      <>
        {stick('M7 26 27 6')}
        <path d="M11.5 10.5 22.5 21.5" className="ni-spoken__mark" />
      </>
    ),
  },
  corner: {
    w: 32,
    h: 32,
    body: (
      <>
        {stick('M7 5V25H27')}
        <path d="M12 12H20V20" className="ni-spoken__mark" />
      </>
    ),
  },
  face: {
    w: 42,
    h: 32,
    body: (
      <>
        <path d="M3 11H31V29H3ZM31 11 39 3V21L31 29Z" className="ni-spoken__box" />
        <path d="M3 11 11 3H39L31 11Z" className="ni-spoken__face-flat" />
      </>
    ),
  },
  row: {
    w: 56,
    h: 28,
    body: (
      <>
        <rect x="1.5" y="1.5" width="53" height="25" rx="7" className="ni-spoken__tray" />
        {dots([
          [12.5, 14],
          [28, 14],
          [43.5, 14],
        ])}
      </>
    ),
  },
  column: {
    // 52 tall at 40 px numerals: with 11 px of felt above and below, 4 px clear of the stitch.
    w: 28,
    h: 52,
    body: (
      <>
        <rect x="1.5" y="1.5" width="25" height="49" rx="7" className="ni-spoken__tray" />
        {dots([
          [14, 12],
          [14, 26],
          [14, 40],
        ])}
      </>
    ),
  },
  group: {
    // 32 tall, so it stands 4 px clear of the stitch inside the card's usual felt.
    w: 42,
    h: 32,
    body: (
      <>
        <ellipse cx="21" cy="16" rx="19.5" ry="14.5" className="ni-spoken__tray" />
        {dots([
          [21, 10],
          [13.5, 21.5],
          [28.5, 21.5],
        ])}
      </>
    ),
  },
  tile: {
    w: 30,
    h: 30,
    body: (
      <>
        <rect x="1.5" y="1.5" width="27" height="27" rx="3" className="ni-spoken__tile" />
        <path d="M9 21C9 13 14 9 21 9 21 16 17 21 9 21ZM9 21 16 14" className="ni-spoken__leaf" />
      </>
    ),
  },
};

export function CountPicture({ pic }: { pic: Exclude<CountPic, 'rectangle' | 'square'> }) {
  const { w, h, body } = PICS[pic];
  return (
    <svg
      className="ni-spoken__pic"
      viewBox={`0 0 ${w} ${h}`}
      style={{ '--pic-h': h / 40 } as CSSProperties}
      aria-hidden="true"
      data-pic={pic}
    >
      {body}
    </svg>
  );
}

// The lazy import in SpokenNumberCard takes the default export (fewer bytes at boot).
export default SpokenCardView;
