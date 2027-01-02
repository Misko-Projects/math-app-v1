// The Lighthouse's code comes while its placement is being written, and nothing draws the island in
// between (#369): the step has not begun, so it has its lamp.
import { act, configure, fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { choosePlot, clock, renderIsland, settle } from './island.test-support';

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

it('lights in the step that starts right after', async () => {
  const home = await renderIsland({ stone: 10, light: 10, plank: 10 });
  const plot = await choosePlot(home);
  let write = () => {};
  const held = new Promise<void>((done) => {
    write = done;
  });
  const { appendBatch } = home.app.store;
  const batch = vi.spyOn(home.app.store, 'appendBatch').mockImplementation(async (...args) => {
    await held;
    return appendBatch.apply(home.app.store, args);
  });
  fireEvent.click(plot);
  await settle();
  expect(batch).toHaveBeenCalled();
  expect(screen.queryByTestId('construction')).toBeNull();
  await act(async () => code.arrive());
  await settle();
  await act(async () => write());
  await screen.findByTestId('construction');
  // Part of the code that was late.
  const { HAMMER_MS } = await import('./LighthouseReveal');
  act(() => clock.current.advance(HAMMER_MS - 1));
  expect(lamp()).toBeNull();
  act(() => clock.current.advance(1));
  expect(lamp()).not.toBeNull();
  await settle();
  expect(home.said).toContain(UP);
});
