// The Lighthouse's code comes in the middle of its construction step (#369): that step keeps the
// hammer to its end, and ends as ever.
import { act, configure, fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CHILD_G2 } from '@/data/store.test-support';
import { CONSTRUCTION_MS } from '../building/clock';
import { choosePlot, clock, produce, renderIsland, settle } from './island.test-support';

const code = vi.hoisted(() => {
  let arrive = () => {};
  const here = new Promise<void>((done) => {
    arrive = done;
  });
  return { here, arrive: () => arrive() };
});
// The entry of that code waits for this part of it.
vi.mock('./rules', async (original) => {
  await code.here;
  return original();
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

const UP = 'ui.project.lighthouse.up';
const lamp = () => screen.queryByTestId('lighthouse-reveal');

it('the step that runs keeps the hammer', async () => {
  const home = await renderIsland({ stone: 10, light: 10, plank: 10 });
  fireEvent.click(await choosePlot(home));
  await screen.findByTestId('construction');
  await settle();
  act(() => clock.current.advance(CONSTRUCTION_MS / 8));
  await act(async () => code.arrive());
  await settle();
  // A sibling's goods come in: the island is drawn again, now with the code there.
  await act(async () => void (await produce(home.app, { stone: 1 }, CHILD_G2)));
  await settle();
  act(() => clock.current.advance((CONSTRUCTION_MS * 7) / 8 - 1));
  await settle();
  expect(screen.queryByTestId('construction')).not.toBeNull();
  expect(lamp()).toBeNull();
  act(() => clock.current.advance(1));
  await settle();
  expect(screen.queryByTestId('construction')).toBeNull();
  expect(home.said).not.toContain(UP);
  expect(home.said).toContain('ui.build.done');
});
