/// <reference types="node" />
// #240 (K27): a format without a picture slot shows the numbers its prompt says on the spoken-number
// card. Every template of every such format, over many seeds: each number the prompt says is drawn by
// the widget (the per-format rule below, read from the config), or is on the card, or the template
// is on the written list of numbers that stay spoken (group (c) of the audit). The card says only
// what the prompt says and never the answer.

import {
  type GeneratedItem,
  generatedItemSchema,
  type ItemTemplate,
  SPOKEN_CARD_FORMATS,
  spokenCardFits,
  spokenCardSchema,
  type WidgetConfig,
} from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { generateItem } from '../src/items/generate';
import { spokenCard } from '../src/items/spoken';
import { loadFixture } from './fixture';
import { ISSUE_SKILLS, ISSUE_SKILLS_ELSEWHERE, NO_SLOT_AUDIT } from './spoken-shown-no-slot.audit';
import { cardNumbers, drawnNumbers, saidNumbers } from './spoken-shown-no-slot.rules';

const fixture = loadFixture();

/** #240's (b) templates whose format does not show the card yet: none since its second part. */
const NOT_YET_SHOWN: string[] = [];
const SEEDS = 120;

/**
 * Text mode shows the prompt's words and no card, so each number on a (b) card must be in those
 * words as a numeral. These say one as a word ("ten", "fill one part") and show it only on the card
 * in K mode.
 */
const TEXT_SAYS_A_WORD = ['CPS.04.t2', 'CPS.11.t3', 'FRA.03.t1', 'FRA.03.t2'];
/** The number words a card may show as numerals: "ten" (10 + 6), "fill one part" (1 [filled]). */
const NUMBER_WORDS: Readonly<Record<string, string>> = { one: '1', ten: '10' };
const wordNumbers = (text: string) =>
  Object.entries(NUMBER_WORDS)
    .filter(([w]) => new RegExp(`\\b${w}\\b`, 'i').test(text))
    .map(([, n]) => n);
const textWords = new Set<string>();

/** The formats with no picture slot that the card does not serve (they draw their numbers). */
const OTHER_NO_SLOT = [
  'bar-graph-build',
  'bar-graph-read',
  'coin-count',
  'compare-length',
  'equal-share',
  'fraction-line',
  'make-change',
  'pattern-extend',
  'tap-count',
] as const;
const NO_SLOT: readonly string[] = [...SPOKEN_CARD_FORMATS, ...OTHER_NO_SLOT];

/**
 * The numbers some templates say that neither the widget nor the card draws, with why (written
 * list; audit group (c), or a part of a (b) prompt that stays spoken).
 */
const STAYS_SPOKEN: Record<string, { reason: string; said: (item: GeneratedItem) => string[] }> = {
  'PUZ.07.t1': {
    reason: 'a clue about a digit ("its tens digit is 9"): a lone 9 reads as the number to find',
    said: (item) => saidNumbers(item.prompt.text),
  },
  'TIM.10.t1': {
    reason: 'says the time in words ("quarter past 12"); a digital 12:15 is not what it says',
    said: (item) => saidNumbers(item.prompt.text),
  },
  'TIM.10.t2': {
    reason: 'says the time in words ("quarter to 3"); a digital 2:45 is not what it says',
    said: (item) => saidNumbers(item.prompt.text),
  },
  'PV.12.t1': {
    reason: '"4 tens and 15 ones": drawn as pieces it is the finished state; the card shows 55',
    said: (item) => [
      String(item.prompt.vars.piecesTensPart).replace('tens-', ''),
      String(item.prompt.vars.piecesOnesPart).replace('ones-', ''),
    ],
  },
  'ALG.02.t1': {
    reason:
      'the said number is how many taps, not a number on the chart; "3" beside a square reads as "3 and a blank"',
    said: (item) => saidNumbers(item.prompt.text),
  },
  'ALG.03.t1': {
    reason:
      'the said number is how many taps, not a number on the chart; "2" beside a square reads as "2 and a blank"',
    said: (item) => saidNumbers(item.prompt.text),
  },
  'MUL.11.t1': {
    reason: '"{t} tens" is the card\'s {b} ("2 tens" is 20)',
    said: (item) => [String(item.prompt.vars.t)],
  },
};

const FORBIDDEN_TARGET = (w: WidgetConfig): string[] => {
  const t = (w as { target?: unknown }).target;
  if (typeof t === 'number') return [String(t)];
  if (t && typeof t === 'object' && 'h' in t) {
    const { h, m } = t as { h: number; m: number };
    return [`${h}:${String(m).padStart(2, '0')}`];
  }
  return [];
};
const answerNumbers = (item: GeneratedItem): string[] => {
  const a = item.answer;
  if (a.kind === 'number' || a.kind === 'placement') return [String(a.value)];
  if (a.kind === 'numbers') return a.values.map(String);
  return [];
};

