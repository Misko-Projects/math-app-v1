// @vitest-environment node
// The body of `POST /api/ai/feedback` (07 §2), field by field: content and the attempt only.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import {
  aiFeedbackRequestSchema,
  type GeneratedItem,
  type MisconceptionId,
  type SkillId,
} from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import type { AiAsk } from '@/runner/TaskRunner';
import { phraseIdsFor } from './phraseBank';
import { type AiRequestContent, answerText, buildAiRequest, pairForm } from './request';

let content: AiRequestContent;
let narrationKeys: string[] = [];

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
  narrationKeys = Object.keys(compiled.narration);
  content = {
    graph: fixtureContent().graph,
    misconceptions: compiled.misconceptions,
    narrationKeys,
  };
});

function item(templateId: string, seed = 3): GeneratedItem {
  const t = fixtureContent().graph.templates[templateId];
  if (!t) throw new Error(`no template ${templateId}`);
  return engine.generateItem(t, seed);
}

const child = { ageBand: '5-6', grade: 'K' } as const;

describe('the AI feedback request', () => {
  it('holds the item, the answers and the attempt, and nothing about the child but age band and grade', () => {
    const it3 = item('CNT.02.t1');
    const right = engine.itemExampleCorrect(it3);
    if (right.kind !== 'number') throw new Error('expected a number answer');
    const ask: AiAsk = {
      item: it3,
      response: { kind: 'number', value: right.value + 1 },
      attemptNo: 1,
      misconceptionIds: ['MC.off-by-one-counting' as MisconceptionId],
      sameSkillWrongInRow: 2,
    };
    const body = buildAiRequest(child, ask, content);
    expect(body).not.toBeNull();
    expect(aiFeedbackRequestSchema.safeParse(body).success).toBe(true);
    expect(Object.keys(body ?? {}).sort()).toEqual(
      [
        'ageBand',
        'attemptNo',
        'childResponse',
        'correctAnswer',
        'grade',
        'item',
        'matchedMisconceptions',
        'misconceptionLibrary',
        'phraseBank',
        'recentPattern',
        'skill',
      ].sort(),
    );
    const skill = fixtureContent().graph.skills[it3.skillId];
    expect(body).toMatchObject({
      ageBand: '5-6',
      grade: 'K',
      skill: { id: it3.skillId, name: skill?.name },
      item: {
        format: it3.format,
        tier: it3.tier,
        promptText: it3.prompt.text,
        params: { ...it3.params },
      },
      correctAnswer: String(right.value),
      childResponse: String(right.value + 1),
      attemptNo: 1,
      matchedMisconceptions: ['MC.off-by-one-counting'],
      recentPattern: { sameSkillWrongInRow: 2 },
      phraseBank: phraseIdsFor(it3.skillId, it3.format, narrationKeys),
    });
    expect(Object.keys(body?.item ?? {}).sort()).toEqual(
      ['format', 'params', 'promptText', 'tier'].sort(),
    );
    // The library: the skill's misconceptions and the matched one, as id and description only.
    for (const m of body?.misconceptionLibrary ?? []) {
      expect(Object.keys(m).sort()).toEqual(['description', 'id']);
    }
    expect(body?.misconceptionLibrary.map((m) => m.id)).toContain('MC.off-by-one-counting');
  });

  it('a paced round sends no "take your time" lines', () => {
    const it3 = item('CNT.02.t1');
    const ask: AiAsk = {
      item: it3,
      response: { kind: 'number', value: 99 },
      attemptNo: 1,
      misconceptionIds: [],
      sameSkillWrongInRow: 1,
    };
    expect(buildAiRequest(child, ask, content)?.phraseBank).toContain('ph.kind.take-your-time');
    expect(buildAiRequest(child, ask, content, { paced: true })?.phraseBank).not.toContain(
      'ph.kind.take-your-time',
    );
  });

  it('no request for an answer that is not a number or a choice, or a skill the content lacks', () => {
    const it3 = item('CNT.02.t1');
    const base: AiAsk = {
      item: it3,
      response: { kind: 'skip' },
      attemptNo: 1,
      misconceptionIds: [],
      sameSkillWrongInRow: 1,
    };
    expect(buildAiRequest(child, base, content)).toBeNull();
    const unknown = { ...it3, skillId: 'CNT.99' as SkillId };
    expect(
      buildAiRequest(
        child,
        { ...base, item: unknown, response: { kind: 'number', value: 1 } },
        content,
      ),
    ).toBeNull();
  });

  it('reads numbers, number lists and choices; nothing else', () => {
    expect(answerText({ kind: 'number', value: 7 })).toBe('7');
    expect(answerText({ kind: 'numbers', values: [3, 4] })).toBe('3, 4');
    expect(answerText({ kind: 'numbers', values: [] })).toBeNull();
    expect(answerText({ kind: 'choice', id: 'triangle' })).toBe('triangle');
    expect(answerText({ kind: 'number', value: Number.NaN })).toBeNull();
    expect(answerText({ kind: 'skip' })).toBeNull();
  });

  it('writes a clock, fraction or money pair as the leak guard reads it, on every shipped item', () => {
    const shapes = { time: /^\d{1,2}:\d{2}$/, fraction: /^\d+\/\d+$/, money: /^\$\d+\.\d{2}$/ };
    const seen = new Set<string>();
    for (const t of Object.values(fixtureContent().graph.templates)) {
      for (let seed = 1; seed <= 6; seed += 1) {
        const it3 = engine.generateItem(t, seed);
        const form = pairForm(it3.widget);
        if (!form || it3.answer.kind !== 'numbers') continue;
        seen.add(`${t.id}:${form}`);
        const ask: AiAsk = {
          item: it3,
          response: { kind: 'numbers', values: [...it3.answer.values].reverse() },
          attemptNo: 1,
          misconceptionIds: [],
          sameSkillWrongInRow: 1,
        };
        const body = buildAiRequest(child, ask, content);
        expect(body?.correctAnswer, t.id).toMatch(shapes[form]);
        expect(body?.childResponse, t.id).toMatch(shapes[form]);
      }
    }
    // The shipped items the review named: a clock reading and a ruler fraction.
    expect(seen).toContain('TIM.04.t3:time');
    expect(seen).toContain('FRA.04.t2:fraction');
    expect([...seen].some((s) => s.endsWith(':money'))).toBe(true);
    expect(
      answerText({ kind: 'numbers', values: [7, 30] }, {
        format: 'clock-read',
        input: 'digital-pad',
      } as never),
    ).toBe('7:30');
    expect(
      answerText({ kind: 'numbers', values: [1, 2] }, {
        format: 'fraction-line',
        mode: 'read',
      } as never),
    ).toBe('1/2');
    expect(
      answerText({ kind: 'numbers', values: [1, 5] }, {
        format: 'coin-count',
        answerUnit: 'dollars-cents',
      } as never),
    ).toBe('$1.05');
  });
});

