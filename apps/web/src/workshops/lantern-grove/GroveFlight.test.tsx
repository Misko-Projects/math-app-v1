// The lantern string in play (#27 W2): one lantern per reward unit. Each rise of the runner's
// `materialEarned` lights the next lantern at once (the light's flight is a flourish, so Next before
// it lands never skips a light, R1); a right answer with the string full makes it glow; a wrong
// first try makes the next dark lantern flicker; a right answer never leaves a lantern dark.

import { UiProvider } from '@number-island/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Cue, Phase } from '../play/PlayScreen';
import { createGroveTally, GroveBottom, type GroveTally, LightFlight } from './GroveScene';

const TEXT: Record<string, string> = {
  'ui.pier.progress': 'How many are done',
  'ui.grove.tray': '{n} lanterns',
  'ui.grove.tray-one': '1 lantern',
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

const REWARD = 3;

function screen(
  tally: GroveTally,
  earned: number,
  key: number,
  cue: Cue | null = null,
  phase: Phase = cue ? 'feedback' : 'answer',
) {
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
            <LightFlight
              earned={earned}
              reward={REWARD}
              phase={phase}
              cue={cue}
              tally={tally}
              momentKey={key}
            />
          </div>
          <GroveBottom done={key} total={5} reward={REWARD} tally={tally} moment={{ key, cue }} />
        </div>
      </UiProvider>,
    ),
  );
}

const states = () =>
  [...host.querySelectorAll('[data-grove-lantern] svg')].map((s) => s.getAttribute('data-lantern'));
const tray = () => host.querySelector('[data-testid="grove-tray"]') as HTMLElement;
const right: Cue = { kind: 'right', say: undefined };
const again: Cue = { kind: 'again', say: undefined };

it('lights the next lantern the moment a light is made, before its flight lands', () => {
  const tally = createGroveTally();
  screen(tally, 0, 1);
  expect(states()).toEqual(['dark', 'dark', 'dark']);
  screen(tally, 1, 1, right);
  expect(HTMLElement.prototype.animate).toHaveBeenCalled();
  expect(states()).toEqual(['lit', 'dark', 'dark']);
  // Next at once: the flight stops, the lantern stays lit.
  screen(tally, 1, 2);
  expect(states()).toEqual(['lit', 'dark', 'dark']);
  expect(tray().getAttribute('aria-label')).toBe('1 lantern');
});

it('a wrong first try makes the next dark lantern flicker, and lights nothing', () => {
  const tally = createGroveTally();
  screen(tally, 1, 1, right);
  screen(tally, 1, 2, again);
  expect(states()).toEqual(['lit', 'dark', 'dark']);
  expect(host.querySelector('[data-flicker="true"]')?.getAttribute('data-grove-lantern')).toBe('1');
});

it('a right answer with every lantern lit makes the string glow; none is ever left dark by a right answer', () => {
  const tally = createGroveTally();
  screen(tally, 1, 1, right);
  screen(tally, 2, 2, right);
  screen(tally, 3, 3, right);
  expect(states()).toEqual(['lit', 'lit', 'lit']);
  expect(tray().dataset.glow).toBeUndefined();
  // The warm-up or a lesson item spent a unit: this right answer has no light left to make.
  screen(tally, 3, 4, right);
  expect(tray().dataset.glow).toBe('true');
  expect(states()).toEqual(['lit', 'lit', 'lit']);
  screen(tally, 3, 5);
  expect(tray().dataset.glow).toBeUndefined();
});

it('the glow belongs to the task that earned it: Next with the stale cue never lights the next question (R3)', () => {
  const tally = createGroveTally();
  // The warm-up and lesson items filled the string before the last question.
  screen(tally, 1, 1, right);
  screen(tally, 2, 2, right);
  screen(tally, 3, 3, right);
  screen(tally, 3, 4, right);
  expect(tray().dataset.glow).toBe('true');
  // Next: the next task renders once with the previous right cue, in the prompt phase.
  screen(tally, 3, 5, right, 'prompt');
  expect(tray().dataset.glow).toBeUndefined();
  screen(tally, 3, 5, null, 'answer');
  expect(tray().dataset.glow).toBeUndefined();
  // Its own right answer glows afresh.
  screen(tally, 3, 5, right);
  expect(tray().dataset.glow).toBe('true');
  expect(tally.glow()).toBe(5);
});
