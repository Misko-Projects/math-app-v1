import { render } from '@number-island/engine';
import type { GeneratedItem, StimulusSpec } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { shippedItems } from '../shippedItems';
import {
  lineLabelValues,
  numberLineViewScale,
  numeralText,
  PICTURE_NUMERAL_PX,
  stepsBetween,
} from './NumberLineView';
import { describeNumberBond, describeNumberLine } from './pictureNames';

// #238: number-bond and number-line pictures are named by every number they write, with a "?"
// said as missing, never by the number they hide.

type Line = Extract<StimulusSpec, { kind: 'number-line' }>;
type Bond = Extract<StimulusSpec, { kind: 'number-bond' }>;

/** The key and its vars, so a test reads which line was chosen and with what. */
const keys = (k: string, v?: Record<string, string | number>) =>
  v ? `${k}${JSON.stringify(v)}` : k;
const line = (over: Partial<Line>): Line => ({
  kind: 'number-line',
  min: 0,
  max: 10,
  ticksEvery: 1,
  labelsEvery: null,
  ...over,
});

describe('describeNumberBond', () => {
  it('says each part and the whole, a "?" as missing', () => {
    const bond: Bond = { kind: 'number-bond', whole: '?', parts: [10, 7] };
    expect(describeNumberBond(bond, keys)).toBe(
      'ui.widget.bondpic.intro ui.widget.bondpic.parts{"parts":"10 ui.widget.and 7"} ui.widget.bondpic.whole-missing',
    );
    expect(describeNumberBond({ kind: 'number-bond', whole: 17, parts: [10, '?'] }, keys)).toBe(
      'ui.widget.bondpic.intro ui.widget.bondpic.parts{"parts":"10 ui.widget.and ui.widget.missing"} ui.widget.bondpic.whole{"whole":"17"}',
    );
    expect(
      describeNumberBond({ kind: 'number-bond', whole: '?', parts: [3, 4, 5] }, keys),
    ).toContain('"parts":"3, 4 ui.widget.and 5"');
  });
});

describe('describeNumberLine', () => {
  it('marks with numbers (ALG.10.t3, PUZ.07.t3): each said, no tick numerals', () => {
    const steps = line({
      min: 4,
      max: 10,
      ticksEvery: null,
      marks: [4, 7, 10].map((at) => ({ at, label: String(at) })),
    });
    expect(describeNumberLine(steps, keys)).toBe(
      'ui.widget.line.intro ui.widget.line.marks{"list":"4, 7 ui.widget.and 10"}',
    );
    const ends = line({
      min: 41,
      max: 45,
      marks: [
        { at: 45, label: '45' },
        { at: 41, label: '41' },
      ],
    });
    expect(describeNumberLine(ends, keys)).toBe(
      'ui.widget.line.intro ui.widget.line.marks{"list":"41 ui.widget.and 45"}',
    );
  });

  it('tick numerals: listed when few, a span when many, less a position a mark labels', () => {
    expect(describeNumberLine(line({ labelsEvery: 5 }), keys)).toBe(
      'ui.widget.line.intro ui.widget.line.numbers{"list":"0, 5 ui.widget.and 10"}',
    );
    expect(describeNumberLine(line({ max: 100, ticksEvery: 10, labelsEvery: 10 }), keys)).toBe(
      'ui.widget.line.intro ui.widget.line.span{"first":"0","last":"100","step":"10"}',
    );
    // A "?" over 7 hides the 7: the numerals are listed without it, and the mark is missing.
    const hidden = describeNumberLine(
      line({ labelsEvery: 1, marks: [{ at: 7, label: '?' }] }),
      keys,
    );
    expect(hidden).toBe(
      'ui.widget.line.intro ui.widget.line.numbers{"list":"0, 1, 2, 3, 4, 5, 6, 8, 9 ui.widget.and 10"} ui.widget.line.missing.one',
    );
    expect(numeralText(-3)).toBe('−3');
  });

  it('a bare arrow: on a printed numeral it says it, elsewhere it is missing', () => {
    expect(
      describeNumberLine(line({ labelsEvery: 5, marks: [{ at: 5, arrow: true }] }), keys),
    ).toContain('ui.widget.line.marks{"list":"5"}');
    const off = describeNumberLine(line({ labelsEvery: 5, marks: [{ at: 7, arrow: true }] }), keys);
    expect(off).toContain('ui.widget.line.missing.one');
    expect(off).not.toContain('7');
    expect(
      describeNumberLine(
        line({
          marks: [
            { at: 2, label: '2' },
            { at: 3, label: '?' },
            { at: 4, label: '?' },
          ],
        }),
        keys,
      ),
    ).toBe(
      'ui.widget.line.intro ui.widget.line.marks{"list":"2"} ui.widget.line.missing.many{"count":2}',
    );
  });

  it('MEA.10.t2 ruler 0–16 at 880 px (review R1): the 48 px labels thin out, and 11 is never said', () => {
    const spec = line({ min: 0, max: 16, labelsEvery: 1 });
    const numeralPx = PICTURE_NUMERAL_PX;
    const scale = numberLineViewScale({ min: 0, max: 16, width: 880, headroom: 0, numeralPx });
    const drawn = lineLabelValues({
      min: 0,
      max: 16,
      labelsEvery: 1,
      marks: [],
      format: numeralText,
      scale,
      numeralPx,
    });
    expect(drawn.length).toBeLessThan(17);
    expect(drawn).not.toContain(11);
    const said = describeNumberLine(spec, keys, drawn);
    expect(said).not.toContain('"11');
    expect(said).not.toContain('line.span');
    expect(said).toContain(`ui.widget.line.numbers{"list":"${drawn.slice(0, -1).join(', ')}`);
  });

  it('a narrow line that prints every 2nd numeral says only those; an arrow on a left-out one is missing', () => {
    const spec = line({
      min: 100,
      max: 500,
      ticksEvery: 100,
      labelsEvery: 100,
      marks: [{ at: 300, arrow: true }],
    });
    const said = describeNumberLine(spec, keys, [200, 400]);
    expect(said).toBe(
      'ui.widget.line.intro ui.widget.line.numbers{"list":"200 ui.widget.and 400"} ui.widget.line.missing.one',
    );
    expect(said).not.toContain('300');
  });

  it('jumps: the jumps line comes first, never where they land', () => {
    const hops = line({
      max: 12,
      ticksEvery: 1,
      marks: [{ at: 0, label: '0' }],
      jumps: [
        { from: 0, to: 3 },
        { from: 3, to: 6 },
      ],
    });
    expect(describeNumberLine(hops, keys)).toBe(
      'ui.widget.jumps{"start":0,"count":2,"size":3} ui.widget.line.marks{"list":"0"}',
    );
  });
});

