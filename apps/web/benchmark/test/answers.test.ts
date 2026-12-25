import { checkResponse, createRng, generateItem } from '@number-island/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { rightResponse, wrongResponse } from '../answers';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';

describe('the answers a simulated child gives', () => {
  let content: BenchmarkContent;
  beforeAll(() => {
    content = loadBenchmarkContent();
    bindContent(content);
  });

  it('for every template, a right answer is accepted and a wrong one is found and refused', () => {
    const problems: string[] = [];
    const templates = Object.values(content.graph.templates);
    expect(templates.length).toBeGreaterThan(500);
    for (const template of templates)
      for (const seed of [1, 2, 3]) {
        const item = generateItem(template, seed);
        const wrong = wrongResponse(item, template, createRng(seed));
        if (!checkResponse(item, rightResponse(item, template)).correct)
          problems.push(`${template.id}#${seed}: the right answer is refused`);
        if (wrong === null) problems.push(`${template.id}#${seed}: no wrong answer`);
        else if (checkResponse(item, wrong).correct)
          problems.push(`${template.id}#${seed}: the wrong answer is accepted`);
      }
    expect(problems).toEqual([]);
  });
});