const templates = fixture.templates.filter((t) => NO_SLOT.includes(t.format));
const items = (t: ItemTemplate): GeneratedItem[] =>
  Array.from({ length: SEEDS }, (_, i) => generateItem(t, i + 1));

describe('#240: every number a no-slot prompt says is on screen, on the card, or listed', () => {
  for (const t of templates) {
    it(`${t.id} (${t.format})`, () => {
      const row = NO_SLOT_AUDIT[t.id];
      let saysDigits = false;
      let unshown = 0;
      for (const item of items(t)) {
        const said = saidNumbers(item.prompt.text);
        if (said.length) saysDigits = true;
        const w = item.widget;
        const card = w.said;
        const shown = new Set([
          ...drawnNumbers(w),
          ...cardNumbers(card),
          ...(STAYS_SPOKEN[t.id]?.said(item) ?? []),
        ]);
        const missing = said.filter((s) => !shown.has(s));
        // A (b) row of a format not converted yet is listed "not yet shown" by its id.
        if (row?.notYet) {
          if (missing.length) unshown += 1;
          continue;
        }
        expect(missing, `${t.id} seed ${item.seed}: "${item.prompt.text}"`).toEqual([]);
        if (!card) continue;
        // The card: a valid card, only on a card format, saying only what the prompt says…
        expect(() => generatedItemSchema.parse(item)).not.toThrow();
        expect(SPOKEN_CARD_FORMATS as readonly string[]).toContain(t.format);
        // A number said as a word is a numeral on the card ("Slide ten on top and 6 below": "10 + 6").
        const saidOrWord = [...said, ...wordNumbers(item.prompt.text)];
        // Text mode: the words carry the numerals the card would show.
        if (cardNumbers(card).some((n) => !said.includes(n))) textWords.add(t.id);
        for (const n of cardNumbers(card)) {
          expect(saidOrWord, `${t.id} seed ${item.seed}: the card's ${n} is not said`).toContain(n);
        }
        // …and never the answer or the finished state unless the prompt says that number.
        for (const n of [...answerNumbers(item), ...FORBIDDEN_TARGET(w)]) {
          if (!said.includes(n)) expect(cardNumbers(card)).not.toContain(n);
        }
      }
      // The audit agrees: (b) has a card on every seed, (a) and (c) never.
      if (saysDigits) expect(row, `${t.id} is missing from the audit`).toBeDefined();
      if (!row) return;
      expect(row.format).toBe(t.format);
      const carded = items(t).filter((i) => i.widget.said).length;
      if (row.notYet) {
        expect(carded, `${t.id}: not yet shown`).toBe(0);
        // Once its numbers are on screen, it leaves the list: the list only shrinks.
        expect(unshown, `${t.id}: now shows what it says; take it off the list`).toBeGreaterThan(0);
        expect(row.proposal, `${t.id}: a proposal for its card`).toBeTruthy();
      } else if (row.group === 'b') expect(carded, `${t.id}: a card on every seed`).toBe(SEEDS);
      else expect(carded, `${t.id}: group ${row.group} has no card`).toBe(0);
      if (row.group === 'c') expect(STAYS_SPOKEN[t.id]).toBeDefined();
    });
  }

  it('the audit lists only real templates, and every skill the issue names', () => {
    const ids = new Set(fixture.templates.map((t) => t.id));
    for (const id of Object.keys(NO_SLOT_AUDIT)) expect(ids.has(id), id).toBe(true);
    for (const [id, row] of Object.entries(ISSUE_SKILLS_ELSEWHERE)) {
      expect(fixture.templates.find((t) => t.id === id)?.format, id).toBe(row.format);
    }
    const rows = [...Object.keys(NO_SLOT_AUDIT), ...Object.keys(ISSUE_SKILLS_ELSEWHERE)];
    for (const skill of ISSUE_SKILLS) {
      const own = fixture.templates.filter((t) => t.skillId === skill).map((t) => t.id);
      expect(own.length, skill).toBeGreaterThan(0);
      for (const id of own) expect(rows, `${skill}: ${id}`).toContain(id);
    }
  });

  it('in text mode the words of the prompt show every number the card would (no number words)', () => {
    expect([...textWords].sort()).toEqual(TEXT_SAYS_A_WORD);
  });

  it('the templates not yet shown, by id (the next pull request only shortens this list)', () => {
    const notYet = Object.entries(NO_SLOT_AUDIT)
      .filter(([, r]) => r.notYet)
      .map(([id]) => id);
    expect(notYet).toEqual(NOT_YET_SHOWN);
  });

  it('a prompt that says how many parts to fill shows that many filled on its card', () => {
    let checked = 0;
    for (const t of templates) {
      for (const item of items(t)) {
        const m = /\bfill (\w+) parts?\b/i.exec(item.prompt.text);
        if (!m || !item.widget.said) continue;
        const word = (m[1] as string).toLowerCase();
        const n = Number(NUMBER_WORDS[word] ?? word);
        const filled = item.widget.said.tokens.find((k) => k.t === 'count' && k.pic === 'filled');
        expect(filled, `${t.id} seed ${item.seed}: "${item.prompt.text}"`).toMatchObject({ v: n });
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('a template with a picture slot never carries a card (K26 or K27, never both)', () => {
    for (const t of fixture.templates) {
      if ((SPOKEN_CARD_FORMATS as readonly string[]).includes(t.format)) continue;
      expect(t.said, t.id).toBeUndefined();
    }
  });
});

describe('K27: the card schema rejects what the card cannot draw', () => {
  const ok = (card: unknown) => {
    const r = spokenCardSchema.safeParse(card);
    return r.success && spokenCardFits(r.data);
  };
  it('takes the widest cards the content makes', () => {
    expect(ok(spokenCard('{n} {place}', { n: 587236, place: 100000 }))).toBe(true);
    expect(ok(spokenCard('{a} + {b} + {c}', { a: 40, b: 27, c: 12 }))).toBe(true);
    expect(ok(spokenCard('$' + '{cents}', { cents: 110 }))).toBe(true);
    expect(ok(spokenCard('-{m}@min', { m: 55 }))).toBe(true);
  });
  it('rejects an empty card, a sign alone, too many tokens, numbers or characters', () => {
    expect(ok({ tokens: [] })).toBe(false);
    expect(ok({ tokens: [{ t: 'sign', v: '=' }] })).toBe(false);
    const n = (v: number) => ({ t: 'num', v });
    expect(ok({ tokens: [n(1), n(2), n(3), n(4)] })).toBe(false);
    expect(
      ok({
        tokens: [
          n(1),
          { t: 'sign', v: '+' },
          n(2),
          { t: 'sign', v: '+' },
          n(3),
          { t: 'sign', v: '=' },
        ],
      }),
    ).toBe(false);
    expect(ok({ tokens: [n(999999), n(999999), n(1)] })).toBe(false);
  });
  it('rejects numbers that cannot be drawn', () => {
    expect(ok({ tokens: [{ t: 'num', v: 1_000_000 }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'num', v: 0.123, places: 2 }] })).toBe(false);
    // A decimal must read back as itself at its places (9.999999999 would draw 10.00).
    expect(ok({ tokens: [{ t: 'num', v: 9.999999999, places: 2 }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'num', v: 0.29, places: 2 }] })).toBe(true);
    expect(ok({ tokens: [{ t: 'num', v: 4.07, places: 2 }] })).toBe(true);
    expect(ok({ tokens: [{ t: 'num', v: 2.5 }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'num', v: Number.NaN }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'num', v: 82, mark: 2 }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'move', v: 0 }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'move', v: 1000 }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'money', cents: 0, style: 'cents' }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'time', h: 13, m: 0 }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'time', h: 6, m: 60 }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'count', v: 21, pic: 'square' }] })).toBe(false);
    // #240: the new pictures count to 99 (a garden of 24 squares); the puzzle pieces stay at 20.
    expect(ok({ tokens: [{ t: 'count', v: 24, pic: 'tile' }] })).toBe(true);
    expect(ok({ tokens: [{ t: 'count', v: 100, pic: 'tile' }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'count', v: 0, pic: 'side' }] })).toBe(false);
    expect(ok({ tokens: [{ t: 'count', v: 3, pic: 'triangle' }] })).toBe(false);
  });
  it('a count takes its picture by name, or from a var holding a prompt word', () => {
    const pics = (pattern: string, vars: Record<string, string | number>) =>
      spokenCard(pattern, vars).tokens.map((k) => (k.t === 'count' ? k.pic : k.t));
    expect(pics('{rows}@row {cols}@column', { rows: 3, cols: 4 })).toEqual(['row', 'column']);
    expect(pics('4@{attr}', { attr: 'square-corners' })).toEqual(['corner']);
    expect(pics('4@{attr}', { attr: 'equal-sides' })).toEqual(['same-side']);
    expect(pics('{k}@group {o} = {known}', { k: 2, o: 9, known: 18 })).toEqual([
      'group',
      'num',
      'sign',
      'num',
    ]);
    expect(() => spokenCard('4@{attr}', { attr: 'parallel' })).toThrow();
    expect(() => spokenCard('4@triangle', {})).toThrow();
  });
  it('a pattern that names a var the prompt lacks, or a digit not in the number, throws', () => {
    expect(() => spokenCard('+{b}', { a: 1 })).toThrow();
    expect(() => spokenCard('{n}^{d}', { n: 805, d: 2 })).toThrow();
    expect(() => spokenCard('{n}^{d}', { n: 822, d: 2 })).toThrow();
    expect(() => spokenCard('±{by}:{dir}', { by: 10, dir: 'up' })).toThrow();
  });
  it('an item stored before the card opens without one', () => {
    const t = fixture.templates.find((x) => x.id === 'ADD.03.t1') as ItemTemplate;
    const item = generateItem(t, 1);
    const { said: _said, ...old } = item.widget;
    expect(() => generatedItemSchema.parse({ ...item, widget: old })).not.toThrow();
  });
});