describe('decimal answers are sent as the child typed them (#17 slice 7c, review R2)', () => {
  const fromParams = (templateId: string, hundredths: number) => {
    const t = fixtureContent().graph.templates[templateId];
    if (!t) throw new Error(`no template ${templateId}`);
    return engine.generateItemFromParams(t, { hundredths }, { seed: 1 });
  };

  it('the hundredths line sends 0.47 for its stored 47, and the answer the child typed', () => {
    const line = fromParams('DEC.03.t1', 47);
    expect(line.answer).toMatchObject({ value: 47 });
    const body = buildAiRequest(
      child,
      {
        item: line,
        response: { kind: 'number', value: 46 },
        attemptNo: 1,
        misconceptionIds: [],
        sameSkillWrongInRow: 1,
      },
      content,
    );
    expect(body?.correctAnswer).toBe('0.47');
    expect(body?.childResponse).toBe('0.46');
    expect(answerText({ kind: 'number', value: 7 }, line.widget)).toBe('0.07');
    expect(answerText({ kind: 'number', value: 40 }, line.widget)).toBe('0.4');
  });

  it('the grid count and a whole-number item are sent unchanged', () => {
    expect(answerText({ kind: 'number', value: 47 }, fromParams('DEC.02.t2', 47).widget)).toBe(
      '47',
    );
    expect(answerText({ kind: 'number', value: 47 }, item('CNT.02.t1').widget)).toBe('47');
  });
});
