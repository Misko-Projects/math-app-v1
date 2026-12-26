import type { AnyEventEnvelope } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';
import { type FamilyRun, playFamily } from '../family';
import { checkRun, progressGuard, storehouseOf } from '../guard';
import { type Intervention, NO_INTERVENTION } from '../intervention';
import { runBenchmark } from '../report';
import { scenarioById } from '../scenarios';

let content: BenchmarkContent;
beforeAll(() => {
  content = loadBenchmarkContent();
  bindContent(content);
});

describe('the no-progress guard', () => {
  it('stops a loop at its limit, naming it', () => {
    let now = 0;
    const step = progressGuard('a session', 3, () => now++);
    for (let i = 0; i < 3; i += 1) step();
    expect(step).toThrow('a session: no end after 3 turns');
  });

  it('stops a loop whose clock stands still, before the limit', () => {
    const step = progressGuard('a session', 1000, () => 5);
    step();
    step();
    expect(step).toThrow('a session: no progress, the clock stands still');
  });

  it('lets one turn pass without time (a write that takes none)', () => {
    const times = [1, 1, 2, 2, 3];
    const step = progressGuard('a session', 1000, () => times.shift() ?? 0);
    expect(() => {
      for (let i = 0; i < 5; i += 1) step();
    }).not.toThrow();
  });

  const played = (plan: NonNullable<Intervention['plan']>) =>
    runBenchmark({
      content,
      scenarios: ['k-on-level/solo'],
      seeds: [4],
      days: 2,
      intervention: { id: 'broken', version: '1', summary: 'Broken.', plan },
    });

  it('a plan with nothing to play stops the run, naming the scenario and the seed', async () => {
    await expect(played((app) => (e, i) => ({ ...app(e, i), requests: [] }))).rejects.toThrow(
      'k-on-level/solo, seed 4: the plan holds nothing to play',
    );
  });

  it('requests without an item stop the run; they never loop', async () => {
    await expect(
      played((app) => (e, i) => {
        const plan = app(e, i);
        return { ...plan, warmup: null, requests: plan.requests.map((r) => ({ ...r, tasks: [] })) };
      }),
    ).rejects.toThrow(/^k-on-level\/solo, seed 4: request .* has nothing to play$/);
  });
});

describe('the invariants of a run', () => {
  let run: FamilyRun;
  beforeAll(async () => {
    run = await playFamily({
      content,
      scenario: scenarioById('g2-on-level/solo'),
      seed: 1,
      days: 7,
      intervention: NO_INTERVENTION,
    });
  });
  const check = async (change: (events: AnyEventEnvelope[]) => AnyEventEnvelope[]) =>
    checkRun(
      change(structuredClone(run.events)),
      await run.store.inventory(),
      await run.store.island(),
      content.gameData,
    );
  const first = (type: string, holds: (payload: Record<string, unknown>) => boolean = () => true) =>
    run.events.find(
      (e) => e.type === type && holds(e.payload as unknown as Record<string, unknown>),
    ) as AnyEventEnvelope;

  it('hold for a real run', async () => {
    await expect(check((e) => e)).resolves.toBeUndefined();
    expect([...storehouseOf(run.events).values()].every((n) => n >= 0)).toBe(true);
  });

  it('catch a payment that is in the log and not in the Storehouse', async () => {
    const paid = first('material.produced');
    await expect(check((e) => e.filter((x) => x.id !== paid.id))).rejects.toThrow(
      /the Storehouse shows|spent more/,
    );
  });

  it('catch a request paid twice', async () => {
    const paid = first('material.produced', (p) => p.workshopId !== null);
    // Spent again at once, so that only the second payment is wrong.
    const { materials } = paid.payload as unknown as { materials: object };
    const spent = { ...paid, type: 'material.spent', payload: { reason: 'x', materials } };
    await expect(check((e) => [...e, paid, spent as unknown as AnyEventEnvelope])).rejects.toThrow(
      /paid twice/,
    );
  });

  it('catch a build that costs more than the family has', async () => {
    const spent = first('material.spent');
    await expect(check((e) => [spent, ...e])).rejects.toThrow(/spent more/);
  });

  it('catch a building the log places and the island does not have', async () => {
    const placed = first('building.placed');
    const other = { ...placed, payload: { ...placed.payload, instanceId: 'other' } };
    await expect(check((e) => [...e, other as AnyEventEnvelope])).rejects.toThrow(/does not stand/);
  });
});
