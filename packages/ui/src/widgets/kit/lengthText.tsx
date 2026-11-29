import { FracNumeral, fractionWords } from './FractionView';
import './length.css';

/**
 * Lengths in halves and quarters of a unit (K02 slice 6d: MEA.21 rulers, DAT.08 line plots),
 * written as the fraction strand writes fractions: a whole number and a stacked fraction
 * ("2 ¾" with the 3 over the 4), and said in its words ("2 and three fourths"), never as "2.75"
 * or "2 3/4" with a slash. A half is always one half (2/4 is written ½).
 */

/** The whole part and the fraction part (num/den in lowest terms; num 0 for a whole length). */
export function lengthParts(v: number): { whole: number; num: number; den: number } {
  const whole = Math.floor(v + 1e-9);
  const quarters = Math.round((v - whole) * 4);
  if (quarters === 0) return { whole, num: 0, den: 1 };
  if (quarters === 2) return { whole, num: 1, den: 2 };
  return { whole, num: quarters, den: 4 };
}

/** A length as it is said: "2", "three fourths", "2 and one half". */
export function lengthWords(
  t: (key: string, vars?: Record<string, string | number>) => string,
  v: number,
): string {
  const { whole, num, den } = lengthParts(v);
  if (num === 0) return String(whole);
  const part = fractionWords(t, num, den);
  return whole === 0 ? part : t('ui.length.mixed', { w: whole, part });
}

/**
 * A length drawn as a whole numeral and a stacked fraction. Hidden from assistive tech: the
 * control or picture around it carries `lengthWords`.
 */
export function LengthNumeral({ value, className }: { value: number; className?: string }) {
  const { whole, num, den } = lengthParts(value);
  return (
    <span
      className={['ni-len-num', className].filter(Boolean).join(' ')}
      aria-hidden="true"
      data-length={value}
    >
      {whole > 0 || num === 0 ? <span className="ni-len-num__whole">{whole}</span> : null}
      {num > 0 ? <FracNumeral a={num} b={den} className="ni-len-num__frac" /> : null}
    </span>
  );
}
