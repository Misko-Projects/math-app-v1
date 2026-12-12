import { expect, type Locator, type Page, test } from '@playwright/test';
import { localEvents, seedLocalChild } from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';

// The Character Creator (05 §9, §10 step 2; 06 §2; issue #19), tap only: a first-run child makes a
// character from scratch; a child changes one thing and leaves (nothing written); the dice and
// undo; a buddy; a locked item; an abandoned visit; and the fit at both tablet viewports. The child
// is local to this browser (no pairing, no sync). Nothing here asserts elapsed real time: the
// doll's answer to a tap is checked in animation frames.

const NEW_CHILD = {
  id: '019c0000-0000-7000-8000-00000000c7e1',
  name: 'Noor',
  grade: 'K' as const,
  avatarMade: false,
};
const CHILD = {
  id: '019c0000-0000-7000-8000-00000000c7e2',
  name: 'Theo',
  grade: '2' as const,
  look: { skinTone: 's09', hairColor: 'black' },
};

const K_CHILD = {
  id: '019c0000-0000-7000-8000-00000000c7e3',
  name: 'Kit',
  grade: 'K' as const,
};
// Kindergarten mode draws bigger keys (Home, Done): it must fit as well as grade 2 mode.
const VIEWPORTS = [
  { width: 960, height: 600, tile: 80, child: CHILD },
  { width: 960, height: 600, tile: 80, child: K_CHILD },
  { width: 1280, height: 800, tile: 96, child: CHILD },
  { width: 800, height: 1280, tile: 80, child: CHILD },
];

interface StoredProfile {
  avatar: Record<string, unknown>;
  avatarMade?: boolean;
  updatedAt: number;
}

async function profile(page: Page, id: string): Promise<StoredProfile> {
  return page.evaluate(
    (childId) =>
      new Promise<StoredProfile>((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const get = open.result.transaction('profiles').objectStore('profiles').get(childId);
          get.onsuccess = () => {
            open.result.close();
            resolve(get.result as StoredProfile);
          };
        };
      }),
    id,
  );
}

async function openChild(page: Page, name: string) {
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name, exact: true }).click();
}

const creator = (page: Page) => page.getByTestId('creator');
const tab = (page: Page, name: string) => creator(page).getByRole('tab', { name, exact: true });
/** An option tile by its spoken name (exact; a RegExp for a locked one, whose name says more). */
const option = (page: Page, tile: string | RegExp, group: string) =>
  creator(page)
    .getByRole('radiogroup', { name: group, exact: true })
    .getByRole('radio', typeof tile === 'string' ? { name: tile, exact: true } : { name: tile });
const look = async (page: Page) =>
  JSON.parse((await page.getByTestId('creator-doll').getAttribute('data-look')) ?? '{}') as Record<
    string,
    unknown
  >;

async function pick(page: Page, tabName: string, group: string, name: string, chip?: string) {
  await tab(page, tabName).click();
  if (chip) await creator(page).getByRole('button', { name: chip, exact: true }).click();
  await option(page, name, group).click();
}

