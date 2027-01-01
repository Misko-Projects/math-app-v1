// The Lighthouse beside what came back, and its lamp as it is built (#369): what is drawn and said,
// and that skipping or leaving ends both at once.

import type { AudioManager, ChildProfile } from '@number-island/shared';
import { UiProvider } from '@number-island/ui';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHILD_G2, CHILD_K, fixtureContent, profile } from '@/data/store.test-support';
import { buildClock, CONSTRUCTION_MS, manualClock } from '../building/clock';
import { familyMembers } from '../shared/family';
import { LighthousePlan } from './LighthousePlan';
import { HAMMER_MS, LighthouseReveal } from './LighthouseReveal';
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
      { materialId: 'stone', stage: 'here', have: 10, need: 10 },
      { materialId: 'light', stage: 'begun', have: 4, need: 10 },
      { materialId: 'plank', stage: 'waiting', have: 0, need: 10 },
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
      'ui.project.lighthouse.more game.material.stone: 10 / 10, game.material.light: 4 / 10, game.material.plank: 0 / 10 Fern, Moss',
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
  const show = (level: number | undefined = 1) =>
    render(
      ui(
        <LighthouseReveal
          audio={audio as unknown as AudioManager}
          level={level}
          makers={members}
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
