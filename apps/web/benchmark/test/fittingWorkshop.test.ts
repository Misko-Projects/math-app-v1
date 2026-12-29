// The trials of issue #366: what a suggestion and a kept offer may change in a menu, and what a family
// that goes by a suggestion does. Checked on every menu of simulated families of each path.

import { isEvent, islandFacts, surveySites } from '@number-island/engine';
import type { PlannedRequest } from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { offerHelpful, shortCards } from '@/island/askingFriend';
import { helpersFor } from '@/island/building/helpFor';
import type { BuildCard } from '@/island/building/rules';
import { buildCards } from '@/island/building/rules';
import { isRemediation } from '@/island/planRequests';
import { type BenchmarkContent, bindContent, loadBenchmarkContent } from '../content';
import { type FamilyRun, playFamily } from '../family';
import {
  fittingWorkshop,
  guestVisit,
  keepBasics,
  keepOnly,
  suggestWorkshop,
  visitOnly,
} from '../fittingWorkshop';
import type { FinishedMenu, FinishMenu, Intervention, MenuInput } from '../intervention';
import { following, type IslandView } from '../policy';
import { scenarioById } from '../scenarios';

const PIER = 'practice-pier';
let content: BenchmarkContent;
beforeAll(() => {
  content = loadBenchmarkContent();
  bindContent(content);
});

const factsOf = async ({ family }: MenuInput) => ({
  ...(await family.facts()),
  ...islandFacts(family.island),
});
const cardsOf = async (menu: MenuInput) => {
  const { gameData, island, inventory } = menu.family;
  return buildCards(gameData, island, inventory, await factsOf(menu));
};
const units = (r: PlannedRequest) =>
  Object.values(r.reward.materials).reduce<number>((n, v) => n + (v ?? 0), 0);
/** What no trial may change: everything but the friend, the material and the place. */
const practice = (r: PlannedRequest) => ({
  id: r.id,
  tasks: r.tasks,
  narration: r.narration,
  decor: r.reward.decor,
  count: r.vars?.count,
});

type Seen = { menu: MenuInput; done: FinishedMenu };
/** Enough of a case to judge it by: any content reseeds every plan, so no one seed promises it. */
const atLeast = (n: number, is: (s: Seen) => boolean) => (seen: Seen[]) =>
  seen.filter(is).length >= n;
const ROUNDS = 10;

/**
 * Every menu of these families, with what the trial made of it: one family of each scenario, and
 * another of each while there is not `enough` of what the test looks at. `logs` gets their events.
 */
async function play(
  trial: Intervention,
  scenarios: readonly string[],
  enough: (seen: Seen[]) => boolean = () => true,
  logs: FamilyRun['events'][] = [],
): Promise<Seen[]> {
  const seen: Seen[] = [];
  const watched: Intervention = {
    ...trial,
    menu:
      (app: FinishMenu): FinishMenu =>
      async (menu) => {
        const done = await (trial.menu?.(app) ?? app)(menu);
        seen.push({ menu, done });
        return done;
      },
  };
  for (let seed = 1; seed <= ROUNDS; seed += 1) {
    for (const id of scenarios) {
      const scenario = scenarioById(id);
      const run = await playFamily({ content, scenario, seed, days: 14, intervention: watched });
      logs.push(run.events);
    }
    if (enough(seen)) return seen;
  }
  throw new Error(`not enough to judge by in ${ROUNDS} families of each scenario`);
}
const isSuggested = ({ done }: Seen) => done.suggested !== null;
/** A card planned for a workshop is asked for by another friend. */
const isKept = ({ menu, done }: Seen) =>
  done.plan.requests.some(
    (r, i) =>
      r.residentId !== menu.planned.requests[i]?.residentId && !menu.planned.pier?.includes(r.id),
  );
const isVisit = ({ menu, done }: Seen) =>
  done.plan.requests.some((r, i) => r.workshopId !== menu.planned.requests[i]?.workshopId);
const PATHS = ['g2-advanced/solo', 'g2-on-level/sibling', 'k-advanced/saver', 'k-on-level/solo'];

