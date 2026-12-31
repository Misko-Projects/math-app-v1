// @vitest-environment node
// Lantern Grove's dressing over every shipped template of its four formats (#27 W2): the dressing
// changes only a sprite id, never a count, a position, a size or a grouping; two-tone and
// part-whole sets keep their sprites; the dressed config is still a valid widget config; and a
// template whose words name a rotation sprite is not dressed (the list is derived here).

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type {
  GeneratedItem,
  ItemTemplate,
  NarrationJson,
  Skill,
  WidgetConfig,
} from '@number-island/shared';
import { widgetConfigSchema } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { dress } from '../play/dress';
import { catchView, countsFireflies } from './catch';
import { GROVE_UNDRESSED, groveDressing, ROTATION_SPRITES } from './dressing';
import { lanternGrove } from './index';

const SEEDS = 12;
/** A word that names a rotation sprite, in a line a child hears or reads. */
const NAMES_ROTATION = /\b(shells?|fish(es)?|starfish|crabs?|leaf|leaves)\b/i;

let templates: ItemTemplate[];
let skills: Skill[];
let narration: NarrationJson;
let misconceptions: { id: string; feedback: string }[];

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  narration = compiled.narration;
  skills = compiled.skills;
  misconceptions = compiled.misconceptions;
  templates = compiled.templates.filter((t) =>
    (lanternGrove.formats as readonly string[]).includes(t.format),
  );
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

function items(t: ItemTemplate): GeneratedItem[] {
  const out: GeneratedItem[] = [];
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    out.push(engine.generateItem(t, seed));
    for (const difficulty of [-2, 2]) out.push(engine.generateItem(t, seed, { difficulty }));
  }
  return out;
}

/** Every string under `value`, with each narration key's text beside it. */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value);
    const entry = narration[value];
    if (entry) out.push(entry.text);
  } else if (Array.isArray(value)) for (const v of value) strings(v, out);
  else if (value && typeof value === 'object')
    for (const v of Object.values(value)) strings(v, out);
  return out;
}

/** The lines a child hears or reads with a template: its own, its items', its lesson's, its misconceptions'. */
function childLines(t: ItemTemplate): string[] {
  const lines = strings(t);
  for (const item of items(t)) strings([item.prompt, item.hints], lines);
  for (const s of skills) {
    if (strings(s.lesson).includes(t.id)) strings(s.lesson, lines);
  }
  // A misconception's child line is its feedback; its name and parent tip are for grown-ups.
  for (const m of misconceptions) if (lines.includes(m.id)) strings(m.feedback, lines);
  // Sprite ids are names of pictures, not words a child hears: the widget names a sprite from the
  // drawn one (`ui.sprite.*`), so a dressed firefly is called a firefly.
  return lines.filter((l) => !ROTATION_SPRITES.includes(l));
}

/** The config with every sprite id blanked: what must not change. */
function withoutSprites(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutSprites);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, k === 'sprite' ? '·' : withoutSprites(v)]),
    );
  }
  return value;
}

function sprites(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) for (const v of value) sprites(v, out);
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === 'sprite' && typeof v === 'string') out.push(v);
      else sprites(v, out);
    }
  }
  return out;
}

