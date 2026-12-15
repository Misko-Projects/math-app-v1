// K27 (#240): builds an item's spoken-number card from its template's `said` pattern and the
// prompt's vars, so the card always says what the prompt says.
//
// A pattern is tokens split by single spaces. `{x}` is a prompt var, a bare number is itself:
//   {x}            a number ("46"); a var like "6:55" is a time
//   {x}/100        hundredths written as a decimal ("0.29", "0.4")
//   {x}^{d}        a number with the place of digit {d} marked ("825", the 2 marked)
//   +{x} -{x}      a move with its hop ("+7", "−20"); a trailing @min is minutes
//   ±{x}:{dir}     a move whose way is the var {dir}: "more" is +, "less" is −
//   {x}¢  ${x}     money in cents ("79¢") or dollars ("$1.10"), from cents
//   {x}@square     a count beside a picture of one (@rectangle, @square, @cell)
//   + - × = ? > <  a sign

import {
  MINUS,
  type SpokenCard,
  type SpokenToken,
  spokenCardFits,
  spokenCardSchema,
  TIMES,
} from '@number-island/shared';

type Vars = Readonly<Record<string, string | number>>;

const SIGNS: Record<string, Extract<SpokenToken, { t: 'sign' }>['v']> = {
  '+': '+',
  '-': MINUS,
  [MINUS]: MINUS,
  '×': TIMES,
  '=': '=',
  '?': '?',
  '>': '>',
  '<': '<',
};

function value(ref: string, vars: Vars, pattern: string): string | number {
  const m = /^\{(\w+)\}$/.exec(ref);
  if (!m) {
    if (!/^\d+$/.test(ref)) throw new Error(`said "${pattern}": "${ref}" is not a var or a number`);
    return Number(ref);
  }
  const v = vars[m[1] as string];
  if (v === undefined) throw new Error(`said "${pattern}": the prompt has no var ${ref}`);
  return v;
}

function numberOf(ref: string, vars: Vars, pattern: string): number {
  const v = value(ref, vars, pattern);
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) throw new Error(`said "${pattern}": ${ref} is not a number`);
  return n;
}

const REF = String.raw`(\{\w+\}|\d+)`;
const MOVE = new RegExp(String.raw`^([+\-${MINUS}±])${REF}(?::\{(\w+)\})?(@min)?$`);
const CENTS = new RegExp(`^${REF}¢$`);
const DOLLARS = new RegExp(String.raw`^\$${REF}$`);
const COUNT = new RegExp(`^${REF}@(rectangle|square|cell)$`);
const NUM = new RegExp(String.raw`^${REF}(/100)?(\^\{\w+\})?$`);

function token(word: string, vars: Vars, pattern: string): SpokenToken {
  const sign = SIGNS[word];
  if (sign) return { t: 'sign', v: sign };
  let m = MOVE.exec(word);
  if (m) {
    const by = numberOf(m[2] as string, vars, pattern);
    let up = m[1] === '+';
    if (m[1] === '±') {
      const dir = m[3] === undefined ? undefined : vars[m[3]];
      if (dir !== 'more' && dir !== 'less') {
        throw new Error(`said "${pattern}": ± needs a way var of "more" or "less"`);
      }
      up = dir === 'more';
    } else if (m[3] !== undefined) {
      throw new Error(`said "${pattern}": only ± takes a way var`);
    }
    const v = up ? by : -by;
    return m[4] ? { t: 'move', v, unit: 'min' } : { t: 'move', v };
  }
  m = CENTS.exec(word);
  if (m) return { t: 'money', cents: numberOf(m[1] as string, vars, pattern), style: 'cents' };
  m = DOLLARS.exec(word);
  if (m) return { t: 'money', cents: numberOf(m[1] as string, vars, pattern), style: 'dollars' };
  m = COUNT.exec(word);
  if (m) {
    const pic = m[2] as 'rectangle' | 'square' | 'cell';
    return { t: 'count', v: numberOf(m[1] as string, vars, pattern), pic };
  }
  m = NUM.exec(word);
  if (m) {
    const raw = value(m[1] as string, vars, pattern);
    const time = typeof raw === 'string' ? /^(\d{1,2}):(\d\d)$/.exec(raw) : null;
    if (time) return { t: 'time', h: Number(time[1]), m: Number(time[2]) };
    const n = numberOf(m[1] as string, vars, pattern);
    if (m[2]) {
      // Hundredths as the prompt writes them: 40 → "0.4", 29 → "0.29".
      return { t: 'num', v: n / 100, places: n % 10 === 0 ? 1 : 2 };
    }
    if (m[3]) {
      const d = String(numberOf(m[3].slice(1), vars, pattern));
      const digits = String(Math.abs(n));
      const at = digits.lastIndexOf(d);
      if (d.length !== 1 || at < 0 || digits.indexOf(d) !== at) {
        throw new Error(`said "${pattern}": ${d} is not one digit of ${n}`);
      }
      return { t: 'num', v: n, mark: digits.length - 1 - at };
    }
    return { t: 'num', v: n };
  }
  throw new Error(`said "${pattern}": cannot read "${word}"`);
}

/** The card a pattern makes from an item's prompt vars; throws when it cannot be drawn. */
export function spokenCard(pattern: string, vars: Vars): SpokenCard {
  const card: SpokenCard = { tokens: pattern.split(' ').map((w) => token(w, vars, pattern)) };
  const ok = spokenCardSchema.safeParse(card);
  if (!ok.success) {
    throw new Error(`said "${pattern}" cannot be drawn: ${ok.error.issues[0]?.message ?? ''}`);
  }
  if (!spokenCardFits(card)) throw new Error(`said "${pattern}" is too wide for the top bar`);
  return card;
}
