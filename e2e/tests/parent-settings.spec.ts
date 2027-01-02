import { expect, type Page, test } from '@playwright/test';
import { seedLocalChild } from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';
import { expectNoAxeViolations } from '../support/axe';
import { giveStubToken, openStubbedParentArea, stubParentServer } from '../support/parentGateStub';
import { expectTargets } from '../support/targets';

// #296 (06 §3 Settings): whose settings are in view is told at every scroll position, also with a
// virtual keyboard's height taken off and at 200% text; the jumps put focus on their heading; a
// switch of child keeps the place; and a save on this device, a sync that is waiting and a
// finished one are told apart. The children are local to this browser, the PIN check is stubbed
// (no pairing), and `/api/sync` answers only when the test lets it.

const ADA = { id: '019c0000-0000-7000-8000-000000296e01', name: 'Ada', grade: 'K' as const };
const BEN = { id: '019c0000-0000-7000-8000-000000296e02', name: 'Ben', grade: '2' as const };
const LONG = {
  id: '019c0000-0000-7000-8000-000000296e03',
  name: 'Maximiliana-Josephine Quillfeather',
  grade: '1' as const,
};

/** Opens Settings for three children. `server.up` decides whether `/api/sync` answers. */
async function openSettings(page: Page) {
  const server = { up: true };
  await quietNarration(page);
  await stubParentServer(page);
  await page.route('**/api/sync', async (route) => {
    if (!server.up) return route.abort('internetdisconnected');
    const body = route.request().postDataJSON();
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        accepted: body.events.map((e: { id: string }) => e.id),
        rejected: [],
        clamped: [],
        events: [],
        cursor: '1',
        more: false,
        settings: body.settings,
        profiles: body.profiles,
      }),
    });
  });
  await seedLocalChild(page, ADA, BEN, LONG);
  await giveStubToken(page);
  await openStubbedParentArea(page);
  await page.getByRole('link', { name: 'Settings', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'For Ada' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Placement' })).toBeVisible();
  return server;
}

const picker = (page: Page) => page.getByLabel('Child: whose settings');

/** Goes to a part of the page, through the "Go to" list where the links are not in the row. */
async function jump(page: Page, name: string): Promise<void> {
  const go = page.getByRole('button', { name: 'Go to', exact: true });
  if (await go.isVisible()) await go.click();
  await page
    .getByRole('navigation', { name: 'Parts of Settings' })
    .getByRole('link', { name, exact: true })
    .click();
}

/** The window's place for the row's lower edge and for what has focus. */
const edges = (page: Page) =>
  page.evaluate(() => {
    const row = document.querySelector('[data-testid="scope-row"]')?.getBoundingClientRect();
    const focus = document.activeElement?.getBoundingClientRect();
    if (!row || !focus) throw new Error('no scope row');
    return { top: row.top, row: row.bottom, focus: focus.top, end: focus.bottom, h: innerHeight };
  });

/** The row stands at the top of the window and names `part`; what has focus is clear of it. */
async function expectScope(page: Page, part: string): Promise<void> {
  const scope = page.getByTestId('scope');
  await expect(scope).toHaveText(part);
  const cut = await scope.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(cut, `${part}: drawn in full`).toBeLessThanOrEqual(0);
  await expect
    .poll(async () => {
      const e = await edges(page);
      return e.top === 0 && e.focus >= e.row && e.focus < e.h;
    }, `${part}: focus is below the row and in the window`)
    .toBe(true);
}

test('change audio, go to the family, switch children and return, while the sync is interrupted', async ({
  page,
}) => {
  const server = await openSettings(page);
  const line = page.getByTestId('save-line');

  // Audio, with the server gone: saved here, and not taken for sent.
  server.up = false;
  await jump(page, 'Sound');
  await expect(page.getByRole('heading', { name: 'Sound' })).toBeFocused();
  await expectScope(page, 'For the family');
  await page.getByRole('slider', { name: 'Music volume' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(line).toHaveText('Saved on this device: music volume. Not sent yet, will retry.');
  const music = await page.getByRole('slider', { name: 'Music volume' }).inputValue();

  // The family's heading, then another child from there: the page stays, and focus on the picker.
  await jump(page, 'Family');
  const family = page.getByRole('heading', { name: 'For the family' });
  await expect(family).toBeFocused();
  await expectScope(page, 'For the family');
  const at = async () => (await family.boundingBox())?.y ?? Number.NaN;
  const before = await at();
  await picker(page).focus();
  await picker(page).selectOption('Ben');
  await expect(page.getByRole('heading', { name: 'For Ben' })).toBeAttached();
  await expect(page.getByRole('heading', { name: 'Placement' })).toBeAttached();
  await expect.poll(async () => Math.abs((await at()) - before)).toBeLessThanOrEqual(1);
  await expect(picker(page)).toBeFocused();
  await expect(page.getByTestId('scope')).toHaveText('For the family');

  // Ben's own setting names Ben; Ada's keeps its value.
  await jump(page, 'Play time');
  await expect(page.getByRole('heading', { name: 'Play time' })).toBeFocused();
  await expectScope(page, 'For');
  await expect(picker(page).locator('option:checked')).toHaveText('Ben');
  const session = page.getByLabel('Session length');
  const bens = await session.inputValue();
  await session.selectOption('25');
  await expect(line).toHaveText(
    'Saved on this device: session length for Ben. Not sent yet, will retry.',
  );
  await picker(page).selectOption('Ada');
  await expect(page.getByRole('heading', { name: 'For Ada' })).toBeAttached();
  await expect(session).not.toHaveValue('25');
  expect(bens).not.toBe('25');

  // The server is back. The browser says so, and both changes go.
  server.up = true;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(line).toHaveText(
    'Saved on this device: session length for Ben. Sent to the island server.',
  );
  await picker(page).selectOption('Ben');
  await expect(session).toHaveValue('25');
  await expect(page.getByRole('slider', { name: 'Music volume' })).toHaveValue(music);
});

// 1280 × 450: a tablet with a virtual keyboard open. 640 × 400: 200% zoom. 390 × 844: a phone, also
// with its text at twice the size.
for (const size of [
  { width: 1280, height: 450, text: '100%' },
  { width: 640, height: 400, text: '100%' },
  { width: 390, height: 844, text: '100%' },
  { width: 390, height: 844, text: '200%' },
]) {
  test(`the scope row at ${size.width} × ${size.height}, text ${size.text}: every jump, the border, every control`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await openSettings(page);
    await page.evaluate((text) => {
      document.documentElement.style.fontSize = text;
    }, size.text);
    await picker(page).selectOption(LONG.name);
    await expect(page.getByRole('heading', { name: `For ${LONG.name}` })).toBeAttached();

    for (const [name, part] of [
      ['Play time', 'For'],
      ['Moving pieces', 'For'],
      ['Placement', 'For'],
      ['Family', 'For the family'],
      ['Sound', 'For the family'],
    ] as const) {
      await jump(page, name);
      await expectScope(page, part);
      await expect(page.locator('h2:focus, h3:focus')).toHaveText(
        name === 'Family' ? 'For the family' : name,
      );
    }
    const { row } = await edges(page);
    expect(row, 'the row leaves the page its room').toBeLessThanOrEqual(size.height / 4);

    // The rule: the part whose card stands at the row's lower edge.
    for (const [past, part] of [
      [-1, 'For'],
      [1, 'For the family'],
    ] as const) {
      await page.evaluate((past) => {
        const top = (q: string) => document.querySelector(q)?.getBoundingClientRect();
        const card = top('[data-part="family"]')?.top ?? 0;
        window.scrollBy(
          0,
          Math.round(card - (top('[data-testid="scope-row"]')?.bottom ?? 0)) + past,
        );
      }, past);
      await expect(page.getByTestId('scope')).toHaveText(part);
    }

    // Backwards through every control with the keyboard: the row covers none.
    await jump(page, 'Sound');
    await page.locator('main :is(button, a, select, input)').last().focus();
    for (let i = 0; i < 60; i++) {
      const inRow = await page.evaluate(() =>
        Boolean(document.activeElement?.closest('[data-testid="scope-row"], header')),
      );
      if (inRow) break;
      await expect
        .poll(async () => {
          const e = await edges(page);
          return e.focus - e.row;
        })
        .toBeGreaterThanOrEqual(0);
      await page.keyboard.press('Shift+Tab');
    }
    await expect(page.locator('[data-testid="scope-row"] :focus')).toHaveCount(1);

    // At the top the row lies over nothing, so every two hit boxes can be compared.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => (await edges(page)).top).toBeGreaterThan(0);
    await expectTargets(page, 'Settings');
    await expectNoAxeViolations(page, 'Settings with its scope row');
  });
}

test('the "Go to" list closes with Escape, and focus goes back to its button', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 });
  await openSettings(page);
  const go = page.getByRole('button', { name: 'Go to', exact: true });
  const list = page.getByRole('navigation', { name: 'Parts of Settings' });
  await go.click();
  await expect(list).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(go).toBeFocused();
});
