// The Lighthouse beside what came back, and its lamp as it is built (#369): what is drawn and said,
// and that skipping or leaving ends both at once.

import type { AudioManager, ChildProfile, IslandState } from '@number-island/shared';
import { UiProvider } from '@number-island/ui';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHILD_G2, CHILD_K, fixtureContent, profile } from '@/data/store.test-support';
import { buildClock, CONSTRUCTION_MS, manualClock } from '../building/clock';
import type { Construction } from '../building/useIslandBuild';
import { familyMembers } from '../shared/family';
import { LighthousePlan } from './LighthousePlan';
import { HAMMER_MS, LighthouseReveal, StepReveal } from './LighthouseReveal';
import type { Delivery } from './rules';

const { gameData } = fixtureContent();
const members = familyMembers([
  { ...profile(CHILD_K, 'K', 'Fern'), createdAt: 1 } as ChildProfile,
  { ...profile(CHILD_G2, '2', 'Moss'), createdAt: 2 } as ChildProfile,
]);
const ui = (node: React.ReactNode) => (
  <UiProvider ageMode="k" reducedMotion narrationText={(key) => key}>
    {node}
  </UiProvider>
);
afterEach(cleanup);

describe('the plan', () => {
  const delivery: Delivery = {
    stages: [
      { materialId: 'stone', stage: 'here' },
      { materialId: 'light', stage: 'begun' },
      { materialId: 'plank', stage: 'waiting' },
    ],
    makers: [CHILD_G2.toLowerCase(), CHILD_K.toLowerCase(), 'somebody-who-left'],
    line: 'ui.project.lighthouse.more' as Delivery['line'],
  };

  it('shows each material as far as it is there, and is heard as one picture', () => {
    render(ui(<LighthousePlan delivery={delivery} members={members} gameData={gameData} />));
    const places = [...document.querySelectorAll('[data-stage]:not([data-building])')];
    expect(places.map((p) => p.getAttribute('data-stage'))).toEqual(['here', 'begun', 'waiting']);
    // A faint picture, the filled half over it, or the whole one with its check: never colour alone.
    expect(places.map((p) => p.querySelectorAll('svg').length)).toEqual([2, 2, 1]);
    expect(screen.getByRole('img', { name: /^ui\.project\.lighthouse\.more / })).toBeTruthy();
    expect(document.querySelector('[data-arrived="lighthouse"]')?.getAttribute('aria-label')).toBe(
      'ui.project.lighthouse.more game.material.stone: all, game.material.light: some, game.material.plank: none yet Fern, Moss',
    );
  });

  it("draws the makers in the family's order, and nobody who is not in the family", () => {
    render(ui(<LighthousePlan delivery={delivery} members={members} gameData={gameData} />));
    const badges = [...document.querySelectorAll('[data-badge]')];
    expect(badges.map((b) => b.getAttribute('data-badge'))).toEqual([CHILD_K, CHILD_G2]);
  });

  it("keeps the badges' place until the family is read, and names nobody in it", () => {
    const two = {
      ...delivery,
      makers: [CHILD_G2, CHILD_K].map((id) => id.toLowerCase()),
    } as Delivery;
    const draw = (family: typeof members) =>
      ui(<LighthousePlan delivery={two} members={family} gameData={gameData} />);
    const { rerender } = render(draw([]));
    const place = document.querySelector<HTMLElement>('[data-part="makers-place"]');
    // Two badges of 28 px, the second 6 px over the first.
    expect(place?.style.width).toBe('50px');
    expect(place?.textContent).toBe('');
    rerender(draw(members));
    expect(document.querySelector('[data-part="makers-place"]')).toBeNull();
    expect(document.querySelectorAll('[data-badge]')).toHaveLength(2);
  });

  it('needs no maker at all', () => {
    render(
      ui(
        <LighthousePlan
          delivery={{ ...delivery, makers: [] }}
          members={members}
          gameData={gameData}
        />,
      ),
    );
    expect(document.querySelector('[data-part="makers"]')).toBeNull();
  });
});

