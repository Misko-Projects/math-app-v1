// The Lighthouse's code comes as its construction step begins (#369): the step's timer is set, and the
// step is not drawn yet. Every step's timer is set before the step is drawn, and the lamp counts
// from the drawing, so this is the ordinary lamp: on time, whole, and gone with the step.
import { act, configure, fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CONSTRUCTION_MS } from '../building/clock';
import { choosePlot, clock, renderIsland, settle } from './island.test-support';

const code = vi.hoisted(() => {
  let arrive = () => {};
  const here = new Promise<void>((done) => {
    arrive = done;
  });
  return { here, arrive: () => arrive(), made: vi.fn() };
});
// The entry of that code waits for this part of it.
vi.mock('./rules', async (original) => {
  await code.here;
  return original();
});
vi.mock('.', async (original) => {
  const actual = await original<typeof import('.')>();
  return {
    ...actual,
    createLamp: (...args: Parameters<typeof actual.createLamp>) => {
      // The step the island shows at that moment.
      code.made(args[3]);
      return actual.createLamp(...args);
    },
  };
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

it('lights on time, ends with the step, and both lines are said in order', async () => {
  const home = await renderIsland({ stone: 10, light: 10, plank: 10 });
  const plot = await choosePlot(home);
  let write = () => {};
  const held = new Promise<void>((done) => {
    write = done;
  });
  const { appendBatch } = home.app.store;
  vi.spyOn(home.app.store, 'appendBatch').mockImplementation(async (...args) => {
    await held;
    return appendBatch.apply(home.app.store, args);
  });
  const after = vi.spyOn(clock.current, 'after');
  const timers = () => after.mock.calls.map(([ms]) => ms);
  fireEvent.click(plot);
  await settle();
  expect(timers()).toEqual([]);

  // React draws nothing before this `act` ends.
  await act(async () => {
    write();
    await vi.waitFor(() => expect(timers()).toEqual([CONSTRUCTION_MS]));
    code.arrive();
    await vi.waitFor(() => expect(code.made).toHaveBeenCalled());
    expect(screen.queryByTestId('construction')).toBeNull();
  });
  expect(code.made.mock.calls).toEqual([[null]]);
  expect(screen.queryByTestId('construction')).not.toBeNull();

  // Part of the code that was late.
  const { HAMMER_MS } = await import('./LighthouseReveal');
  act(() => clock.current.advance(HAMMER_MS - 1));
  expect(lamp()).toBeNull();
  act(() => clock.current.advance(1));
  expect(lamp()).not.toBeNull();
  await settle();
  act(() => clock.current.advance(CONSTRUCTION_MS - HAMMER_MS - 1));
  expect(screen.queryByTestId('construction')).not.toBeNull();
  expect(lamp()).not.toBeNull();
  act(() => clock.current.advance(1));
  await settle();
  expect(screen.queryByTestId('construction')).toBeNull();
  expect(lamp()).toBeNull();
  expect(home.said.filter((k) => [UP, 'ui.build.done'].includes(k))).toEqual([UP, 'ui.build.done']);
});