test('a first-run child makes a character from scratch, by taps only', async ({ page }) => {
  await quietNarration(page);
  await seedLocalChild(page, NEW_CHILD);
  await openChild(page, NEW_CHILD.name);
  // After the guide (already chosen): the creator, once, with no way out but Done.
  await expect(creator(page)).toBeVisible();
  await expect(creator(page).getByRole('button', { name: 'Go home' })).toHaveCount(0);

  await pick(page, 'You', 'Skin', 'Skin 11');
  await pick(page, 'You', 'Face', 'Heart face');
  await pick(page, 'Hair', 'Hair style', 'Braids', 'Hair style');
  await pick(page, 'Hair', 'Hair color', 'Dark brown', 'Hair color');
  await pick(page, 'Eyes', 'Eye color', 'Hazel');
  await pick(page, 'Glasses and freckles', 'Glasses', 'Round glasses');
  await pick(page, 'Clothes', 'Tops', 'Hoodie', 'Tops');
  await pick(page, 'Clothes', 'Top color', 'Leaf green', 'Tops');
  await pick(page, 'Clothes', 'Bottoms', 'Skirt', 'Bottoms');
  await pick(page, 'Clothes', 'Shoe color', 'Navy', 'Shoes');
  await pick(page, 'Hats and more', 'Hats', 'Beanie');
  await tab(page, 'Your buddy').click();
  await creator(page)
    .getByRole('radiogroup', { name: 'Pick a buddy' })
    .getByRole('radio')
    .nth(3)
    .click();

  const chosen = await look(page);
  expect(chosen).toMatchObject({
    skinTone: 's11',
    faceShape: 'heart',
    hairStyle: 'braids',
    hairColor: 'dark-brown',
    eyeColor: 'hazel',
    glasses: 'round',
    top: 'hoodie',
    topColor: 'leaf',
    bottom: 'skirt',
    shoesColor: 'navy',
    hat: 'beanie',
  });
  await creator(page).getByRole('button', { name: 'Done!' }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  const saved = await profile(page, NEW_CHILD.id);
  expect(saved.avatarMade).toBe(true);
  expect(saved.avatar).toMatchObject(chosen);
  const updates = (await localEvents(page)).filter((e) => e.type === 'avatar.updated');
  expect(updates).toHaveLength(1);
  expect(updates[0]?.payload).toMatchObject({ source: 'creator', avatar: chosen });
  // The buddy stands by the doll on the picker card.
  await page.getByRole('button', { name: 'All done' }).click();
  await page.goto('/');
  await page.getByTestId('tap-to-start').click();
  await expect(
    page.getByRole('button', { name: NEW_CHILD.name, exact: true }).getByTestId('card-buddy'),
  ).toHaveAttribute('data-buddy', String(chosen.buddy));
});

test('change one thing and leave: Home and a reload write nothing; Done writes one event', async ({
  page,
}) => {
  await quietNarration(page);
  await seedLocalChild(page, CHILD);
  await openChild(page, CHILD.name);
  await expect(page.getByTestId('child-home')).toBeVisible();
  const before = await profile(page, CHILD.id);
  const way = page.getByTestId('island-change-look');
  // The pair: the child and their buddy, both of whom open the look (#25).
  await expect(way).toHaveAccessibleName(new RegExp(`^You and your buddy, ${CHILD.name} and \\w+`));
  await expect(way.getByTestId('dress-up-badge')).toBeVisible();

  // Home: nothing written.
  await way.click();
  await pick(page, 'Hair', 'Hair style', 'Afro', 'Hair style');
  await creator(page).getByRole('button', { name: 'Go home' }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  expect(await profile(page, CHILD.id)).toEqual(before);

  // An abandoned visit (a reload): nothing written.
  await way.click();
  await pick(page, 'Hair', 'Hair style', 'Locs', 'Hair style');
  await page.reload();
  await expect(page.getByTestId('tap-to-start')).toBeVisible();
  expect(await profile(page, CHILD.id)).toEqual(before);
  expect((await localEvents(page)).filter((e) => e.type === 'avatar.updated')).toHaveLength(0);

  // Done with the change: the profile and one event.
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await page.getByTestId('island-change-look').click();
  await pick(page, 'Hair', 'Hair style', 'Locs', 'Hair style');
  await creator(page).getByRole('button', { name: 'Done!' }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  expect((await profile(page, CHILD.id)).avatar.hairStyle).toBe('locs');
  expect((await localEvents(page)).filter((e) => e.type === 'avatar.updated')).toHaveLength(1);
});

test('the dice keep who the child is; undo brings back the look before; locked stays shut', async ({
  page,
}) => {
  await quietNarration(page);
  await seedLocalChild(page, CHILD);
  await openChild(page, CHILD.name);
  await page.getByTestId('island-change-look').click();
  const start = await look(page);
  const undo = page.getByTestId('creator-undo');
  await expect(undo).toBeDisabled();

  for (let i = 0; i < 4; i += 1) {
    await page.getByTestId('creator-dice').click();
    const rolled = await look(page);
    expect(rolled.skinTone).toBe(start.skinTone);
    expect(rolled.faceShape).toBe(start.faceShape);
    expect(rolled.buddy).toBe(start.buddy);
    expect(['hat-captain', 'hat-flower-crown', 'hat-festival']).not.toContain(rolled.hat);
  }
  for (let i = 0; i < 4; i += 1) await undo.click();
  expect(await look(page)).toEqual(start);
  await expect(undo).toBeDisabled();

  // A locked hat is never chosen: it says what earns it and the doll keeps its look.
  await tab(page, 'Hats and more').click();
  const captain = option(page, /^Captain hat/, 'Hats');
  await expect(captain).toHaveAttribute('aria-disabled', 'true');
  await captain.click({ force: true });
  await expect(captain).toHaveAttribute('aria-checked', 'false');
  expect(await look(page)).toEqual(start);

  // A hat over a bow: the bow stays chosen and the picture note says where it went.
  await option(page, 'Bow', 'Extras').click();
  await option(page, 'Cap', 'Hats').click();
  await expect(page.getByTestId('creator-hidden')).toBeVisible();
  await expect(option(page, 'Bow', 'Extras')).toHaveAttribute('aria-checked', 'true');
});

for (const vp of VIEWPORTS) {
  test(`fits at ${vp.width}×${vp.height} (grade ${vp.child.grade}): every page, ${vp.tile} px tiles, 12 px apart, no scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await quietNarration(page);
    await seedLocalChild(page, vp.child);
    await openChild(page, vp.child.name);
    await page.getByTestId('island-change-look').click();
    const doll = await page
      .getByTestId('creator-doll')
      .locator('svg.ni-creator__doll-art g[data-avatar-tier]')
      .boundingBox();
    expect(doll?.height ?? 0).toBeGreaterThanOrEqual(240);

    const tabs = creator(page).getByRole('tab');
    for (let t = 0; t < (await tabs.count()); t += 1) {
      await tabs.nth(t).click();
      const chips = creator(page).locator('[data-page-chip]');
      const pages = Math.max(1, await chips.count());
      for (let c = 0; c < pages; c += 1) {
        if ((await chips.count()) > 0) await chips.nth(c).click();
        await checkFit(page, vp);
      }
    }
  });
}

async function checkFit(page: Page, vp: (typeof VIEWPORTS)[number]) {
  // Polled: a tap re-renders the page in a deferred pass, so measure once the layout has settled.
  const measure = () =>
    creator(page).evaluate((root, size) => {
      const r = (el: Element) => el.getBoundingClientRect();
      const targets = Array.from(
        root.querySelectorAll('[role="tab"], [role="radio"], [role="checkbox"], [data-page-chip]'),
      );
      const small = targets
        .map((el) => r(el))
        .filter((b) => Math.min(b.width, b.height) < size - 0.5).length;
      // Neighbours in a row are at least 12 px apart.
      const rows = new Map<number, DOMRect[]>();
      for (const el of Array.from(root.querySelectorAll('.ni-creator__grid > *'))) {
        const b = r(el);
        rows.set(Math.round(b.top), [...(rows.get(Math.round(b.top)) ?? []), b]);
      }
      let tight = 0;
      for (const row of rows.values()) {
        row.sort((a, b) => a.left - b.left);
        for (let i = 1; i < row.length; i += 1) {
          if ((row[i] as DOMRect).left - (row[i - 1] as DOMRect).right < 11.5) tight += 1;
        }
      }
      const outside = Array.from(root.querySelectorAll('button, [role="img"]')).filter((el) => {
        const b = r(el);
        // Every control stays inside with the screen's margin (8 px), Done and Home included.
        return b.right > innerWidth - 8 || b.bottom > innerHeight - 4 || b.left < 8 || b.top < 4;
      }).length;
      return {
        small,
        tight,
        outside,
        scroll: document.documentElement.scrollHeight - innerHeight,
        // The felt board ends inside the screen with the same margin below as at its side (12 px).
        board: (() => {
          const b = root.querySelector('.ni-creator__board')?.getBoundingClientRect();
          return b
            ? Math.max(
                0,
                Math.ceil(b.bottom - (innerHeight - 12)),
                Math.ceil(b.right - (innerWidth - 12)),
              )
            : 0;
        })(),
      };
    }, vp.tile);
  await expect.poll(measure).toEqual({ small: 0, tight: 0, outside: 0, scroll: 0, board: 0 });
}

test('a tap answers at once: the doll shows a top colour within one frame', async ({ page }) => {
  await quietNarration(page);
  await seedLocalChild(page, CHILD);
  await openChild(page, CHILD.name);
  await page.getByTestId('island-change-look').click();
  await tab(page, 'Clothes').click();
  // The worst case (look check): a top colour redraws all twelve style tiles.
  const coral: Locator = option(page, 'Coral', 'Top color');
  const frames = await coral.evaluate(
    (el) =>
      new Promise<number>((resolve) => {
        const doll = document.querySelector('[data-testid="creator-doll"]') as HTMLElement;
        (el as HTMLElement).click();
        let n = 0;
        const tick = () => {
          n += 1;
          if (
            (JSON.parse(doll.dataset.look ?? '{}') as { topColor?: string }).topColor === 'coral'
          ) {
            resolve(n);
          } else if (n < 10) requestAnimationFrame(tick);
          else resolve(n);
        };
        requestAnimationFrame(tick);
      }),
  );
  expect(frames).toBe(1);
});
