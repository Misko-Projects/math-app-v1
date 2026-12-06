// Several weeks of play for the parent Overview's specs (06 §3): sessions and attempts made the way
// the app makes them (real templates, items rebuilt by the engine from their seed and params), so
// the Overview's examples read as the child saw them. Pure: it returns events to seed with
// `seedEvents` (fixtures/localChild.ts); nothing here touches the page.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as engine from '@number-island/engine';
import {
  FORMAT_DEFAULT_REPRESENTATION,
  type GeneratedItem,
  type ItemTemplate,
  type MisconceptionSpec,
} from '@number-island/shared';
import type { LocalEvent } from './localChild';

const dist = <T>(name: string): T =>
  JSON.parse(
    readFileSync(
      fileURLToPath(new URL(`../../packages/content/dist/${name}.json`, import.meta.url)),
      'utf8',
    ),
  ) as T;

let loaded: { templates: ItemTemplate[]; misconceptions: MisconceptionSpec[] } | null = null;

function content() {
  if (loaded) return loaded;
  const templates = dist<ItemTemplate[]>('templates');
  const misconceptions = dist<MisconceptionSpec[]>('misconceptions');
  engine.initContent({
    templates,
    narration: dist('narration'),
    misconceptions,
    templateStats: dist('template-stats'),
  });
  loaded = { templates, misconceptions };
  return loaded;
}

const DAY = 86_400_000;
const MIN = 60_000;

/** A small deterministic random source, so every run seeds the same family. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** The skill's templates whose items take a typed number (so a response is one number). */
function numberTemplates(skillId: string): ItemTemplate[] {
  return content().templates.filter((t) => {
    if (t.skillId !== skillId) return false;
    try {
      return engine.generateItem(t, 1).answer.kind === 'number';
    } catch {
      return false;
    }
  });
}

function attemptPayload(
  item: GeneratedItem,
  template: ItemTemplate,
  sessionId: string,
  response: number,
  misconceptionIds: string[],
) {
  const right = item.answer.kind === 'number' ? item.answer.value : null;
  const correct = right === response;
  return {
    sessionId,
    skillId: item.skillId,
    templateId: item.templateId,
    seed: item.seed,
    params: item.params,
    format: item.format,
    tier: item.tier,
    representation: template.representation ?? FORMAT_DEFAULT_REPRESENTATION[item.format],
    response: { kind: 'number', value: response },
    correct,
    partialCredit: correct ? 1 : 0,
    latencyMs: 4000,
    hintsUsed: 0,
    attemptNo: 1,
    misconceptionIds,
    context: 'practice',
    workshopId: null,
  };
}

/** Different items with the same mistake, so an alert's examples are not one item three times. */
const VARIANTS: Readonly<
  Record<string, (i: number) => { params: Record<string, number | string>; response: number }>
> = {
  'MC.count-start-number': (i) => {
    const a = [5, 7, 6][i % 3] as number;
    const b = [3, 4, 2][i % 3] as number;
    return { params: { a, b, op: '+', unknown: 'result' }, response: a + b - 1 };
  },
  'MC.teen-reversal': (i) => {
    const n = 13 + 3 * i;
    return {
      params: { n, mode: 'how-many' },
      response: Number(String(n).split('').reverse().join('')),
    };
  },
};

export interface SeedChild {
  id: string;
  /** Skills the child practises (each needs a template answered with a number). */
  skills: readonly string[];
  /** Misconceptions to show up in the last days, each matched twice or more on its skill. */
  mistakes?: readonly string[];
  /** Skills a parent marked learned this week (a `skill.override`), for "Learned this week". */
  learnedThisWeek?: readonly string[];
}

/**
 * `weeks` weeks of play ending an hour before `now`: about four sessions a week, 8 to 16 minutes
 * each, mostly right first tries; this week's last sessions bring the `mistakes`.
 */