/** Every number a line or bond writes: what its name must say. */
function written(s: Line | Bond): string[] {
  if (s.kind === 'number-bond')
    return [s.whole, ...s.parts].filter((x) => x !== '?').map((x) => numeralText(x as number));
  const marks = s.marks ?? [];
  const labelled = new Set(marks.filter((m) => m.label !== undefined).map((m) => m.at));
  return [
    ...stepsBetween(s.min, s.max, s.labelsEvery)
      .filter((v) => !labelled.has(v))
      .map(numeralText),
    ...marks.flatMap((m) => (m.label !== undefined && m.label !== '?' ? [m.label] : [])),
  ];
}

/** Every number-line and number-bond picture an item draws (stimulus, sides, options, items). */
function pictures(x: unknown, out: (Line | Bond)[] = []): (Line | Bond)[] {
  if (Array.isArray(x)) for (const v of x) pictures(v, out);
  else if (x && typeof x === 'object') {
    const o = x as { kind?: unknown };
    if (o.kind === 'number-line' && 'min' in o) out.push(x as Line);
    else if (o.kind === 'number-bond' && 'parts' in o) out.push(x as Bond);
    else for (const v of Object.values(x)) pictures(v, out);
  }
  return out;
}

const numberIn = (text: string, n: string) =>
  new RegExp(`(?<![\\d.,/−-])${n.replace(/[.]/g, '\\.')}(?!\\d|[.,/]\\d)`).test(text);

describe('every shipped number-line and number-bond picture, with the real narration', () => {
  let items: GeneratedItem[] = [];
  // The narration the engine binds for these items: the text a screen reader reads.
  const t = (k: string, v?: Record<string, string | number>) => render(k, v ?? {});
  beforeAll(() => {
    items = shippedItems(null, 12);
  }, 60_000);

  it('names every number written, says a "?" is missing, and never names the answer', () => {
    const seen = new Set<string>();
    for (const item of items) {
      for (const pic of pictures(item.widget)) {
        seen.add(`${pic.kind} ${item.templateId}`);
        const name =
          pic.kind === 'number-bond' ? describeNumberBond(pic, t) : describeNumberLine(pic, t);
        const at = `${item.templateId}: ${name}`;
        expect(name, at).not.toMatch(/ui\.widget|\{|\}/);
        const nums = written(pic);
        // A long run of tick numerals with no gap is said as its span ("0 to 100, every 10").
        const span = /It shows (\S+) to (\S+), every (\S+?)\./.exec(name);
        const spanned = span
          ? stepsBetween(Number(span[1]), Number(span[2]), Number(span[3])).map(numeralText)
          : [];
        for (const n of nums) {
          expect(spanned.includes(n) || numberIn(name, n), `${at} lacks ${n}`).toBe(true);
        }
        const hidden =
          pic.kind === 'number-bond'
            ? [pic.whole, ...pic.parts].includes('?')
            : (pic.marks ?? []).some((m) => m.label === '?');
        if (hidden) expect(name, at).toMatch(/missing/);
        // The answer is never named unless the picture itself writes it.
        const answer = item.answer.kind === 'number' ? numeralText(item.answer.value) : null;
        if (answer !== null && !nums.includes(answer)) {
          expect(numberIn(name, answer), `${at} names the answer ${answer}`).toBe(false);
        }
      }
    }
    const kinds = [...seen].map((s) => s.split(' ')[0]);
    expect(kinds).toContain('number-bond');
    expect(kinds).toContain('number-line');
    expect(seen).toContain('number-line ALG.10.t3');
    expect(seen).toContain('number-line PUZ.07.t3');
  });

  it('ALG.10.t3 and PUZ.07.t3: the numbers the prompt says, in order', () => {
    for (const item of items) {
      const s = (item.widget as { stimulus?: StimulusSpec }).stimulus;
      if (item.templateId === 'ALG.10.t3' && s?.kind === 'number-line') {
        const v = item.prompt.vars;
        expect(describeNumberLine(s, t)).toBe(
          `A number line. The marks show ${v.a}, ${v.b} and ${v.c}.`,
        );
      }
      if (item.templateId === 'PUZ.07.t3' && s?.kind === 'number-line') {
        const v = item.prompt.vars;
        expect(describeNumberLine(s, t)).toBe(`A number line. The marks show ${v.lo} and ${v.hi}.`);
      }
    }
  });

  it('a number bond with its whole asked', () => {
    expect(describeNumberBond({ kind: 'number-bond', whole: '?', parts: [10, 7] }, t)).toBe(
      'A number bond. The parts are 10 and 7. The whole is missing.',
    );
  });
});
