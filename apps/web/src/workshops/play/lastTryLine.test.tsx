// #35 (bug bash 1, A1): after a wrong try the scene says what it shows and asks for another try;
// after the last try (the `onward` cue) it must not ask for one. The Clock Tower, the Builder's
// Yard, the Weigh Station and the Rhythm Orchard already said so; these four scenes did not.

import { UiProvider } from '@number-island/ui';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CounterPlace } from '../bakery/BakeryScene';
import { KilnPlace } from '../brick-factory/FactoryScene';
import { BedPlace } from '../garden-terraces/GardenScene';
import { TablePlace } from '../market/MarketScene';
import { mayRetry } from './PlayScreen';

afterEach(cleanup);

// The bakery's counter and the market's table measure their slot; jsdom has no observer, and the
// line under test does not depend on the size.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const said = (testId: string, place: ReactNode) => {
  render(
    <UiProvider ageMode="k" reducedMotion narrationText={(key) => key}>
      {place}
    </UiProvider>,
  );
  return screen.getByTestId(testId).textContent;
};

describe('the scene line after a wrong try (#35 A1)', () => {
  it.each([
    [
      'factory-said',
      'ui.factory.lump',
      (retry: boolean) => <KilnPlace view={{ kind: 'lump' }} momentKey={1} retry={retry} />,
    ],
    [
      'garden-said',
      'ui.garden.dug',
      (retry: boolean) => <BedPlace view={{ kind: 'dug' }} momentKey={1} retry={retry} />,
    ],
    [
      'bakery-said',
      'ui.bakery.flat',
      (retry: boolean) => <CounterPlace view={{ kind: 'flat' }} momentKey={1} retry={retry} />,
    ],
    [
      'market-said',
      'ui.market.bag',
      (retry: boolean) => <TablePlace view={{ kind: 'bag' }} momentKey={1} retry={retry} />,
    ],
  ])('%s asks for another try only while one is left', (testId, key, place) => {
    expect(said(testId, place(true))).toBe(key);
    cleanup();
    expect(said(testId, place(false))).toBe(`${key}-done`);
  });
});

describe('mayRetry: which moments still ask for another try', () => {
  it('a wrong try with tries left, and a lesson turn offered again (no cue), ask again', () => {
    expect(mayRetry({ kind: 'again' })).toBe(true);
    expect(mayRetry(null)).toBe(true);
    expect(mayRetry(undefined)).toBe(true);
  });
  it('after the last try (onward) the scene does not ask for another one', () => {
    expect(mayRetry({ kind: 'onward' })).toBe(false);
  });
});