export function playedWeeks(
  child: SeedChild,
  now: number,
  opts: { weeks?: number; seed?: number } = {},
): LocalEvent[] {
  const weeks = opts.weeks ?? 4;
  const random = rng(opts.seed ?? 7);
  const events: LocalEvent[] = [];
  const pools = child.skills.map((s) => ({ skillId: s, templates: numberTemplates(s) }));
  const usable = pools.filter((p) => p.templates.length > 0);
  if (usable.length === 0)
    throw new Error(`no number-answer template for ${child.skills.join(', ')}`);

  // Play days, oldest first: four a week, the last one yesterday.
  const days: number[] = [];
  for (let d = weeks * 7; d >= 1; d -= 1)
    if (d % 7 !== 3 && d % 7 !== 5 && d % 7 !== 6) days.push(d);
  let n = 0;
  for (const d of days) {
    const sessionId = `seed-${child.id.slice(-4)}-${d}`;
    const start = now - d * DAY + Math.round(random() * 3) * 30 * MIN;
    events.push({
      type: 'session.started',
      childId: child.id,
      ts: start,
      payload: { sessionId, budgetMinutes: 15, trigger: 'child' },
    });
    const items = 8 + Math.floor(random() * 8);
    for (let i = 0; i < items; i += 1) {
      const pool = usable[(n + i) % usable.length] as (typeof usable)[number];
      const t = pool.templates[i % pool.templates.length] as ItemTemplate;
      const item = engine.generateItem(t, 1000 + n * 31 + i);
      const right = item.answer.kind === 'number' ? item.answer.value : 0;
      const wrong = random() < 0.15;
      events.push({
        type: 'attempt',
        childId: child.id,
        ts: start + (i + 1) * 50_000,
        payload: attemptPayload(item, t, sessionId, wrong ? right + 1 : right, []),
      });
    }
    n += items;
    const activeMs = (items * 50 + 60) * 1000;
    events.push({
      type: 'session.ended',
      childId: child.id,
      ts: start + activeMs,
      payload: {
        sessionId,
        reason: d === 8 ? 'abandoned' : 'wind-down',
        activeMs,
        mathMs: Math.round(activeMs * (0.55 + random() * 0.2)),
        items,
      },
    });
  }

  // The mistakes: two matching attempts each, in the last play days.
  const specs = new Map(content().misconceptions.map((m) => [m.id, m]));
  (child.mistakes ?? []).forEach((id, k) => {
    const spec = specs.get(id);
    if (!spec) throw new Error(`no misconception ${id}`);
    const examples = spec.examples.filter((e) => e.match && e.response.kind === 'number');
    const generator = spec.appliesTo.generators[0];
    const template = content().templates.find(
      (t) => spec.skills.includes(t.skillId) && spec.appliesTo.generators.includes(t.generator),
    );
    if (!template || examples.length === 0 || !generator)
      throw new Error(`no template or example for ${id}`);
    const sessionId = `seed-${child.id.slice(-4)}-mistakes-${k}`;
    const start = now - (k + 1) * DAY - 2 * 60 * MIN;
    for (let i = 0; i < 3; i += 1) {
      const ex = examples[i % examples.length] as (typeof examples)[number];
      let made: { item: GeneratedItem; response: number } | null = null;
      const variant = VARIANTS[id]?.(i);
      if (variant) {
        try {
          made = {
            item: engine.generateItemFromParams(template, variant.params, { seed: 50 + i }),
            response: variant.response,
          };
        } catch {
          made = null;
        }
      }
      made ??= {
        item: engine.generateItemFromParams(template, ex.params, { seed: 50 + i }),
        response: (ex.response as { value: number }).value,
      };
      const { item, response } = made;
      events.push({
        type: 'attempt',
        childId: child.id,
        ts: start + i * 40_000,
        payload: attemptPayload(item, template, sessionId, response, [id]),
      });
    }
  });

  for (const [i, skillId] of (child.learnedThisWeek ?? []).entries()) {
    events.push({
      type: 'skill.override',
      childId: child.id,
      ts: now - 60 * MIN + i * 1000,
      payload: { skillId, to: 'mastered' },
    });
  }
  return events.filter((e) => e.ts < now).sort((a, b) => a.ts - b.ts);
}
