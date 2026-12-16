import { type SpokenCard, type SpokenToken, spokenTokenText } from '@number-island/shared';
import { Fragment, type ReactNode } from 'react';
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
 * count the puzzle piece it counts, in that piece's felt. Its accessible name is the card as
 * written, once.
 */
export function SpokenCardView({ card }: { card: SpokenCard }) {
  const t = useNarrationText();
  const lines = spokenLines(card.tokens);
  const marked = (d: string) => t('ui.widget.expr.marked', { d });
  const label = card.tokens
    .map((k) => {
      const text = spokenTokenText(k);
      if (k.t === 'num' && k.mark !== undefined) {
        const digits = String(Math.abs(k.v));
        return `${text}, ${marked(digits[digits.length - 1 - k.mark] as string)}`;
      }
      return text;
    })
    .join(' ');
  return (
    <div className="ni-spoken" data-spoken-card="" {...pictureProps(label)}>
      {lines.map((line, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a card's lines never reorder
        <Fragment key={i}>
          {/* Two numbers with no sign between them ("587,236" and "100,000") are kept apart by
              a stitch, so they never read as one number. */}
          {i > 0 && line[0]?.t !== 'sign' ? (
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
          <PiecePicture pic={k.pic} />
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

/** A small clock face: the move is in minutes. */
function ClockPicture() {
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

// The lazy import in SpokenNumberCard takes the default export (fewer bytes at boot).
export default SpokenCardView;
