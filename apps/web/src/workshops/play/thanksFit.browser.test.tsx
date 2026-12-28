// The friend's thanks in the summary's top row (#365), in Chromium at the supported viewports, with
// the words shown (grade 1 up) and with the speaker (kindergarten): for every resident and what
// they may say, on the pier and in a themed workshop (the dock), the row keeps its height, so the
// summary under it has the room it had; the friend is drawn whole; and the friend, their bubble,
// Home and the pier's sun never meet.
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
