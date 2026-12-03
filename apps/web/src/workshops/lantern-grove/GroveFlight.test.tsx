// A right answer lights its lantern at once (#27 W2, R1): the light's flight is a flourish, so a
// child who taps Next before it lands (on the last question, straight into the summary) still saw
// the lantern lit. The string says how many questions are done as well as the lanterns lit.

import { UiProvider } from '@number-island/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createGroveTally, GroveBottom, type GroveTally, LightFlight } from './GroveScene';

const TEXT: Record<string, string> = {
  'ui.pier.progress': 'How many are done',
  'ui.grove.progress': '{done} of {total} done. Your lanterns: {n}',
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // A flight that never finishes, as if the child tapped Next at once.
  HTMLElement.prototype.animate = vi.fn(() => ({ onfinish: null, cancel: vi.fn() })) as never;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function screen(tally: GroveTally, done: number, earned: number, key: number) {
  act(() =>
    root.render(
      <UiProvider
        reducedMotion={false}
        narrationText={(k, vars) =>
          TEXT[k]?.replace(/\{(\w+)\}/g, (_, v: string) => String(vars?.[v] ?? ''))
        }
      >
        <div data-testid="pier">
          <div>
            <LightFlight done={done} earned={earned} tally={tally} momentKey={key} />
          </div>
          <GroveBottom total={3} tally={tally} moment={{ key, cue: null }} />
        </div>
      </UiProvider>,
    ),
  );
}

const lantern = (i: number) =>
  host.querySelector(`[data-grove-lantern="${i}"] svg`)?.getAttribute('data-lantern');
const tray = () => host.querySelector('[data-testid="grove-tray"]');

it('lights the lantern the moment the answer is right, before its light lands', () => {
  const tally = createGroveTally();
  screen(tally, 0, 0, 1);
  expect(lantern(0)).toBe('to-come');
  screen(tally, 1, 1, 1);
  expect(HTMLElement.prototype.animate).toHaveBeenCalled();
  expect(lantern(0)).toBe('lit');
  // Next at once: the flight stops, the lantern stays lit.
  screen(tally, 1, 1, 2);
  expect(lantern(0)).toBe('lit');
  // A second wrong: the next lantern is passed.
  screen(tally, 2, 1, 2);
  expect(lantern(1)).toBe('passed');
});

it('says how many questions are done, of how many, and the lanterns lit', () => {
  const tally = createGroveTally();
  screen(tally, 2, 1, 1);
  expect(tray()?.getAttribute('aria-valuenow')).toBe('2');
  expect(tray()?.getAttribute('aria-valuemax')).toBe('3');
  expect(tray()?.getAttribute('aria-valuetext')).toBe('2 of 3 done. Your lanterns: 1');
});
