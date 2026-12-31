// Road Crew's world cues (#27, the grove's pattern): a stone is set the moment a right answer makes
// it, before its flight lands; a wrong first try wobbles the next empty place and sets nothing; a
// right answer with every stone set makes the row hop, only for the task that earned it. Both
// workshops build these on the shared tray (`../play/tray`).

import { UiProvider } from '@number-island/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GroveBottom, LightFlight } from '../lantern-grove/GroveScene';
import type { Cue, Phase } from '../play/PlayScreen';
import { createTrayTally, type TrayTally } from '../play/tray';
import { RoadCrewBottom, StoneFlight } from './RoadCrewScene';

const TEXT: Record<string, string> = {
  'ui.pier.progress': 'How many are done',
  'ui.roadcrew.tray': '{n} stones',
  'ui.roadcrew.tray-one': '1 stone',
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
const right: Cue = { kind: 'right', say: undefined };
const again: Cue = { kind: 'again', say: undefined };

function screen(
  tally: TrayTally,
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
            <StoneFlight
              earned={earned}
              reward={REWARD}
              phase={phase}
              cue={cue}
              tally={tally}
              momentKey={key}
            />
          </div>
          <RoadCrewBottom
            done={key}
            total={5}
            reward={REWARD}
            tally={tally}
            moment={{ key, cue }}
          />
        </div>
      </UiProvider>,
    ),
  );
}

const tray = () => host.querySelector('[data-testid="road-crew-tray"]') as HTMLElement;
const pieces = () =>
  [...host.querySelectorAll('[data-road-slot] svg')].map((s) => s.getAttribute('data-stone-piece'));

it('sets the next stone the moment a stone is made, before its flight lands', () => {
  const tally = createTrayTally();
  screen(tally, 0, 1);
  expect(pieces()).toEqual(['empty', 'empty', 'empty']);
  screen(tally, 1, 1, right);
  expect(pieces()).toEqual(['set', 'empty', 'empty']);
  expect(tray().dataset.made).toBe('1');
  // Next at once: the flight is cut short, the stone stays set.
  screen(tally, 1, 2);
  expect(pieces()).toEqual(['set', 'empty', 'empty']);
});

it('a wrong first try wobbles the next empty place, and sets nothing', () => {
  const tally = createTrayTally();
  screen(tally, 1, 1, right);
  screen(tally, 1, 2, again);
  expect(pieces()).toEqual(['set', 'empty', 'empty']);
  expect(host.querySelector('[data-wobble="true"]')?.getAttribute('data-road-slot')).toBe('1');
});

it('the row hops for a right answer with every stone set, and only for that task', () => {
  const tally = createTrayTally();
  screen(tally, 1, 1, right);
  screen(tally, 2, 2, right);
  screen(tally, 3, 3, right);
  expect(tray().dataset.hop).toBeUndefined();
  screen(tally, 3, 4, right);
  expect(tray().dataset.hop).toBe('true');
  // Next, with the stale right cue still there for one render: the next question never hops.
  screen(tally, 3, 5, right, 'prompt');
  expect(tray().dataset.hop).toBeUndefined();
  screen(tally, 3, 5, null, 'answer');
  expect(tray().dataset.hop).toBeUndefined();
});

it('Road Crew and Lantern Grove draw their flights and trays with the shared tray', () => {
  const tally = createTrayTally();
  screen(tally, 1, 1, right);
  expect(host.querySelectorAll('[data-part="tray-flight"]')).toHaveLength(1);
  const grove = createTrayTally();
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
              earned={1}
              reward={REWARD}
              phase="feedback"
              cue={right}
              tally={grove}
              momentKey={1}
            />
          </div>
          <GroveBottom
            done={1}
            total={5}
            reward={REWARD}
            tally={grove}
            moment={{ key: 1, phase: 'feedback', cue: right, given: null }}
          />
        </div>
      </UiProvider>,
    ),
  );
  expect(host.querySelectorAll('[data-part="tray-flight"]')).toHaveLength(1);
  // The shared tally drives the grove's string as it drives the road's stones.
  expect(grove.lit()).toBe(1);
  expect(host.querySelector('[data-testid="grove-tray"]')?.getAttribute('data-made')).toBe('1');
});
