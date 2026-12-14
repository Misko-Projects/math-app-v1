// A number said and shown as its places, number first: "3 tens and 13 ones" (Refs #36).
//
// Each place is one `word` slot ({tensPart|word}) whose clip says the count and its unit together
// ("thirteen ones", `word.ones-13`), so a prompt is a few clips that join where a person would
// pause, and its display text is the clip's own words ("13 ones", "1 ten"). A symbols item whose
// prompt names its places this way also draws them: the `place-parts` picture, one numeral beside
// one of the kit's pieces per place, in the order the prompt says them.
import type { ItemTemplate, PlacePart, PlacePartPlace, StimulusSpec } from '@number-island/shared';
import { boundNarration, hasBoundNarration } from '../../content/binding';
import { lineSlots } from '../../content/render';

/**
 * A place a count clip can say: the place-parts places, and the thousands of pv.number's
 * "3 thousands." line (Refs #237), which no place-parts picture shows.
 */
export type SaidPlace = PlacePartPlace | 'thousands';

/**
 * The counts each place's clips cover: word.thousands-1 … 9 (a build or card shows at most 9
 * thousands, and a place with none is not said), word.hundreds-0 … 9, word.tens-0 … 19,
 * word.ones-0 … 19.
 */
export const PART_COUNT_MIN: Readonly<Record<SaidPlace, number>> = {
  thousands: 1,
  hundreds: 0,
  tens: 0,
  ones: 0,
};
export const PART_COUNT_MAX: Readonly<Record<SaidPlace, number>> = {
  thousands: 9,
  hundreds: 9,
  tens: 19,
  ones: 19,
};

/** The `word` clip id that says `count` of `place` ("tens-3": "3 tens"; "ones-1": "1 one"). */
export function partWordId(place: SaidPlace, count: number): string {
  if (!Number.isInteger(count) || count < PART_COUNT_MIN[place] || count > PART_COUNT_MAX[place]) {
    throw new RangeError(`no clip says ${count} ${place}`);
  }
  return `${place}-${count}`;
}

/**
 * The value of a `{count|word}` slot that says `count` of `place` in one clip (Refs #36). With no
 * narration bound (a bare generator test) no line is said, so the count stays the number it was:
 * such an item and its solution are exactly what they were, as with `partVars`.
 */
export function partWord(place: SaidPlace, count: number): string | number {
  return hasBoundNarration() ? partWordId(place, count) : count;
}

/**
 * The slot names a generator fills with part clip ids, by place: `tensPart`, `fromTensPart` for
 * pv.regroup's `from` decomposition, or `piecesTensPart` for the pieces a pv.number build offers
 * (PV.12.t1: "Use 1 ten and 14 ones").
 */
const PART_VAR: Readonly<Record<PlacePartPlace, string>> = {
  hundreds: 'HundredsPart',
  tens: 'TensPart',
  ones: 'OnesPart',
};

export type PartPrefix = '' | 'from' | 'pieces';

export const partVar = (place: PlacePartPlace, prefix: PartPrefix = ''): string =>
  prefix === '' ? `${place}Part` : `${prefix}${PART_VAR[place]}`;

/**
 * The part vars for a number's places (pickVars keeps only those its lines use). A count above
 * what the clips cover is left out: no shipped line can name it, and V16 would refuse one that did.
 * With no narration bound (a bare generator test) there is no line to say them and pickVars keeps
 * every var, so none are added: such an item stays exactly what it was.
 */
export function partVars(
  counts: Readonly<Record<PlacePartPlace, number>>,
  prefix: PartPrefix = '',
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!hasBoundNarration()) return out;
  for (const place of Object.keys(PART_VAR) as PlacePartPlace[]) {
    const c = counts[place];
    if (Number.isInteger(c) && c >= 0 && c <= PART_COUNT_MAX[place]) {
      out[partVar(place, prefix)] = partWordId(place, c);
    }
  }
  return out;
}

/**
 * The `place-parts` picture of a symbols item whose prompt names its places with part slots, in
 * the order the prompt says them; null when the prompt names none (or no narration is bound, as
 * in a bare generator test).
 */
export function placePartsStimulus(
  t: ItemTemplate,
  counts: Readonly<Record<PlacePartPlace, number>>,
  prefix: PartPrefix = '',
): StimulusSpec | null {
  if (!hasBoundNarration()) return null;
  const byVar = new Map(
    (Object.keys(PART_VAR) as PlacePartPlace[]).map((place) => [partVar(place, prefix), place]),
  );
  const parts: PlacePart[] = [];
  for (const slot of lineSlots(t.narration.prompt, boundNarration())) {
    const place = byVar.get(slot);
    if (place) parts.push({ place, count: counts[place] });
  }
  return parts.length > 0 ? { kind: 'place-parts', parts } : null;
}

/**
 * The picture of a teen said as "Ten and {o} more" (CPS.04.t5, Refs #36): a number bond whose
 * parts are 10 and the ones, the whole left empty. Numerals for the two numbers the child hears,
 * never the answer: a ten-frame would let the child count it out (that is CPS.04.t4), and
 * place-parts would write "1" beside "4", which reads as 14. Null for any other prompt.
 */
export function tenAndMoreStimulus(t: ItemTemplate, n: number): StimulusSpec | null {
  if (!hasBoundNarration() || n <= 10 || n >= 20) return null;
  const slots = lineSlots(t.narration.prompt, boundNarration());
  return slots.length === 1 && slots[0] === 'o'
    ? { kind: 'number-bond', whole: '?', parts: [10, n - 10] }
    : null;
}