describe('a suggested workshop', () => {
  it('is one the playing child can use and the family can build, only while the pier dominates', async () => {
    const seen = await play(
      suggestWorkshop('half', { keep: false }),
      PATHS,
      atLeast(20, isSuggested),
    );
    const suggested = seen.filter(isSuggested);
    for (const { menu, done } of suggested) {
      const { gameData, island, check } = menu.family;
      const card = (await cardsOf(menu)).find((c) => c.building.id === done.suggested);
      expect(card?.instanceId).toBeNull();
      expect(['ready', 'short']).toContain(card?.state);
      expect(card?.building.workshopId).not.toBe('puzzle-tower');
      expect(surveySites(gameData, island).state(card?.building.id ?? '')).toBe('open');
      const { requests } = menu.planned;
      const pier = requests.filter((r) => r.workshopId === PIER || r.id === check).length;
      expect(pier * 2).toBeGreaterThan(requests.length);
      const missing = card?.needs.reduce((n, x) => n + x.missing, 0) ?? Number.NaN;
      expect(missing).toBeLessThanOrEqual(3 * Math.min(...requests.map(units).filter(Boolean)));
    }
  });

  it('changes at most who asks at the pier; without one the menu is the app’s own', async () => {
    const seen = await play(suggestWorkshop('half', { keep: false }), PATHS);
    for (const { menu, done } of seen) {
      const own = await offerHelpful(menu.engine, menu.planned, menu.family);
      if (done.suggested === null) expect(done.plan).toEqual(own);
      expect(done.plan.requests.map(practice)).toEqual(menu.planned.requests.map(practice));
      done.plan.requests.forEach((r, i) => {
        const was = menu.planned.requests[i] as PlannedRequest;
        expect(r.workshopId).toBe(was.workshopId);
        expect(units(r)).toBe(units(was));
        if (r.residentId !== was.residentId) expect(menu.planned.pier).toContain(r.id);
      });
    }
  });

  it('is none when no workshop is unlocked, has a place, is near enough or fits', async () => {
    const never = suggestWorkshop('never', { keep: false });
    const seen = await play(never, ['g2-advanced/solo'], atLeast(1, isSuggested));
    const [found] = seen.filter(isSuggested).slice(-1);
    if (!found) throw new Error('no menu with a suggestion');
    const { menu, done } = found;
    const cards = await cardsOf(menu);
    expect(fittingWorkshop(menu, cards)?.building.id).toBe(done.suggested);
    const all = (change: (c: BuildCard) => BuildCard) => fittingWorkshop(menu, cards.map(change));
    // Locked, also when it was open before (a failed review can lock one again).
    expect(all((c) => ({ ...c, state: 'locked' }))).toBeNull();
    expect(all((c) => ({ ...c, state: 'no-room' }))).toBeNull();
    // Spent by a sibling: far from paid for.
    expect(
      all((c) => ({ ...c, state: 'short', needs: c.needs.map((n) => ({ ...n, missing: 90 })) })),
    ).toBeNull();
    // Near enough is what three requests of the least paid card make: 6 with a card that pays 2.
    const paying = (n: number) => ({ materials: { stone: n } });
    const uneven = {
      ...menu,
      planned: {
        ...menu.planned,
        requests: menu.planned.requests.map((r, i) => ({ ...r, reward: paying(i === 0 ? 2 : 6) })),
      },
    };
    const lacking = (missing: number) =>
      fittingWorkshop(
        uneven,
        cards.map((c) => ({
          ...c,
          state: c.state === 'ready' ? 'short' : c.state,
          needs: c.needs.slice(0, 1).map((n) => ({ ...n, missing })),
        })),
      );
    expect(lacking(6)).not.toBeNull();
    expect(lacking(7)).toBeNull();
    // Its place is gone.
    const engine = {
      ...menu.engine,
      surveySites: (() => ({ state: () => 'held' })) as unknown as typeof surveySites,
    };
    expect(fittingWorkshop({ ...menu, engine }, cards)).toBeNull();
    // The plan has nothing at the pier that it would play.
    const elsewhere = {
      ...menu.planned,
      requests: menu.planned.requests.map((r) => ({ ...r, workshopId: 'road-crew' })),
    };
    expect(fittingWorkshop({ ...menu, planned: elsewhere }, cards)).toBeNull();
  });
});

