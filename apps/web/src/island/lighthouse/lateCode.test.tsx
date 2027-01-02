// The Lighthouse's code still on its way (#369): the menu waits for nothing, and keeps its words.
import type { PlannedRequest } from '@number-island/shared';
import { act, configure } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { planIslandRequests } from '../planRequests';
import { cards, deliver, renderIsland, settle } from './island.test-support';

const code = vi.hoisted(() => {
  let arrive = () => {};
  const here = new Promise<void>((done) => {
    arrive = done;
  });
  return { here, arrive: () => arrive(), asked: vi.fn() };
});
// The entry of that code waits for this part of it.
vi.mock('./rules', async (original) => {
  code.asked();
  await code.here;
  return original();
});
vi.mock('../planRequests', async (original) => {
  const actual = await original<typeof import('../planRequests')>();
  return { ...actual, planIslandRequests: vi.fn(actual.planIslandRequests) };
});
vi.mock('../building/familyFacts', async (original) => {
  const actual = await original<typeof import('../building/familyFacts')>();
  return {
    ...actual,
    familyFacts: (...args: Parameters<typeof actual.familyFacts>) => ({
      ...actual.familyFacts(...args),
      skillAtLeast: () => true,
    }),
  };
});
configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 30_000 });

it('the menu shows while the code loads and keeps its words; the next request is told all the same', async () => {
  const actual = await vi.importActual<typeof import('../planRequests')>('../planRequests');
  vi.mocked(planIslandRequests).mockImplementation((e, input) => {
    const plan = actual.planIslandRequests(e, input);
    const requests = plan.requests.map(
      (r): PlannedRequest => ({ ...r, reward: { materials: { light: 4 } } }),
    );
    return { ...plan, requests, pier: [] };
  });
  // Resolves only once the requests are on the island: the code has not come.
  const home = await renderIsland({ stone: 10 });
  expect(code.asked).toHaveBeenCalledTimes(1);
  const before = cards();
  expect(before.length).toBeGreaterThan(0);
  for (const words of before) expect(words).toContain('Can you help me make some things?');
  await act(async () => code.arrive());
  await settle();
  expect(cards()).toEqual(before);
  // No other menu was planned since: the code is the hub's as soon as it is here.
  expect(await deliver(home, { light: 4 })).toEqual(['with the plan']);
});
