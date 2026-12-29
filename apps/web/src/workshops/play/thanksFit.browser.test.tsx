// The friend's thanks in the summary's top row (#365), in Chromium at the supported viewports, with
// the words shown (grade 1 up) and with the speaker (kindergarten): for every resident and what
// they may say, on the pier and in a themed workshop (the dock), the row keeps its height, so the
// summary under it has the room it had; the friend is drawn whole; and the friend, their bubble,
// Home and the pier's sun never meet. The last test reads the painted pixels: the bubble's tail
// stays clear of every friend, whose arms, wings and shells differ.
//
// Named "layout fit" so that `stories (fit K)` runs it (ci.yml FIT_K).
// `VITE_FIT_SHOTS=thanks` saves a picture of the longest line at each size beside this file.

import type { NarrationKey, ResidentDef } from '@number-island/shared';
import { HomeButton, planLine, UiProvider } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { deliveryOf } from '../practice-pier/delivery';
import { PierParade } from '../practice-pier/PierParade';
import {
  content,
  frame,
  root,
  SHOTS,
  SLACK_PX,
  setupFitHarness,
} from '../practice-pier/pierFitHarness';
import { dockGround } from '../ten-boat-dock/DockScene';
import { PlayFrame } from './PlayScreen';
import { FriendThanks } from './thanks';

setupFitHarness();

const box = (selector: string) => {
  const el = document.querySelector(selector);
  if (!el) throw new Error(`nothing at ${selector}`);
  return el.getBoundingClientRect();
};
const meet = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

async function summary(
  mode: 'k' | 'g1-up',
  pier: boolean,
  friend?: ResidentDef,
  say?: NarrationKey,
) {
  root.render(
    <UiProvider
      ageMode={mode}
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayFrame
        testId="pier-summary"
        shore="full"
        ground={pier ? undefined : dockGround}
        top={
          <>
            <HomeButton onPress={() => {}} />
            {friend && say && <FriendThanks friend={friend} say={say} pier={pier} />}
          </>
        }
      >
        <div className="flex h-full items-center justify-center">
          <PierParade
            friend={friend}
            delivery={deliveryOf({ reason: 'complete', materials: { plank: 8 } }, [])}
            decorArt={[]}
            products={content.store.gameData.materials}
            done={8}
            total={8}
          />
        </div>
      </PlayFrame>
    </UiProvider>,
  );
  for (let i = 0; i < 3; i += 1) await frame();
}

describe.each(
  ['960x600', '1280x800', '1440x900', '800x1280', '768x1024'].flatMap((viewport) => [
    { viewport, place: 'pier' },
    { viewport, place: 'dock' },
  ]),
)("the friend's thanks layout fit at $viewport, $place", ({ viewport, place }) => {
  const pier = place === 'pier';
  it('every friend and every line: the row keeps its height and nothing meets', async () => {
    const [width, height] = viewport.split('x').map(Number) as [number, number];
    await page.viewport(width, height);
    const failing: string[] = [];
    let longest = { px: 0, id: '' };
    for (const mode of ['k', 'g1-up'] as const) {
      await summary(mode, pier);
      const mat = box('[data-testid="pier-stage"]').toJSON();
      for (const friend of content.store.gameData.residents)
        for (const say of [`res.${friend.id}.thanks`, 'req.thanks']) {
          await summary(mode, pier, friend, say);
          const what = `${friend.id}, ${say}, ${mode}`;
          const bubble = box('[data-testid="friend-thanks"] .ni-bubble');
          // On the pier the written words stand alone; its parade shows the friend.
          const alone = pier && mode === 'g1-up';
          const picture = alone ? null : box('[data-testid="friend-thanks"] [role="img"] svg');
          const header = box('header');
          if (JSON.stringify(box('[data-testid="pier-stage"]')) !== JSON.stringify(mat))
            failing.push(`${what}: the summary moved`);
          for (const [name, r] of Object.entries({ bubble, ...(picture && { picture }) }))
            if (r.top < header.top - SLACK_PX || r.bottom > header.bottom + SLACK_PX)
              failing.push(`${what}: ${name} leaves the row (${r.top}–${r.bottom})`);
          const home = box('header button');
          if (meet(bubble, home)) failing.push(`${what}: the bubble covers Home`);
          if (picture && meet(bubble, picture))
            failing.push(`${what}: the bubble covers the friend`);
          if (picture && meet(picture, home)) failing.push(`${what}: the friend covers Home`);
          if (pier && meet(bubble, box('[data-testid="pier-summary"] > svg:last-child')))
            failing.push(`${what}: the bubble is under the sun`);
          if (Math.min(bubble.width, bubble.height) < 64) failing.push(`${what}: small target`);
          if (document.documentElement.scrollWidth > width) failing.push(`${what}: too wide`);
          if (mode === 'g1-up' && bubble.width > longest.px)
            longest = { px: bubble.width, id: friend.id };
        }
      if (SHOTS.includes('thanks')) {
        const friend = content.store.gameData.residents.find((r) => r.id === (longest.id || 'nib'));
        await summary(mode, pier, friend, `res.${friend?.id}.thanks`);
        await page.screenshot({ path: `__screenshots__/thanks-${viewport}-${place}-${mode}.png` });
      }
    }
    expect(failing).toEqual([]);
  });
});