describe('a kept offer of stone and light', () => {
  it('moves at most one card, never the last in a workshop, and only when nothing helps', async () => {
    const seen = await play(keepOnly, [...PATHS, 'g2-on-level/saver'], atLeast(20, isKept));
    let moved = 0;
    for (const { menu, done } of seen) {
      const was = await offerHelpful(menu.engine, menu.planned, menu.family);
      const { requests } = done.plan;
      expect(requests.map(practice)).toEqual(was.requests.map(practice));
      expect(requests.map(units)).toEqual(was.requests.map(units));
      const changed = requests.filter((r, i) => r.residentId !== was.requests[i]?.residentId);
      expect(changed.length).toBeLessThanOrEqual(1);
      const [card] = changed;
      if (!card) {
        expect(done.plan).toEqual(was);
        continue;
      }
      moved += 1;
      const goal = shortCards(menu.engine, { ...menu.family, facts: await factsOf(menu) }).at(0);
      expect(helpersFor(goal, was.requests)).toEqual([]);
      expect(helpersFor(goal, requests)).toEqual([card.id]);
      expect(Object.keys(card.reward.materials)).toHaveLength(1);
      expect(['stone', 'light']).toContain(Object.keys(card.reward.materials)[0]);
      expect(card.workshopId).toBe(PIER);
      expect(isRemediation(card)).toBe(false);
      expect(card.id).not.toBe(menu.family.check);
      expect(card.tasks.some((t) => t.context === 'lesson' || t.context === 'practice')).toBe(true);
      const before = was.requests.filter(
        (r) => r.workshopId !== PIER && r.id !== menu.family.check,
      );
      const after = requests.filter((r) => r.workshopId !== PIER && r.id !== menu.family.check);
      if (before.length > 0) expect(after.length).toBeGreaterThan(0);
    }
    expect(moved).toBeGreaterThanOrEqual(20);
  });

  it('pays as many units as before, also for a card of a workshop with two products', async () => {
    let checked = 0;
    for (const { menu, done } of await play(keepOnly, PATHS, atLeast(20, isKept))) {
      const at = done.plan.requests.findIndex(
        (r, i) =>
          r.residentId !== menu.planned.requests[i]?.residentId &&
          !menu.planned.pier?.includes(r.id),
      );
      if (at < 0) continue;
      const shorts = shortCards(menu.engine, { ...menu.family, facts: await factsOf(menu) });
      for (const materials of [
        { glass: 3, beam: 3 },
        { rope: 4, flag: 3 },
      ]) {
        const requests = menu.planned.requests.map((r, i) =>
          i === at ? { ...r, reward: { ...r.reward, materials } } : r,
        );
        const after = keepBasics(
          { ...menu, planned: { ...menu.planned, requests } },
          requests,
          shorts,
        );
        if (after === requests) continue;
        checked += 1;
        expect(after.map(units)).toEqual(requests.map(units));
      }
    }
    expect(checked).toBeGreaterThanOrEqual(20);
  });

  it('leaves a test-out, a remediation and a card of due reviews in their workshop', async () => {
    const seen = await play(keepOnly, PATHS, atLeast(1, isKept));
    const found = seen.find(isKept);
    if (!found) throw new Error('no menu with a moved card');
    const { menu } = found;
    const shorts = shortCards(menu.engine, { ...menu.family, facts: await factsOf(menu) });
    const kept = (change: (r: PlannedRequest) => PlannedRequest) => {
      const requests = menu.planned.requests.map(change);
      return (
        keepBasics({ ...menu, planned: { ...menu.planned, requests } }, requests, shorts) ===
        requests
      );
    };
    expect(kept((r) => r)).toBe(false);
    expect(kept((r) => ({ ...r, narration: 'req.idea' }))).toBe(true);
    expect(
      kept((r) => ({ ...r, tasks: r.tasks.map((t) => ({ ...t, context: 'review' as const })) })),
    ).toBe(true);
    expect(
      kept((r) => {
        const [first] = r.tasks;
        if (!first) return r;
        const lesson = { ...first, context: 'lesson' as const, mode: 'lesson' as const };
        return { ...r, tasks: [{ ...first, mode: 'item' as const }, lesson, ...r.tasks] };
      }),
    ).toBe(true);
  });
});

