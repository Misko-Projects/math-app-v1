// The lantern string in play (#27 W2): one lantern per reward unit. Each rise of the runner's
// `materialEarned` lights the next lantern at once (the light's flight is a flourish, so Next before
// it lands never skips a light, R1); a right answer with the string full makes it glow; a wrong
// first try makes the next dark lantern flicker; a right answer never leaves a lantern dark.

import type { WidgetConfig } from '@number-island/shared';
import { UiProvider } from '@number-island/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Cue, Phase } from '../play/PlayScreen';
import type { SceneMoment } from '../play/RequestPlay';
import { createGroveTally, GroveBottom, type GroveTally, LightFlight } from './GroveScene';

const TEXT: Record<string, string> = {
  'ui.pier.progress': 'How many are done',
  'ui.grove.tray': '{n} lanterns',
  'ui.grove.tray-one': '1 lantern',
  'ui.grove.catch': 'closed lantern',
  'ui.grove.catch.lit': 'full lantern',
  'ui.grove.catch.empty': 'empty lantern',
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
  counted: Pick<SceneMoment, 'given' | 'question'> = { given: null },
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
          <GroveBottom
            done={key}
            total={5}
            reward={REWARD}
            tally={tally}
            moment={{ key, phase, cue, ...counted }}
          />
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

describe('the standing lantern (#368)', () => {
  const widget = {
    format: 'tap-count',
    set: { count: 7, sprite: 'shell', layout: 'line', layoutSeed: 1 },
    mode: 'how-many',
  } as unknown as WidgetConfig;
  const question = { templateId: 'CNT.05.t1', widget };
  const answered = (value: number) => ({
    question,
    given: { widget, response: { kind: 'number', value } as const },
  });
  const said = () => host.querySelector('[data-testid="grove-said"]')?.textContent;
  const lantern = () => host.querySelector('[data-testid="grove-catch"]');
  const flights = () => vi.mocked(HTMLElement.prototype.animate).mock.calls;

  it('fills first, then the light leaves it, within the time a flight always took', () => {
    const tally = createGroveTally();
    screen(tally, 0, 1, null, 'answer', { given: null, question });
    expect(lantern()?.getAttribute('aria-label')).toBe('closed lantern');
    expect(said()).toBe('');
    screen(tally, 1, 1, right, 'feedback', answered(7));
    expect(host.querySelectorAll('[data-light]')).toHaveLength(7);
    expect(said()).toBe('full lantern');
    const [frames, timing] = flights()[0] as [Keyframe[], KeyframeAnimationOptions];
    expect(timing).toMatchObject({ delay: 280, duration: 420, fill: 'both' });
    expect(frames[0]?.opacity).toBe(0);
    // The string's lantern does not wait for it: Next works at once.
    expect(states()).toEqual(['lit', 'dark', 'dark']);
  });

  it('is full, every light whole, before the light leaves it, whatever the number', () => {
    for (let n = 1; n <= 20; n += 1) {
      const set = { ...widget, set: { count: n, sprite: 'shell', layout: 'line', layoutSeed: 1 } };
      const task = { templateId: 'CNT.05.t1', widget: set as unknown as WidgetConfig };
      const given = { widget: task.widget, response: { kind: 'number', value: n } as const };
      screen(createGroveTally(), 0, n, right, 'feedback', { question: task, given });
      const lights = [...host.querySelectorAll<SVGGElement>('[data-light]')];
      expect(lights).toHaveLength(n);
      for (const { style } of lights) {
        const [at, takes] = ['--d', '--t'].map((v) => Number.parseFloat(style.getPropertyValue(v)));
        expect((at as number) + (takes as number)).toBeLessThanOrEqual(280);
      }
    }
  });

  it('Next with the stale cue: the new question starts closed, not with the last answer', () => {
    const onward: Cue = { kind: 'onward', say: undefined };
    for (const [cue, value] of [
      [right, 7],
      [onward, 5],
    ] as const) {
      const tally = createGroveTally();
      screen(tally, 0, 1, cue, 'feedback', answered(value));
      expect(said()).not.toBe('');
      // The new question's first render still has the last cue and the last answer.
      const next = { ...widget, set: { count: 9, sprite: 'shell', layout: 'line', layoutSeed: 2 } };
      const question = { templateId: 'CNT.05.t1', widget: next as unknown as WidgetConfig };
      screen(tally, 0, 2, cue, 'prompt', { given: answered(value).given, question });
      expect(lantern()?.getAttribute('aria-label')).toBe('closed lantern');
      expect(host.querySelectorAll('[data-light]')).toHaveLength(0);
      expect(said()).toBe('');
    }
  });

  it('stands open and empty after a wrong answer, and nothing leaves it', () => {
    const tally = createGroveTally();
    screen(tally, 0, 1, again, 'feedback', answered(6));
    expect(host.querySelector('[data-catch="empty"]')).not.toBeNull();
    expect(host.querySelectorAll('[data-light]')).toHaveLength(0);
    expect(said()).toBe('empty lantern');
    expect(flights()).toHaveLength(0);
  });

  it('a page that changes size stops the light on its way; the string keeps it', () => {
    const cancel = vi.fn();
    HTMLElement.prototype.animate = vi.fn(() => ({ onfinish: null, cancel })) as never;
    const tally = createGroveTally();
    const orb = () => host.querySelector('[data-testid="grove-light"]') as HTMLElement;
    screen(tally, 1, 1, right, 'feedback', answered(7));
    expect(orb().style.visibility).toBe('visible');
    window.dispatchEvent(new Event('resize'));
    expect(cancel).toHaveBeenCalled();
    expect(orb().style.visibility).toBe('hidden');
    expect(states()).toEqual(['lit', 'dark', 'dark']);
    expect(host.querySelectorAll('[data-light]')).toHaveLength(7);
  });

  it('is not there without fireflies to count, and the light flies as before', () => {
    const tally = createGroveTally();
    screen(tally, 1, 1, right);
    expect(lantern()).toBeNull();
    const [frames, timing] = flights()[0] as [Keyframe[], KeyframeAnimationOptions];
    expect(timing).toMatchObject({ delay: 0, duration: 700 });
    expect(frames[0]?.opacity).toBe(0.5);
  });
});
