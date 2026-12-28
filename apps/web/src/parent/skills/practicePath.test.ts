// The path's next step over real histories (06 §3): the child's log through the real fold and the
// real curriculum, against the rule written a second way. The planner's own `frontier` decides what
// can be practised, so a second rule here would show.

import {
  createRng,
  foldLearnerState,
  learnerModelFor,
  type Rng,
  skillMap,
} from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  ChildId,
  EventPayloads,
  EventType,
  SkillId,
  SkillStatus,
} from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { countedLearnerEvents } from '@/data/placementEvents';
import { fixtureContent } from '@/data/store.test-support';
import { practicePath } from './practicePath';

const { graph } = fixtureContent();
const ADA: ChildId = '019c0000-0000-7000-8000-00000000a0a1';
const DAY = 86_400_000;
const T0 = Date.parse('2026-10-01T15:00:00Z');

function log() {
  const events: AnyEventEnvelope[] = [];
  const add = <T extends EventType>(type: T, ts: number, payload: EventPayloads[T]) =>
    events.push({
      id: `e${String(events.length).padStart(5, '0')}`,
      familyId: 'f',
      childId: ADA,
      deviceId: 'd',
      ts,
      type,
      v: 1,
      payload,
      contentVersion: 't',
    } as AnyEventEnvelope);
  return {
    events,
    placed: (ts: number, assumed: string[], placementId = 'p1') =>
      add('placement.completed', ts, {
        placementId,
        strand: null,
        posterior: Object.fromEntries(assumed.map((s) => [s, 0.9])),
        assumed: assumed as SkillId[],
        items: 5,
        reason: 'budget',
      }),
    reset: (ts: number, resetId: string) => add('placement.reset', ts, { resetId }),
    mark: (ts: number, skillId: string, to: 'mastered' | 'reset') =>
      add('skill.override', ts, { skillId: skillId as SkillId, to }),
    tries: (ts: number, skillId: string, correct: boolean, context = 'practice') =>
      add('attempt', ts, {
        sessionId: `s${Math.floor(ts / DAY)}`,
        skillId,
        templateId: graph.skills[skillId as SkillId]?.templates[0] ?? `${skillId}.t1`,
        seed: 1,
        params: {},
        format: 'number-pad',
        tier: 'pictorial',
        representation: 'objects',
        response: { kind: 'number', value: 1 },
        correct,
        partialCredit: correct ? 1 : 0,
        latencyMs: 3000,
        hintsUsed: 0,
        attemptNo: 1,
        misconceptionIds: [],
        context,
        workshopId: null,
      } as EventPayloads['attempt']),
  };
}

function picture(events: AnyEventEnvelope[], now: number) {
  const state = foldLearnerState(countedLearnerEvents(events, ADA, 'projection'), graph, {
    childId: ADA,
    isK: true,
  });
  const model = learnerModelFor(graph, { childId: ADA, isK: true });
  const status = new Map<string, SkillStatus>(
    skillMap(model, state, now).map((e) => [e.skillId, e.status]),
  );
  const pathOf = (id: string) => practicePath(graph, (s) => status.get(s), id as SkillId);
  return { status, pathOf, frontier: new Set<string>(model.frontier(state)) };
}

