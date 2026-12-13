// An alert's examples read as plain sentences (06 §3): every shipped misconception example, and
// examples whose template, params or answer no longer hold, which fall back without ids or JSON.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type { ItemTemplate, ResponseValue } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { exampleText, type Rebuild } from './examples';

const compiled = compileContent(readContentFiles()).content;
if (!compiled) throw new Error('the fixture content does not compile');
const { templates } = fixtureContent().graph;
const rebuild: Rebuild = (t, p, seed) => engine.generateItemFromParams(t, p, { seed });

beforeAll(() => {
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

/** What a parent must never read: template braces, JSON, ids, dashes, broken numbers. */
const UNREADABLE = /[{}[\]"]|MC\.|undefined|NaN|null|[‒-―]|\b[A-Z]{2,4}\.\d/;

describe('every shipped misconception example', () => {
  const cases = compiled.misconceptions.flatMap((spec) =>
    spec.examples
      .filter((ex) => ex.match)
      .map((ex, i) => {
        const generator = ex.generator ?? spec.appliesTo.generators[0];
        const template = (Object.values(templates) as ItemTemplate[]).find(
          (t) => t.generator === generator,
        );
        return { name: `${spec.id} #${i + 1}`, ex, template };
      })
      .filter((c) => c.template !== undefined),
  );

  it('has shipped examples to read', () => {
    expect(cases.length).toBeGreaterThan(10);
  });

  it.each(cases)('$name reads as a sentence', ({ ex, template }) => {
    const text = exampleText(
      {
        templateId: (template as ItemTemplate).id,
        seed: 1,
        params: ex.params,
        response: ex.response,
      },
      templates,
      rebuild,
    );
    expect(text).toMatch(/^[A-Z0-9].*[.]$/);
    expect(text).not.toMatch(UNREADABLE);
    // A true minus sign and thousands commas, as the stretch rows draw them (#17 slices 7a, 7b).
    expect(text).not.toMatch(/-\d/);
    expect(text).not.toMatch(/\d{4}/);
  });
});

describe('decimal answers read as the child entered them (#17 slice 7c)', () => {
  const said = (templateId: string, params: Record<string, number>, response: ResponseValue) =>
    exampleText(
      { templateId: templateId as ItemTemplate['id'], seed: 1, params, response },
      templates,
      rebuild,
    );

  it('a hundredths line stores hundredths, and reads them as decimals', () => {
    const text = said('DEC.03.t1', { hundredths: 47 }, { kind: 'number', value: 46 });
    expect(text).toMatch(/Answered 0\.46; the answer is 0\.47\.$/);
  });

  it('the decimal mat reads its target as a decimal', () => {
    const text = said(
      'DEC.02.t1',
      { hundredths: 47 },
      { kind: 'state', value: { thousands: 0, hundreds: 0, tens: 4, ones: 6 } },
    );
    expect(text).toMatch(/the answer is 0\.47\.$/);
  });

  it('a grid count stays a count', () => {
    const text = said('DEC.02.t2', { hundredths: 47 }, { kind: 'number', value: 46 });
    expect(text).toMatch(/Answered 46; the answer is 47\.$/);
  });
});

describe('numbers as the stretch rows write them (#17)', () => {
  const gone = (value: number) =>
    exampleText(
      {
        templateId: 'GONE.01.t9' as ItemTemplate['id'],
        seed: 1,
        params: {},
        response: { kind: 'number', value },
      },
      templates,
      rebuild,
    );

  it('a negative with U+2212, thousands with commas, decimals as they are', () => {
    expect(gone(-14)).toBe('A question on this skill. Answered −14.');
    expect(gone(9999)).toBe('A question on this skill. Answered 9,999.');
    expect(gone(-1200)).toBe('A question on this skill. Answered −1,200.');
    expect(gone(0.47)).toBe('A question on this skill. Answered 0.47.');
    expect(gone(999)).toBe('A question on this skill. Answered 999.');
  });
});

describe('examples that no longer hold', () => {
  const template = (Object.values(templates) as ItemTemplate[]).find(
    (t) => t.generator === 'count.set',
  ) as ItemTemplate;
  const base = { templateId: template.id, seed: 1, params: { n: 6 } };

  it('a template that is gone: the plain question and the answer given', () => {
    expect(
      exampleText(
        {
          ...base,
          templateId: 'GONE.01.t9' as ItemTemplate['id'],
          response: { kind: 'number', value: 7 },
        },
        templates,
        rebuild,
      ),
    ).toBe('A question on this skill. Answered 7.');
  });

  it('a rebuild that throws: the sentence from the params, no right answer', () => {
    const broken: Rebuild = () => {
      throw new Error('broken');
    };
    expect(
      exampleText({ ...base, response: { kind: 'number', value: 7 } }, templates, broken),
    ).toBe('Counting 6 things. Answered 7.');
  });

  // An addition fact: its item's answer is a number, so a held example names the right one.
  const fact = (Object.values(templates) as ItemTemplate[]).find(
    (t) => t.generator === 'addsub.facts',
  ) as ItemTemplate;
  const sum = { templateId: fact.id, seed: 1, params: { a: 5, b: 3, op: '+', unknown: 'result' } };

  it('params the rebuilt item does not have: no right answer is claimed', () => {
    const other: Rebuild = (t, _p, seed) =>
      rebuild(t, { a: 2, b: 2, op: '+', unknown: 'result' }, seed);
    expect(exampleText({ ...sum, response: { kind: 'number', value: 7 } }, templates, other)).toBe(
      'A question on this skill. Answered 7.',
    );
  });

  it('a rebuilt answer equal to the wrong answer: no right answer is claimed', () => {
    expect(
      exampleText({ ...sum, response: { kind: 'number', value: 8 } }, templates, rebuild),
    ).toBe('A question on this skill. Answered 8.');
  });

  it('a held example: the question, the answer given and the right answer', () => {
    const text = exampleText(
      { ...sum, response: { kind: 'number', value: 7 } },
      templates,
      rebuild,
    );
    expect(text).toMatch(/\? Answered 7; the answer is 8\.$/);
    expect(text).not.toMatch(UNREADABLE);
  });

  it('a broken response kind still reads', () => {
    const text = exampleText(
      { ...sum, response: { kind: 'mystery' } as never },
      templates,
      rebuild,
    );
    expect(text).toMatch(/\? Gave a different answer; the answer is 8\.$/);
  });
});

describe('the question the child was asked (review round 1)', () => {
  const t = (id: string) => templates[id] as ItemTemplate;

  it('a two-group comparison keeps "fewer" (CMP.05.t1, MC.perceptual-size)', () => {
    expect(
      exampleText(
        {
          templateId: t('CMP.05.t1').id,
          seed: 1,
          params: { a: 7, b: 4, ask: 'fewer' },
          response: { kind: 'choice', id: 'left' },
        },
        templates,
        null,
      ),
    ).toBe('Which group has fewer, 7 or 4? Chose 7.');
  });

  it('ordering three groups is not read as a two-group comparison (CMP.05.t4)', () => {
    const text = exampleText(
      {
        templateId: t('CMP.05.t4').id,
        seed: 1,
        params: { a: 7, b: 4, c: 9, ask: 'fewer' },
        response: { kind: 'choice', id: 'left' },
      },
      templates,
      null,
    );
    expect(text).not.toMatch(/Which group has/);
    expect(text).toMatch(/^A question on this skill\./);
  });

  it('a number comparison keeps "fewer" as "less" (CMP.07.t1)', () => {
    expect(
      exampleText(
        {
          templateId: t('CMP.07.t1').id,
          seed: 1,
          params: { a: 31, b: 13, ask: 'fewer' },
          response: { kind: 'choice', id: 'left' },
        },
        templates,
        null,
      ),
    ).toBe('Which is less, 31 or 13? Chose 31.');
  });
});

describe('a process rule on a right answer (review round 1)', () => {
  const template = (Object.values(templates) as ItemTemplate[]).find(
    (t) => t.generator === 'count.set',
  ) as ItemTemplate;

  it('says the answer was right, and claims no other answer', () => {
    expect(
      exampleText(
        {
          templateId: template.id,
          seed: 1,
          params: { n: 4 },
          response: { kind: 'number', value: 4 },
          correct: true,
        },
        templates,
        rebuild,
      ),
    ).toBe('Counting 4 things. Answered 4, which is right.');
  });
});
