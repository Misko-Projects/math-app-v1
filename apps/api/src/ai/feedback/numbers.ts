// Numbers in a line of text, written as digits or as English number words, for the answer-leak
// guard (07 §2). Case-insensitive. "30" is the number 30, never a "3" inside it.

const UNITS: Record<string, number> = {
  zero: 0,
  none: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fourty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
const SCALES: Record<string, number> = { hundred: 100, thousand: 1000 };
/**
 * Words that stand for a number on their own: fraction words ("one half" gives away 1/2) and a
 * dozen. "the third box" then counts as a 3 too, which only errs towards rejecting.
 */
const STANDALONE: Record<string, number> = {
  half: 2,
  halves: 2,
  third: 3,
  thirds: 3,
  fourth: 4,
  fourths: 4,
  quarter: 4,
  quarters: 4,
  fifth: 5,
  fifths: 5,
  sixth: 6,
  sixths: 6,
  eighth: 8,
  eighths: 8,
  tenth: 10,
  tenths: 10,
  hundredth: 100,
  hundredths: 100,
  dozen: 12,
};

/** Cardinal number words that combine into larger numbers. */
function isNumberWord(word: string): boolean {
  return word in UNITS || word in TENS || word in SCALES;
}

/** Parses runs of number words ("twenty-three", "one hundred and five") into values. */
function numberWordValues(words: string[]): number[] {
  const out: number[] = [];
  let total = 0;
  let current = 0;
  let inRun = false;
  let lastKind: 'unit' | 'ten' | 'scale' | null = null;
  const flush = () => {
    if (inRun) out.push(total + current);
    total = 0;
    current = 0;
    inRun = false;
    lastKind = null;
  };
  for (let i = 0; i < words.length; i++) {
    const word = words[i] as string;
    if (word === 'and' && inRun && i + 1 < words.length && isNumberWord(words[i + 1] as string)) {
      continue;
    }
    if (word in STANDALONE) {
      flush();
      out.push(STANDALONE[word] as number);
    } else if (word in UNITS) {
      const v = UNITS[word] as number;
      // "seven thirty", "two three": a unit after a unit or a teen starts a new number.
      if (inRun && (lastKind === 'unit' || (lastKind === 'ten' && current % 10 !== 0))) flush();
      current += v;
      inRun = true;
      lastKind = 'unit';
    } else if (word in TENS) {
      if (inRun && lastKind !== 'scale') flush();
      current += TENS[word] as number;
      inRun = true;
      lastKind = 'ten';
    } else if (word in SCALES) {
      const scale = SCALES[word] as number;
      if (!inRun) current = 1; // "hundred" alone, as in "a hundred"
      if (scale === 100) current *= 100;
      else {
        total += current * scale;
        current = 0;
      }
      inRun = true;
      lastKind = 'scale';
    } else {
      flush();
    }
  }
  flush();
  return out;
}

/** Lowercase words, splitting on anything that is not a letter (hyphens included). */
function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}

/**
 * Decimals said aloud: "zero point three" → 0.3, "point four seven" → 0.47, "zero point
 * forty-seven" → 0.47, "two point five" → 2.5 (#17 slice 7c). The whole part is the number run
 * just before "point" (none: 0); the decimal part is either single digits said one by one or one
 * number run read as its digits.
 */
function spokenDecimals(list: string[]): number[] {
  const out: number[] = [];
  const digitWord = (w: string | undefined) =>
    w !== undefined && w in UNITS && (UNITS[w] as number) < 10;
  list.forEach((word, i) => {
    if (word !== 'point') return;
    let start = i;
    while (start > 0 && isNumberWord(list[start - 1] as string)) start -= 1;
    const whole = start < i ? (numberWordValues(list.slice(start, i)).at(-1) ?? 0) : 0;
    let end = i + 1;
    while (end < list.length && isNumberWord(list[end] as string)) end += 1;
    const after = list.slice(i + 1, end);
    if (after.length === 0) return;
    // Digits said one by one: every leading run is a reading too ("point four seven four" also
    // says 0.47), erring towards rejecting.
    const candidates = after.every((w) => digitWord(w))
      ? after.map((_, k) =>
          after
            .slice(0, k + 1)
            .map((w) => UNITS[w])
            .join(''),
        )
      : [String(numberWordValues(after)[0] ?? '')];
    for (const digits of candidates) {
      if (digits === '') continue;
      const value = Number(`${whole}.${digits}`);
      if (Number.isFinite(value)) out.push(value);
    }
  });
  return out;
}

/** Every number in `text`, from digits (1,000 and 2.5 included) and from number words. */
export function numbersInText(text: string): number[] {
  const out: number[] = [];
  // A decimal may start at its point (".3" is 0.3); a "." after a word or a space is not a number.
  for (const match of text.matchAll(/(?<![\d.])\.\d+|\d[\d,]*(?:\.\d+)?/g)) {
    const raw = match[0].replace(/,(?=\d{3}(?:\D|$))/g, '').replace(/,+$/, '');
    const parts = raw.split(',');
    for (const part of parts) {
      const value = Number(part);
      if (part !== '' && Number.isFinite(value)) out.push(value);
    }
  }
  const list = words(text);
  // Spoken decimals over the whole text ("zero point: four seven" too), and again sentence by
  // sentence ("point four seven. Four is…" is 0.47). More readings only err towards rejecting.
  out.push(...numberWordValues(list), ...spokenDecimals(list));
  for (const sentence of text.split(/[.!?;:]+(?=\s|$)/)) {
    out.push(...spokenDecimals(words(sentence)));
  }
  return out;
}