describe('the next step a parent sees', () => {
  it('a hold after a failed check of a skill placement took as known', () => {
    const l = log();
    l.placed(T0, ['CNT.01', 'CNT.02', 'CNT.03']);
    l.tries(T0 + DAY, 'CNT.04', true);
    expect(picture(l.events, T0 + DAY).pathOf('CNT.04')).toEqual({
      open: [],
      step: { kind: 'this', id: 'CNT.04' },
    });
    // The check of CNT.02 fails: it and what was assumed after it are not known after all.
    l.tries(T0 + 2 * DAY, 'CNT.02', false, 'review');
    const after = picture(l.events, T0 + 2 * DAY);
    expect(after.status.get('CNT.04')).toBe('locked');
    expect(after.pathOf('CNT.04')).toEqual({
      open: ['CNT.03'],
      step: { kind: 'first', id: 'CNT.02' },
    });
  });

  it('a parent starts a skill again: what builds on it and is not known waits for it', () => {
    const l = log();
    l.mark(T0, 'CNT.01', 'mastered');
    l.mark(T0 + 1, 'CNT.02', 'mastered');
    expect(picture(l.events, T0 + 2).pathOf('CNT.02').step).toEqual({
      kind: 'after',
      id: 'CNT.03',
    });
    l.mark(T0 + 3, 'CNT.02', 'reset');
    const after = picture(l.events, T0 + 4);
    expect(after.pathOf('CNT.03')).toEqual({
      open: ['CNT.02'],
      step: { kind: 'first', id: 'CNT.02' },
    });
    expect(after.pathOf('CNT.02').step).toEqual({ kind: 'this', id: 'CNT.02' });
  });

  it('placement started again: what was known before the reset does not count', () => {
    const l = log();
    l.placed(T0, ['CNT.01', 'CNT.02', 'CNT.03']);
    l.tries(T0 + DAY, 'CNT.04', true);
    l.reset(T0 + 2 * DAY, 'r1');
    expect(picture(l.events, T0 + 3 * DAY).pathOf('CNT.04')).toEqual({
      open: ['CNT.03'],
      step: { kind: 'first', id: 'CNT.01' },
    });
  });

  it('is the nearest skill of the engine’s frontier, over random histories', () => {
    const rng = createRng(297);
    const pick = <T>(r: Rng, xs: readonly T[]): T => xs[r.int(0, xs.length - 1)] as T;
    const seen: Record<string, number> = {};
    for (let run = 0; run < 60; run += 1) {
      const r = rng.fork(`run-${run}`);
      const l = log();
      const pool = Array.from({ length: 12 }, () => pick(r, graph.nodes));
      let ts = T0;
      for (let i = 0; i < 25; i += 1) {
        ts += r.int(0, 2 * DAY);
        const skill = pick(r, pool);
        const roll = r.int(0, 99);
        if (roll < 12)
          l.placed(
            ts,
            graph.nodes.filter(() => r.int(0, 2) > 0),
            `p${i}`,
          );
        else if (roll < 15) l.reset(ts, `r${i}`);
        else if (roll < 45) l.mark(ts, skill, r.int(0, 2) > 0 ? 'mastered' : 'reset');
        else l.tries(ts, skill, r.int(0, 2) > 0, pick(r, ['practice', 'review']));
      }
      const { status, pathOf, frontier } = picture(l.events, ts + r.int(0, 9 * DAY));
      const known = (s: string) => !['locked', 'ready', 'learning'].includes(status.get(s) ?? '');
      // The rule again: the length of the shortest way from a skill, over skills that are not
      // known, back to each skill of the frontier.
      const ways = (from: readonly string[], d = 0, out = new Map<string, number>()) => {
        for (const s of from) {
          if (known(s) || (out.get(s) ?? Number.POSITIVE_INFINITY) <= d) continue;
          out.set(s, d);
          ways(graph.prereqs[s as SkillId] ?? [], d + 1, out);
        }
        return out;
      };
      for (const id of graph.nodes) {
        const { open, step } = pathOf(id);
        expect(new Set(open)).toEqual(new Set((graph.prereqs[id] ?? []).filter((p) => !known(p))));
        if (frontier.has(id)) {
          expect(step).toEqual({ kind: 'this', id });
          continue;
        }
        const waits = status.get(id) === 'locked';
        const back = (graph.prereqs[id] ?? []).some((p) => !known(p));
        const dist = ways((back ? graph.prereqs[id] : graph.dependents[id]) ?? []);
        const best = [...dist]
          .filter(([s]) => frontier.has(s))
          .sort(
            ([a, da], [b, db]) =>
              da - db ||
              Number(status.get(b) === 'learning') - Number(status.get(a) === 'learning') ||
              graph.nodes.indexOf(a as SkillId) - graph.nodes.indexOf(b as SkillId),
          )[0];
        const kind = back ? 'first' : best?.[1] === 0 ? 'after' : 'toward';
        expect(step, `run ${run} ${id}`).toEqual(best ? { kind, id: best[0] } : null);
        if (waits) expect(step?.kind, 'a skill that waits always has a step').toBe('first');
        seen[step ? kind : 'none'] = (seen[step ? kind : 'none'] ?? 0) + 1;
      }
    }
    // Every kind of answer came up.
    expect(Object.keys(seen).sort()).toEqual(['after', 'first', 'none', 'toward']);
  });
});
