import { type SpokenCard, type SpokenToken, spokenTokenText } from '@number-island/shared';
import { Fragment, type ReactNode } from 'react';
import { useNarrationText } from '../../preferences/UiProvider';
import { pictureProps } from './a11y';
import { markDigit } from './markDigit';
import './spoken-card.css';

/**
 * K27 (#240): the spoken-number card. A format without a picture slot shows here the numbers its
 * prompt says ("+7", "46", "79¢", "6:55"), in the prompt's own form and never the finished state.
 * The play screen draws it beside the speaker bubble while the prompt's words are not on screen
 * (`SpokenNumberCard`).
 *
 * A flat sunshine felt tag with the kit's stitch (as the rule and "around" tags): no lift, no press
 * state, not focusable, so it reads as a sign and never as a key. One line: each number with the
 * signs before it ("84 − 56 = ?"). Pictures, never words: a move's hop points its way (right for
 * +, left for −); minutes add a small clock, money a coin, a count the shape it counts. Its
 * accessible name is the card as written, once.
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
      return (
        <span className="ni-spoken__move" data-way={k.v < 0 ? 'back' : 'on'}>
          <HopPicture back={k.v < 0} />
          <span className="ni-spoken__row">
            {k.unit === 'min' ? <ClockPicture /> : null}
            {numeral}
          </span>
        </span>
      );
    case 'money':
      return (
        <span className="ni-spoken__row">
          <CoinPicture />
          {numeral}
        </span>
      );
    case 'count':
      return (
        <span className="ni-spoken__row">
          {numeral}
          <ShapePicture pic={k.pic} />
        </span>
      );
    default:
      return numeral;
  }
}

/** A stitched hop arc with its tip on the way it goes (the skip rule's hop, #234). */
function HopPicture({ back }: { back: boolean }) {
  return (
    <svg className="ni-spoken__hop" viewBox="0 0 96 32" aria-hidden="true">
      <g transform={back ? 'translate(96 0) scale(-1 1)' : undefined}>
        <path d="M8 28 Q48 -6 84 24" className="ni-spoken__arc" />
        <path d="M74 20 L86 27 L88 13" className="ni-spoken__tip" />
      </g>
    </svg>
  );
}

/** A small clock face: the move is in minutes. */
function ClockPicture() {
  return (
    <svg className="ni-spoken__pic" viewBox="0 0 32 32" aria-hidden="true" data-pic="clock">
      <circle cx="16" cy="16" r="13" className="ni-spoken__face" />
      <path d="M16 8 V16 L22 19" className="ni-spoken__hands" />
    </svg>
  );
}

/** A small felt coin: the number is money. */
function CoinPicture() {
  return (
    <svg className="ni-spoken__pic" viewBox="0 0 32 32" aria-hidden="true" data-pic="coin">
      <circle cx="16" cy="16" r="13" className="ni-spoken__coin" />
      <circle cx="16" cy="16" r="8.5" className="ni-spoken__coin-rim" />
    </svg>
  );
}

/** One of the things the number counts: a rectangle, a square or a chart square. */
function ShapePicture({ pic }: { pic: 'rectangle' | 'square' | 'cell' }) {
  const [w, h] = pic === 'rectangle' ? [30, 16] : [20, 20];
  return (
    <svg className="ni-spoken__pic" viewBox="0 0 32 32" aria-hidden="true" data-pic={pic}>
      <rect
        x={(32 - w) / 2}
        y={(32 - h) / 2}
        width={w}
        height={h}
        rx={pic === 'cell' ? 2 : 3}
        className={pic === 'cell' ? 'ni-spoken__cell' : 'ni-spoken__shape'}
      />
    </svg>
  );
}

// The lazy import in SpokenNumberCard takes the default export (fewer bytes at boot).
export default SpokenCardView;
