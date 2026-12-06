import * as engine from '@number-island/engine';
import type { ItemTemplate } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { identifyingShape } from '../src/ai/feedback/personal';

// The identifying-shape screen (UUID, email, URL, phone) must never refuse text the shipped
// content can put in a feedback request. This runs it over every template's prompt at many seeds
// and at its easiest and hardest difficulty (the largest numbers, money, times and long sums),
// over every skill's id and name, every misconception's id and description, and every narration
// key (the ids a phrase bank is drawn from). It reads `packages/content/dist`, which CI builds
// before the tests (`pnpm content:build`).

declare global {
  interface ImportMeta {
    /** Vite's build-time file import (the test runs on Vite); kept literal so Vite transforms it. */
    glob(pattern: string, options: { eager: true; import: 'default' }): Record<string, unknown>;
  }
}

const dist = import.meta.glob('../../../packages/content/dist/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;
const file = (name: string) => dist[`../../../packages/content/dist/${name}.json`];

const SEEDS = 24;

describe('the identifying-shape screen and the shipped content', () => {
  const templates = file('templates') as ItemTemplate[] | undefined;

  it('finds the built content (pnpm content:build)', () => {
    expect(templates?.length ?? 0).toBeGreaterThan(100);
  });

  it('refuses no prompt any shipped template generates, at any difficulty', {
    timeout: 300_000,
  }, () => {
    if (!templates) return;
    engine.initContent({
      templates,
      narration: file('narration') as never,
      misconceptions: file('misconceptions') as never,
      templateStats: file('template-stats') as never,
    });
    const refused: string[] = [];
    let prompts = 0;
    for (const t of templates) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        for (const target of [undefined, { difficulty: 0 }, { difficulty: 1 }]) {
          let text: string;
          try {
            text = engine.generateItem(t, seed, target).prompt.text;
          } catch {
            continue; // a template the engine cannot draw at this seed; not a prompt
          }
          prompts += 1;
          const shape = identifyingShape(text);
          if (shape) refused.push(`${t.id} (${shape}): ${text}`);
        }
      }
    }
    expect(prompts).toBeGreaterThan(templates.length * SEEDS);
    expect(refused).toEqual([]);
  });

  it('refuses no shipped skill, misconception or narration key', () => {
    const skills = (file('skills') ?? []) as { id: string; name: string }[];
    const misconceptions = (file('misconceptions') ?? []) as { id: string; description?: string }[];
    const narration = (file('narration') ?? {}) as Record<string, unknown>;
    const texts = [
      ...skills.flatMap((s) => [s.id, s.name]),
      ...misconceptions.flatMap((m) => [m.id, m.description ?? '']),
      ...Object.keys(narration),
      // Every narration line's text: the prompts and phrases the content can speak.
      ...Object.values(narration).map((line) =>
        typeof line === 'object' && line && 'text' in line ? String(line.text) : '',
      ),
    ];
    if (templates) expect(texts.length).toBeGreaterThan(100);
    const refused = texts.filter((t) => identifyingShape(t) !== null);
    expect(refused).toEqual([]);
  });

  it('refuses the identifying shapes', () => {
    for (const [text, shape] of [
      ['Ask 0190f7a0-1111-7000-8000-00000000abcd for help', 'uuid'],
      ['Write to mom@example.org about 7 + 3', 'email'],
      ['See https://example.org/kids', 'url'],
      ['See www.example.org', 'url'],
      ['Visit rivers-family.com', 'url'],
      ['Visit northstar-family.io', 'url'],
      ['Visit northstar.co.', 'url'],
      ['Call 555-123-4567', 'phone'],
      ['Call (555) 123-4567', 'phone'],
      ['Call 555.123.4567', 'phone'],
      ['Call +44 20 7946 0958', 'phone'],
      ['Call 202 555 0142', 'phone'],
    ] as const) {
      expect(identifyingShape(text), text).toBe(shape);
    }
    for (const text of [
      '1,000,000 is one million.',
      '500, 750, 1000: count on by 250.',
      '$12.50 and $0.75 make how much?',
      '7:45 is a quarter to eight.',
      '4,567 + 3,215 = ?',
      '123 + 456 + 789 = ?',
      '3.5 + 2.25 = ?',
      '1/2 of 10 is 5.',
      'ui.widget.es.deal-round',
    ]) {
      expect(identifyingShape(text), text).toBeNull();
    }
  });
});