describe('a family that goes by a suggestion', () => {
  const card = (id: string, state: BuildCard['state'], recipe: BuildCard['recipe'], have = 0) =>
    ({
      building: { id },
      instanceId: id.startsWith('new') ? null : id,
      state,
      recipe,
      needs: Object.entries(recipe).map(([materialId, need]) => ({
        materialId,
        need,
        have,
        missing: Math.max(0, (need ?? 0) - have),
      })),
    }) as unknown as BuildCard;
  const goal = card('new-factory', 'short', { stone: 10, light: 8 });
  const view: IslandView = {
    cards: [
      card('grove', 'ready', { light: 4 }, 4),
      card('hut', 'ready', { plank: 6 }, 6),
      goal,
      card('new-tower', 'short', { stone: 8 }),
    ],
    materials: { stone: 2, light: 5, plank: 6 },
  };
  const ids = (v: IslandView) => v.cards.map((c) => c.building.id);

  it('buys nothing that takes what the building needs, and everything else as before', () => {
    expect(ids(following(view, 'new-factory', 'usual'))).toEqual([
      'new-factory',
      'hut',
      'new-tower',
    ]);
    // With more light than the factory needs, the grove takes nothing from it.
    const rich = { ...view, materials: { ...view.materials, light: 12 } };
    expect(ids(following(rich, 'new-factory', 'usual'))).toContain('grove');
  });

  it('saves for that building and no other new one', () => {
    expect(ids(following(view, 'new-factory', 'saver'))).toEqual(['new-factory', 'hut']);
  });

  it('does as usual once it is locked again, has no room, stands, or nothing is suggested', () => {
    expect(following(view, null, 'usual')).toBe(view);
    for (const gone of [
      { ...goal, state: 'locked' as const },
      { ...goal, state: 'no-room' as const },
      { ...goal, instanceId: 'new-factory' },
    ]) {
      const now = { ...view, cards: view.cards.map((c) => (c === goal ? gone : c)) };
      expect(following(now, 'new-factory', 'usual')).toBe(now);
    }
  });

  it('builds like the baseline when it never does', async () => {
    const scenario = scenarioById('g2-on-level/solo');
    const run = async (follows?: number) =>
      (
        await playFamily({
          content,
          scenario,
          seed: 1,
          days: 7,
          intervention: {
            id: 'told',
            version: '1',
            summary: '',
            menu: (app) => async (menu) => ({ ...(await app(menu)), suggested: 'brick-factory' }),
            ...(follows === undefined ? {} : { follows }),
          },
        })
      ).facts;
    const [none, never, always] = [await run(), await run(0), await run(1)];
    expect(never).toEqual(none);
    expect(always.builds).not.toEqual(none.builds);
  });
});

