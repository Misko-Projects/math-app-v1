// The Lighthouse's plan in the box of what came back, and its lamp (#369), in Chromium: the map
// gives up no more height than before in landscape, everything is drawn whole and large enough to
// know, and nobody's badge stands on a material.
//
// Named "layout fit" so that `stories (fit K)` runs it (ci.yml FIT_K); a second or two.

import type {
  AudioManager,
  ChildProfile,
  DecorId,
  IslandState,
  MaterialId,
} from '@number-island/shared';
import { inkBox, planLine, UiProvider } from '@number-island/ui';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { content, frame, root, setupFitHarness } from '@/workshops/practice-pier/pierFitHarness';
import { ArrivedThings } from '../ArrivedThings';
import { familyMembers } from '../shared/family';
import { LighthousePlan } from './LighthousePlan';
import { HAMMER_MS, LighthouseReveal } from './LighthouseReveal';
import type { Delivery } from './rules';

setupFitHarness();

const child = (id: string, name: string, createdAt: number) =>
  ({
    id,
    name,
    createdAt,
    grade: 'K',
    avatar: { base: 'fox', color: 'coral' },
  }) as unknown as ChildProfile;
const members = familyMembers([child('child-1', 'Fern', 1), child('child-2', 'Moss', 2)]);
const delivery = (stone: number, light: number, plank: number): Delivery => ({
  stages: Object.entries({ stone, light, plank }).map(([materialId, have]) => ({
    materialId: materialId as MaterialId,
    stage: have === 10 ? 'here' : have > 0 ? 'begun' : 'waiting',
  })),
  makers: ['child-1', 'child-2'],
  line: 'ui.project.lighthouse.more' as Delivery['line'],
});
const times = (id: string, n: number) => Array.from({ length: n }, () => id);

/**
 * The most the box may take, px. Landscape: no higher than without a plan, and clear of the request
 * column (634 px on the smallest screen). Upright each group has a row: the map has height to spare.
 */
const ROOM = {
  '960x600': { height: 100, right: 626 },
  '800x1280': { height: 240, right: 440 },
};
const CASES: Record<string, { stored: string[]; d: Delivery; laid?: number; decor?: string[] }> = {
  'one light, the first': { stored: ['light'], d: delivery(0, 1, 0) },
  'a row of goods, every stage': { stored: times('light', 5), d: delivery(10, 5, 0) },
  'two rows, all there': { stored: times('plank', 9), d: delivery(10, 10, 10) },
  'two rows and a laid stone': { stored: times('stone', 9), d: delivery(9, 0, 0), laid: 120 },
  'a row and a piece of decor': {
    stored: times('light', 5),
    d: delivery(10, 10, 4),
    decor: ['telescope'],
  },
};

async function show(node: ReactNode) {
  root.render(
    <UiProvider
      ageMode="k"
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      {node}
    </UiProvider>,
  );
  for (let i = 0; i < 6; i += 1) await frame();
}
const inside = (a: DOMRect, b: DOMRect) =>
  a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;