/**
 * The ways an answer's numbers can be said, each a list that must all appear: "7" → [[7]],
 * "7:30" → [[7, 30], [7, 2], [8, 2], [8, 30]] ("half past seven", "half an hour before eight",
 * "thirty minutes before eight"), "3/4" → [[3, 4]], "1/2" → [[1, 2], [2]]
 * ("half"), "3:00" → [[3, 0], [3]] ("three o'clock"), "$1.25" → [[1.25], [1, 25], [125]] ("one
 * dollar and twenty-five cents", "125 cents"). Empty for a non-numeric answer such as a choice id.
 */
export function answerNumberSets(answer: string): number[][] {
  const base = numbersInText(answer);
  if (base.length === 0) return [];
  const sets = [base];
  // A clock time as "7:45" or as the time-pick choice id "time-7-45" (TIM.11).
  const clock = /^\s*(?:time-)?(\d{1,2})[:-](\d{2})\s*$/.exec(answer);
  if (clock) {
    const hour = Number(clock[1]);
    const minutes = Number(clock[2]);
    const nextHour = (hour % 12) + 1;
    // Spoken times, after the hour and before the next one (half reads as 2, quarter as 4):
    // "seven o'clock"; "half past seven", "half an hour after seven", "half an hour before eight",
    // "thirty minutes before eight"; "(a) quarter (of an hour) past/after seven", "forty-five
    // minutes before eight"; "quarter (of an hour) to/before eight", "three quarters past seven",
    // "fifteen minutes to eight".
    if (minutes === 0) sets.push([hour]);
    if (minutes === 30) sets.push([hour, 2], [nextHour, 2]);
    if (minutes === 15) sets.push([hour, 4]);
    if (minutes === 45) sets.push([nextHour, 4], [hour, 3, 4]);
    if (minutes > 0) sets.push([nextHour, 60 - minutes]);
  }
  // A unit fraction is said by its denominator word alone: "a half", "one third" → 1/2, 1/3.
  const unit = /^\s*1\s*\/\s*(\d{1,2})\s*$/.exec(answer);
  if (unit) sets.push([Number(unit[1])]);
  const money = /^\s*\$?\s*(\d+)\.(\d{2})\s*$/.exec(answer);
  if (money) {
    const dollars = Number(money[1]);
    const cents = Number(money[2]);
    sets.push(dollars > 0 ? [dollars, cents] : [cents], [dollars * 100 + cents]);
  }
  // A decimal under one is said as a fraction (DEC.01–DEC.03, #17 slice 7c): "0.3" as "three
  // tenths" or "thirty hundredths"; "0.47" as "forty-seven hundredths" or "four tenths and seven
  // hundredths"; "0.5" and "0.50" as either.
  const decimal = /^\s*0?\.(\d)(\d)?\s*$/.exec(answer);
  if (decimal) {
    const t = Number(decimal[1]);
    const h = Number(decimal[2] ?? 0);
    const hundredths = t * 10 + h;
    if (hundredths > 0) sets.push([hundredths, 100]);
    if (h === 0 && t > 0) sets.push([t, 10]);
    if (h > 0 && t > 0) sets.push([t, 10, h, 100]);
    // And as a common fraction: "a half" is 0.5, "a quarter" 0.25, "three quarters" 0.75.
    if (hundredths === 50) sets.push([2]);
    if (hundredths === 25) sets.push([4]);
    if (hundredths === 75) sets.push([3, 4]);
  }
  return sets;
}

function allPresent(needed: number[], present: number[]): boolean {
  const pool = [...present];
  for (const n of needed) {
    const at = pool.indexOf(n);
    if (at === -1) return false;
    pool.splice(at, 1);
  }
  return true;
}

function normalise(text: string): string {
  return text.toLowerCase().replace(/[-_]+/g, ' ').replace(/[’']/g, '').replace(/\s+/g, ' ').trim();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * True when `text` gives the answer away: every number the answer is made of appears in the text
 * (as digits or words, any case), or the answer itself appears as a whole word or phrase
 * ("triangle" in "triangles" too). Errs towards rejecting: a rejected line becomes the
 * deterministic line, a leaked answer cannot be taken back.
 */
export function leaksAnswer(text: string, answer: string): boolean {
  const target = normalise(answer);
  if (target === '') return false;
  const said = normalise(text);
  // A word may be followed by more letters (plurals); a number may not run on ("3" is not in "30").
  const after = /\d$/.test(target) ? '(?![0-9]|[.,][0-9])' : '';
  if (new RegExp(`(?<![a-z0-9])${escapeRegExp(target)}${after}`).test(said)) return true;

  const present = numbersInText(text);
  return answerNumberSets(answer).some((needed) => allPresent(needed, present));
}