describe('the lamp', () => {
  const clock = { current: manualClock() };
  let endLine = () => {};
  const audio = {
    speaking: false,
    // A turn waits for quiet by listening to the manager (and by looking again now and then).
    subscribe: () => () => {},
    say: vi.fn(() => {
      audio.speaking = true;
      return new Promise<void>((done) => {
        endLine = () => {
          audio.speaking = false;
          done();
        };
      });
    }),
    cancelSpeech: vi.fn(() => endLine()),
  };
  const before = buildClock.current;
  beforeEach(() => {
    clock.current = manualClock();
    buildClock.current = clock.current;
    audio.speaking = false;
    audio.say.mockClear();
    audio.cancelSpeech.mockClear();
  });
  afterEach(() => {
    endLine();
    buildClock.current = before;
  });
  const cut = { current: false };
  const show = (level: number | undefined = 1, makers = [CHILD_K, CHILD_G2]) =>
    render(
      ui(
        <LighthouseReveal
          audio={audio as unknown as AudioManager}
          island={{ buildings: { lighthouse: { level } } } as unknown as IslandState}
          inventory={{ projectMakers: { lighthouse: makers } }}
          members={members}
          cut={cut}
        />,
      ),
    );
  const pass = (ms: number) => act(async () => clock.current.advance(ms));
  const lamp = () => screen.queryByTestId('lighthouse-reveal');

  it('lights after the hammer, with its line and the makers', async () => {
    show();
    await pass(HAMMER_MS - 1);
    expect(lamp()).toBeNull();
    await pass(1);
    expect(lamp()?.querySelector('[data-part="beams"]')).toBeTruthy();
    expect(lamp()?.querySelectorAll('[data-badge]')).toHaveLength(2);
    // What is said stands there too.
    expect(lamp()?.textContent).toContain('ui.project.lighthouse.up');
    expect(audio.say.mock.calls).toEqual([['ui.project.lighthouse.up']]);
  });

  it('names only who made its materials', async () => {
    show(1, [CHILD_G2]);
    await pass(HAMMER_MS);
    const badges = [...(lamp()?.querySelectorAll('[data-badge]') ?? [])];
    expect(badges.map((b) => b.getAttribute('data-badge'))).toEqual([CHILD_G2]);
    expect(lamp()?.getAttribute('aria-label')).toBe('ui.project.lighthouse.up Moss');
  });

  it('its code comes while the step runs: that step keeps the hammer, the next one has the lamp', async () => {
    const steps = [0, 1].map((x) => ({ instanceId: 'lighthouse', plot: [x, 0] }) as Construction);
    const at = (step: Construction | null | undefined, late = steps[0] ?? null) =>
      ui(
        <StepReveal
          step={step ?? null}
          late={late}
          audio={audio as unknown as AudioManager}
          island={{ buildings: { lighthouse: { level: 1 } } } as unknown as IslandState}
          inventory={{ projectMakers: { lighthouse: [CHILD_K] } }}
          members={members}
          cut={cut}
        />,
      );
    const view = render(at(steps[0]));
    await pass(CONSTRUCTION_MS);
    expect(lamp()).toBeNull();
    expect(audio.say).not.toHaveBeenCalled();
    view.rerender(at(null));
    view.rerender(at(steps[1]));
    await pass(HAMMER_MS);
    expect(lamp()).not.toBeNull();
    // The next menu's answers come in the middle of it: it goes on.
    view.rerender(at(steps[1], steps[1]));
    expect(lamp()).not.toBeNull();
    // Another building's step has none.
    view.rerender(at({ ...steps[1], instanceId: 'shell-cottage' } as Construction));
    expect(lamp()).toBeNull();
  });

  it('skipped in the last moment before the step ends: its words end too', async () => {
    const view = show();
    await pass(CONSTRUCTION_MS - 50);
    cut.current = true;
    view.unmount();
    expect(audio.cancelSpeech).toHaveBeenCalledTimes(1);
    // The next one starts uncut.
    show();
    expect(cut.current).toBe(false);
  });

  it('skipped while it speaks: picture and words end at once', async () => {
    const view = show();
    await pass(HAMMER_MS);
    view.unmount();
    expect(lamp()).toBeNull();
    expect(audio.cancelSpeech).toHaveBeenCalledTimes(1);
  });

  it("skipped before the lamp: it never lights, and cuts nobody's words", async () => {
    const view = show();
    await pass(HAMMER_MS - 1);
    view.unmount();
    await pass(CONSTRUCTION_MS);
    expect(audio.say).not.toHaveBeenCalled();
    expect(audio.cancelSpeech).not.toHaveBeenCalled();
    expect(clock.current.pending()).toBe(0);
  });

  it('skipped while its line waits for another one: that one is not cut, and it is never said', async () => {
    audio.speaking = true;
    const view = show();
    await pass(HAMMER_MS);
    expect(audio.say).not.toHaveBeenCalled();
    view.unmount();
    audio.speaking = false;
    await act(async () => new Promise((r) => setTimeout(r, 300)));
    expect(audio.say).not.toHaveBeenCalled();
    expect(audio.cancelSpeech).not.toHaveBeenCalled();
  });

  it('the step ends by itself: the line is said to its end', async () => {
    const view = show();
    await pass(CONSTRUCTION_MS - 1);
    view.unmount();
    expect(audio.cancelSpeech).not.toHaveBeenCalled();
  });

  it('an upgrade lights nothing', async () => {
    show(2);
    await pass(CONSTRUCTION_MS);
    expect(lamp()).toBeNull();
    expect(audio.say).not.toHaveBeenCalled();
  });
});
