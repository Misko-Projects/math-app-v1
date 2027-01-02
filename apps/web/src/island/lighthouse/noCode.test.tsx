// The Lighthouse's code cannot be loaded (#369): the menu shows all the same, in the general words.
import type { PlannedRequest } from '@number-island/shared';
import { act, configure, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CHILD_K } from '@/data/store.test-support';
import { planIslandRequests } from '../planRequests';
import { cards, hubNow, renderIsland } from './island.test-support';

vi.mock('./rules', () => {
  throw new Error('no such chunk');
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

it('the menu shows, every card asks as ever, and nothing of it is kept for the stay', async () => {
  const actual = await vi.importActual<typeof import('../planRequests')>('../planRequests');
  vi.mocked(planIslandRequests).mockImplementation((e, input) => {
    const plan = actual.planIslandRequests(e, input);
    const requests = plan.requests.map(
      (r): PlannedRequest => ({ ...r, reward: { materials: { light: 4 } } }),
    );
    return { ...plan, requests, pier: [] };
  });
  const { router } = await renderIsland({ stone: 10 });
  expect(cards().length).toBeGreaterThan(0);
  for (const words of cards()) expect(words).toContain('Can you help me make some things?');
  await act(async () => void (await router.navigate(`/play/${CHILD_K}/probe`)));
  await screen.findByText('probe');
  expect(hubNow.current?.lamp.current).toBeNull();
});