describe('Lantern Grove dressing (render-only)', () => {
  it('covers every shipped template of the four formats', () => {
    expect(templates.length).toBeGreaterThan(90);
  });

  it('leaves alone the templates whose words name a rotation sprite, and lists them', () => {
    const naming = templates
      .filter((t) => {
        return childLines(t).some((l) => NAMES_ROTATION.test(l));
      })
      .map((t) => t.id)
      .sort();
    expect([...GROVE_UNDRESSED].sort()).toEqual(naming);
    for (const id of naming) {
      const t = templates.find((x) => x.id === id) as ItemTemplate;
      for (const item of items(t)) {
        expect(dress(t.id, item.widget, groveDressing)).toBe(item.widget);
      }
    }
  });

  it('changes only sprite ids: counts, positions, sizes and groups are the same, and the config is valid', () => {
    let dressed = 0;
    for (const t of templates) {
      for (const item of items(t)) {
        const out = dress(t.id, item.widget, groveDressing) as WidgetConfig;
        expect(withoutSprites(out), t.id).toEqual(withoutSprites(item.widget));
        expect(widgetConfigSchema.safeParse(out).success, t.id).toBe(true);
        const before = sprites(item.widget);
        const after = sprites(out);
        after.forEach((s, i) => {
          if (s !== before[i]) {
            expect(ROTATION_SPRITES, t.id).toContain(before[i]);
            expect(s).toBe('firefly');
          }
        });
        if (out !== item.widget) dressed += 1;
      }
    }
    expect(dressed).toBeGreaterThan(0);
  });

  it('never dresses a two-tone or part-whole set, or a set with objects not to count', () => {
    for (const t of templates) {
      for (const item of items(t)) {
        const out = dress(t.id, item.widget, groveDressing);
        const walk = (a: unknown, b: unknown) => {
          if (!a || typeof a !== 'object' || !b || typeof b !== 'object') return;
          const o = a as Record<string, unknown>;
          if (
            'count' in o &&
            'layout' in o &&
            (o.groups !== undefined || o.distractors !== undefined)
          ) {
            expect((b as Record<string, unknown>).sprite, t.id).toBe(o.sprite);
          }
          for (const k of Object.keys(o)) walk(o[k], (b as Record<string, unknown>)[k]);
        };
        walk(item.widget, out);
      }
    }
  });

  it('dresses a hint picture and leaves a sprite outside the rotation alone', () => {
    const shells = {
      kind: 'objects',
      set: { count: 3, sprite: 'shell', layout: 'line', layoutSeed: 1 },
    } as const;
    expect(dress('X.01.t1', shells, groveDressing)).toEqual({
      kind: 'objects',
      set: { count: 3, sprite: 'firefly', layout: 'line', layoutSeed: 1 },
    });
    const stones = { ...shells, set: { ...shells.set, sprite: 'stone' } };
    expect(dress('X.01.t1', stones, groveDressing)).toBe(stones);
    expect(dress('X.01.t1', shells, undefined)).toBe(shells);
  });

  it('every question that counts fireflies lights the standing lantern with its own answer (#368)', () => {
    const lit = new Set<string>();
    const without = new Set<string>();
    for (const t of templates) {
      for (const item of items(t)) {
        const { widget } = item;
        if (!countsFireflies(t.id, widget)) {
          const w = dress(t.id, widget, groveDressing);
          if (w.format === 'make-set' && w.source.sprite === 'firefly' && w.target <= 20)
            without.add(w.container === 'hands' ? 'hands' : t.id);
          continue;
        }
        const response = engine.itemExampleCorrect(item, t);
        expect(engine.checkResponse(item, response).correct, t.id).toBe(true);
        const count =
          widget.format === 'make-set'
            ? widget.target
            : response.kind === 'number' && response.value;
        expect(
          catchView({
            phase: 'feedback',
            cue: { kind: 'right', say: undefined },
            given: { widget, response },
            question: { templateId: t.id, widget },
          }),
          `${t.id} seed ${item.seed}`,
        ).toEqual({ kind: 'lit', count });
        lit.add(t.id);
      }
    }
    expect(lit.size).toBeGreaterThan(12);
    // Only the set split in two parts, which has no one number to gather, and fingers on two
    // hands, which are not drawn as fireflies.
    expect([...without].sort()).toEqual(['CPS.01.t1', 'hands']);
  });

  it('names the same rotation as the generators (engine DEFAULT_SPRITES)', () => {
    const source = readFileSync(
      fileURLToPath(
        new URL('../../../../../packages/engine/src/generators/common.ts', import.meta.url),
      ),
      'utf8',
    );
    const list = /DEFAULT_SPRITES = \[([^\]]*)\]/.exec(source)?.[1] ?? '';
    expect([...ROTATION_SPRITES]).toEqual([...list.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]));
  });
});