describe('a guest visit', () => {
  it('moves one pier card to an unlocked workshop that is not built, with the same practice', async () => {
    let visits = 0;
    for (const { menu, done } of await play(visitOnly, PATHS, atLeast(20, isVisit))) {
      const { planned, family } = menu;
      const cards = await cardsOf(menu);
      const moved = done.plan.requests.filter(
        (r, i) => r.workshopId !== planned.requests[i]?.workshopId,
      );
      expect(moved.length).toBeLessThanOrEqual(1);
      const learns = (r: PlannedRequest) => [
        r.id,
        r.tasks.map((t) => [t.context, t.mode]),
        r.tasks.filter((t) => t.context === 'lesson' || t.context === 'practice'),
      ];
      // Another workshop may show another template of the same skill.
      const skills = (r: PlannedRequest) =>
        JSON.stringify(learns(r), (k, v) => (k === 'templateId' || k === 'seed' ? undefined : v));
      expect(done.plan.requests.map(skills)).toEqual(planned.requests.map(skills));
      for (const r of moved) {
        visits += 1;
        const card = cards.find((c) => c.building.workshopId === r.workshopId);
        expect(card?.instanceId).toBeNull();
        expect(card?.state).not.toBe('locked');
        expect(planned.pier).toContain(r.id);
        expect(r.id).not.toBe(family.check);
        expect(units(r)).toBe(units(planned.requests.find((o) => o.id === r.id) ?? r));
      }
    }
    expect(visits).toBeGreaterThanOrEqual(20);
  });

  it('has no destination when every workshop is locked or stands, or the pier does not dominate', async () => {
    const seen = await play(
      visitOnly,
      ['g2-advanced/solo'],
      (all) => atLeast(1, isVisit)(all) && atLeast(6, (one) => !isVisit(one))(all),
    );
    let none = 0;
    let found: MenuInput | null = null;
    for (const { menu, done } of seen) {
      if (guestVisit(menu, await cardsOf(menu)) !== null) {
        found = menu;
        continue;
      }
      // Then the menu is the app's own.
      none += 1;
      expect(done.plan).toEqual(await offerHelpful(menu.engine, menu.planned, menu.family));
    }
    expect(none).toBeGreaterThan(5);
    if (!found) throw new Error('no menu with a visit');
    const menu = found;
    const cards = await cardsOf(menu);
    const all = (change: (c: BuildCard) => BuildCard) => guestVisit(menu, cards.map(change));
    expect(all((c) => ({ ...c, state: 'locked' }))).toBeNull();
    expect(all((c) => ({ ...c, instanceId: 'stands' }))).toBeNull();
    const elsewhere = {
      ...menu.planned,
      requests: menu.planned.requests.map((r) => ({ ...r, workshopId: 'road-crew' })),
      pier: [],
    };
    expect(guestVisit({ ...menu, planned: elsewhere }, cards)).toBeNull();
  });

  it('counts the cards played at the pier, also one that was planned for a workshop', async () => {
    let checked = 0;
    for (const { menu, done } of await play(visitOnly, ['g2-advanced/solo'], atLeast(6, isVisit))) {
      const cards = await cardsOf(menu);
      const visited = guestVisit(menu, cards);
      const own = menu.planned.requests.find((r) => r.id === visited?.id);
      if (!visited || !own) continue;
      expect(done.plan.requests).toContainEqual(visited);
      const other = (id: string, workshopId: string) => ({ ...own, id, workshopId });
      const menuOf = (...rest: PlannedRequest[]) => ({
        ...menu,
        planned: { ...menu.planned, requests: [own, ...rest], pier: [own.id] },
      });
      checked += 1;
      const routed = menuOf(other('routed', PIER), other('themed', 'road-crew'));
      expect(guestVisit(routed, cards)?.id).toBe(own.id);
      const themed = menuOf(other('one', 'road-crew'), other('two', 'road-crew'));
      expect(guestVisit(themed, cards)).toBeNull();
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('is over when its request ends: it pays once, builds nothing, and the next plan has no such workshop', async () => {
    // Not every visit on offer is picked, so many are asked for.
    const logs: FamilyRun['events'][] = [];
    const seen = await play(visitOnly, ['g2-advanced/solo'], atLeast(40, isVisit), logs);
    const { buildings } = content.gameData;
    const buildingOf = (workshopId: string) =>
      buildings.find((b) => b.workshopId === workshopId)?.id ?? '';
    // Before the visit is offered and after it is over, the plan knows only what stands.
    for (const { menu } of seen) {
      const stands = Object.values(menu.family.island.buildings).map((b) => b.buildingId);
      for (const r of menu.planned.requests) expect(stands).toContain(buildingOf(r.workshopId));
    }

    let visits = 0;
    for (const events of logs) {
      const standing = new Set<string>();
      let visit: string | null = null;
      let paid = 0;
      for (const e of events) {
        if (isEvent(e, 'request.accepted')) {
          const { requestId, workshopId } = e.payload;
          visit = standing.has(buildingOf(workshopId)) ? null : requestId;
          paid = 0;
        } else if (isEvent(e, 'building.placed')) {
          expect(visit).toBeNull();
          standing.add(e.payload.buildingId);
        } else if (isEvent(e, 'building.upgraded')) expect(visit).toBeNull();
        else if (isEvent(e, 'material.produced') && visit && e.payload.requestId === visit)
          paid += 1;
        else if (isEvent(e, 'request.completed') && visit) {
          expect(e.payload.requestId).toBe(visit);
          expect(paid).toBeLessThanOrEqual(1);
          visits += 1;
          visit = null;
        }
      }
    }
    expect(visits).toBeGreaterThan(5);
  });
});