/** What is painted now (anything but the white ground), asked by CSS px. */
async function painted() {
  await frame();
  const shot = await page.screenshot({ base64: true, save: false });
  const png = await (await fetch(`data:image/png;base64,${shot}`)).blob();
  const image = await createImageBitmap(png);
  // Vitest shrinks a page larger than its window; one picture pixel must be one CSS px here.
  expect([image.width, image.height]).toEqual([window.innerWidth, window.innerHeight]);
  const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
  if (!canvas) throw new Error('no canvas');
  canvas.drawImage(image, 0, 0);
  const { data, width } = canvas.getImageData(0, 0, image.width, image.height);
  return (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return Math.min(data[i] ?? 255, data[i + 1] ?? 255, data[i + 2] ?? 255) < 235;
  };
}

/** px between each friend's furthest reach and the tip of the bubble's tail, side to side. */
async function tailGaps(mode: 'k' | 'g1-up', friends: readonly ResidentDef[]) {
  root.render(
    <UiProvider
      ageMode={mode}
      reducedMotion={false}
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <div className="grid h-[720px] grid-cols-3 content-start gap-x-6 gap-y-9 bg-white p-6">
        {friends.map((friend) => (
          <FriendThanks key={friend.id} friend={friend} say="req.thanks" pier={false} />
        ))}
      </div>
    </UiProvider>,
  );
  for (let i = 0; i < 3; i += 1) await frame();
  const rows = [...document.querySelectorAll<HTMLElement>('[data-testid="friend-thanks"]')];
  const show = (what: 'friend' | 'bubble') => {
    for (const row of rows) {
      const [friend, bubble] = [...row.children] as HTMLElement[];
      if (!friend || !bubble) throw new Error('no friend beside the bubble');
      friend.style.visibility = what === 'friend' ? 'visible' : 'hidden';
      bubble.style.visibility = what === 'bubble' ? 'visible' : 'hidden';
    }
  };
  show('bubble');
  const tailAt = await painted();
  // The friends cheer: held at eight moments, as they are at rest and through their loops.
  show('friend');
  const loops = document.getAnimations();
  expect(loops.length).toBeGreaterThan(0);
  const friendAt: Awaited<ReturnType<typeof painted>>[] = [];
  for (let ms = 0; ms < 2400; ms += 300) {
    for (const loop of loops) {
      loop.pause();
      loop.currentTime = ms;
    }
    friendAt.push(await painted());
  }
  return rows.map((row) => {
    const r = row.getBoundingClientRect();
    const [left, top] = [Math.floor(r.left), Math.floor(r.top)];
    const bubble = Math.floor((row.children[1] as HTMLElement).getBoundingClientRect().left);
    let friend = left;
    let tail = bubble;
    for (let y = top - 12; y < r.bottom + 12; y += 1)
      for (let x = left; x < bubble; x += 1) {
        if (friendAt.some((at) => at(x, y))) friend = Math.max(friend, x + 1);
        if (tailAt(x, y)) tail = Math.min(tail, x);
      }
    return { id: row.dataset.resident, gap: tail - friend, tail: bubble - tail };
  });
}

describe.each(['k', 'g1-up'] as const)("the friend's thanks layout fit, painted, %s", (mode) => {
  it('the tail stays at least 4 px clear of every friend', async () => {
    await page.viewport(1280, 720);
    const residents = content.store.gameData.residents;
    const gaps: Awaited<ReturnType<typeof tailGaps>> = [];
    for (let i = 0; i < residents.length; i += 15)
      gaps.push(...(await tailGaps(mode, residents.slice(i, i + 15))));
    expect(gaps).toHaveLength(residents.length);
    // A tail was seen beside every bubble.
    expect(gaps.filter((g) => g.tail < 20)).toEqual([]);
    expect(gaps.filter((g) => g.gap < 4)).toEqual([]);
  });
});