describe.each(['960x600', '800x1280'] as const)("the Lighthouse's layout fit at %s", (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];
  const room = ROOM[viewport];

  it.each(Object.entries(CASES))('%s', async (_, { stored, d, laid, decor = [] }) => {
    await page.viewport(width, height);
    const { gameData } = content.store;
    await show(
      <div className="absolute bottom-24 left-4">
        <ArrivedThings
          stored={stored}
          laid={laid}
          decor={decor as DecorId[]}
          gameData={gameData}
          hidden={false}
          plan={<LighthousePlan delivery={d} members={members} gameData={gameData} />}
        />
      </div>,
    );
    const el = document.querySelector('[data-testid="arrived"]') as HTMLElement;
    const box = el.getBoundingClientRect();
    expect(box.height).toBeLessThanOrEqual(room.height);
    expect(box.right).toBeLessThanOrEqual(room.right);
    // No empty end: its widest row reaches from side to side.
    const rows = [...el.children].map((c) => c.getBoundingClientRect());
    const free = [
      Math.min(...rows.map((r) => r.left)) - box.left,
      box.right - Math.max(...rows.map((r) => r.right)),
    ] as const;
    expect(Math.abs(free[0] - free[1])).toBeLessThanOrEqual(4);
    for (const part of el.querySelectorAll('svg, [data-stage], [data-badge]'))
      expect(inside(part.getBoundingClientRect(), box), part.outerHTML.slice(0, 80)).toBe(true);

    // The tower is drawn whole, large enough to know, and in the middle of its dashed place.
    const place = (el.querySelector('[data-part="plan"]') as Element).getBoundingClientRect();
    const tower = inkBox(el.querySelector('[data-part="plan"] svg') as Element);
    if (!tower) throw new Error('no tower');
    expect(tower.bottom - tower.top).toBeGreaterThanOrEqual(40);
    expect(tower.top).toBeGreaterThanOrEqual(place.top);
    expect(tower.bottom).toBeLessThanOrEqual(place.bottom);
    expect(Math.abs(tower.left + tower.right - place.left - place.right) / 2).toBeLessThan(2);
    expect(Math.abs(tower.top + tower.bottom - place.top - place.bottom) / 2).toBeLessThan(2);

    // The makers stand beside all the materials, with their checks.
    const makers = (el.querySelector('[data-part="makers"]') as Element).getBoundingClientRect();
    for (const s of el.querySelectorAll('[data-arrived="lighthouse"] [data-stage] svg'))
      if (!s.hasAttribute('data-building'))
        expect(s.getBoundingClientRect().right).toBeLessThanOrEqual(makers.left);
  });

  it('the lit lamp, its words and its makers are whole in the smallest room', async () => {
    await page.viewport(width, height);
    const audio = { speaking: false, subscribe: () => () => {}, say: async () => {} };
    await show(
      // The room between the two rows of controls at 960 × 600.
      <div className="relative h-[390px] w-[600px]">
        <LighthouseReveal
          audio={audio as unknown as AudioManager}
          island={{ buildings: { lighthouse: { level: 1 } } } as unknown as IslandState}
          inventory={{ projectMakers: { lighthouse: ['child-1', 'child-2'] } }}
          members={members}
          cut={{ current: false }}
        />
      </div>,
    );
    await expect
      .poll(() => document.querySelector('[data-testid="lighthouse-reveal"]'), {
        timeout: HAMMER_MS + 2000,
      })
      .not.toBeNull();
    for (let i = 0; i < 20; i += 1) await frame();
    const veil = document.querySelector('[data-testid="lighthouse-reveal"]') as Element;
    const map = veil.getBoundingClientRect();
    const svg = veil.querySelector('svg[data-building]') as Element;
    const ink = inkBox(svg);
    if (!ink) throw new Error('no lamp');
    const frameOf = svg.getBoundingClientRect();
    // Not cut by its own picture, nor by the map.
    expect(ink.top).toBeGreaterThanOrEqual(frameOf.top);
    expect(ink.left).toBeGreaterThanOrEqual(frameOf.left);
    expect(ink.right).toBeLessThanOrEqual(frameOf.right);
    const words = veil.querySelector('.ni-bubble') as Element;
    for (const part of [svg, words, ...veil.querySelectorAll('[data-badge]')])
      expect(inside(part.getBoundingClientRect(), map)).toBe(true);
    // On one line, clear of the lamp above and the badges below.
    const line = words.getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(words.querySelector('.ni-bubble__text') as Element);
    expect(new Set([...text.getClientRects()].map((r) => r.top)).size).toBe(1);
    expect(line.top).toBeGreaterThanOrEqual(frameOf.bottom + 4);
    for (const badge of veil.querySelectorAll('[data-badge]'))
      expect(badge.getBoundingClientRect().top).toBeGreaterThanOrEqual(line.bottom + 4);
  });
});
