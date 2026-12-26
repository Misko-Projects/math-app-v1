import { expect, type Page, test } from '@playwright/test';
import { localEvents, seedEvents, seedLocalChild, seedLocalEvents } from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';
import { recordSpeech } from '../fixtures/recordSpeech';
import { giveStubToken, openStubbedParentArea, stubParentServer } from '../support/parentGateStub';

const ada = { id: '019c0000-0000-7000-8000-000000271a11', name: 'Ada', grade: 'K' as const };
const ben = { id: '019c0000-0000-7000-8000-000000271b22', name: 'Ben', grade: '1' as const };
const finish = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event('finish-speech')));
const caption = (page: Page) => page.locator('.ni-narration:not(:empty)');

async function pick(page: Page, name: string) {
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name, exact: true }).click();
}

async function fit(page: Page) {
  const stage = page.getByTestId('pier-stage');
  const check = stage.getByRole('button', { name: 'Check' });
  await expect(check).toBeInViewport({ ratio: 1 });
  const size = page.viewportSize();
  const mat = await stage.boundingBox();
  if (!size || !mat) throw new Error('Missing viewport or play area');
  expect(mat.width * mat.height).toBeGreaterThanOrEqual(size.width * size.height * 0.6);
  await expect(caption(page)).toBeInViewport({ ratio: 1 });
  const button = await check.boundingBox();
  const line = await caption(page).boundingBox();
  if (!line || !button) throw new Error('Missing caption or Check');
  expect(button.y + button.height).toBeLessThan(line.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
}

test('child settings survive reload and follow replay and a long hint with local speech', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await quietNarration(page);
  const said = await recordSpeech(page, true);
  await stubParentServer(page);
  await seedLocalChild(page, ada, ben);
  await giveStubToken(page);
  await openStubbedParentArea(page);
  await page.getByRole('link', { name: 'Settings', exact: true }).first().click();
  const toggle = page.getByRole('switch', { name: 'Narration captions' });
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: 'Say numbers when tapped' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await page.getByText(ben.name, { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'For Ben' })).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');

  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('ni.dev', '1'));
  const play = async (name: string) => {
    await pick(page, name);
    await expect(page.locator('[data-request]').first()).toBeVisible();
    await page.locator('[data-request] + .ni-card__speaker button').first().click();
    await expect.poll(async () => (await said()).at(-1)).toMatch(/make|help|work|sort|build/i);
    if (name === ada.name) await expect(caption(page)).toBeVisible();
    else await expect(caption(page)).toHaveCount(0);
    await page.getByRole('link', { name: 'Content browser (dev)' }).click();
    await page.getByRole('button', { name: /^MON\.01 / }).click();
    await expect(page.locator('.ni-widget[data-registered="true"]')).toBeVisible();
    await expect.poll(async () => (await said()).at(-1)).toBe('How much is this coin worth?');
  };

  const prompt = 'How much is this coin worth?';
  await play(ada.name);
  await expect(caption(page)).toHaveText(prompt);
  await expect(caption(page)).toHaveAttribute('aria-hidden', 'true');
  await finish(page);
  await expect(caption(page)).toHaveCount(0);
  await page.context().setOffline(true);
  await page.getByRole('button', { name: prompt }).click();
  await expect(caption(page)).toHaveText(prompt);
  await page.getByRole('button', { name: 'Help me' }).click();
  await expect(caption(page)).toHaveText(/A bigger coin.*nickel\./);
  await fit(page);
  for (const [width, height] of [
    [800, 1280],
    [960, 600],
  ] as const) {
    await page.setViewportSize({ width, height });
    await fit(page);
  }
  await finish(page);
  await expect(caption(page)).toHaveCount(0);
  await page.context().setOffline(false);
  await page.goto('/');
  await play(ben.name);
  await expect(page.getByRole('banner').locator('.ni-bubble__text')).toHaveText(prompt);
  await expect(page.locator('[data-captioned], .ni-narration')).toHaveCount(0);
});

test('guide heading captions the question and a listen-and-type number stays in speech', async ({
  page,
}) => {
  await quietNarration(page);
  const said = await recordSpeech(page, true);
  await seedLocalChild(page, { ...ben, guide: null });
  await page.evaluate(() => localStorage.setItem('ni.dev', '1'));
  await pick(page, ben.name);
  const chooser = page.getByTestId('guide-chooser');
  await expect(chooser.getByRole('heading')).toHaveAttribute('data-captioned', '');
  await expect(caption(page)).toHaveCount(0);
  await chooser.getByRole('button', { name: 'Shelly, the turtle' }).click();
  await chooser.getByRole('button', { name: "Let's go!" }).click();
  await page.getByRole('link', { name: 'Content browser (dev)' }).click();
  const skill = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: /^PV\.05 / }) });
  await skill.getByRole('button', { name: /^t3 / }).click();
  const hear = page.getByRole('button', { name: 'Hear the number' });
  await expect(hear).toBeEnabled();
  await expect.poll(async () => (await said()).at(-1)).toMatch(/Listen to the number/);
  await finish(page);
  const count = (await said()).length;
  await hear.click();
  await expect.poll(async () => (await said()).length).toBeGreaterThan(count);
  expect((await said()).at(-1)).toMatch(/hundred/);
  // Inspect while the stimulus plays. Retrying until it ends could mask a leaked answer.
  expect(await page.locator('[data-captioned], .ni-narration').count()).toBe(0);
});

test('a sunset recap stays clear of the goodbye and its controls', async ({ page }) => {
  await page.clock.install();
  await quietNarration(page);
  await recordSpeech(page, true);
  await seedLocalChild(page, ben);
  await pick(page, ben.name);
  await expect(page.locator('[data-request]').first()).toBeVisible();
  await expect(page.getByTestId('island-line').locator('[data-captioned]')).toBeVisible();
  await finish(page);
  const session = (await localEvents(page)).find((e) => e.type === 'session.started');
  if (!session) throw new Error('Missing session');
  await seedEvents(
    page,
    [
      {
        type: 'material.produced',
        childId: ben.id,
        ts: session.ts + 100,
        payload: {
          sessionId: session.payload.sessionId,
          requestId: 'test-request',
          workshopId: 'practice-pier',
          materials: { plank: 12, stone: 4 },
        },
      },
    ],
    'e2e-seed',
  );
  await page.clock.fastForward(Number(session.payload.budgetMinutes) * 60_000);
  await expect(page.getByTestId('recap-made')).toBeVisible();
  await expect(caption(page)).toHaveText(/12/);
  await expect(page.getByTestId('sunset').locator('[data-captioned]')).toHaveText(/Great playing!/);
  await expect(caption(page)).not.toContainText('Great playing!');
  for (const [width, height] of [
    [1280, 800],
    [960, 600],
  ] as const) {
    await page.setViewportSize({ width, height });
    const line = await caption(page).boundingBox();
    const okay = await page.getByRole('button', { name: 'Okay!' }).boundingBox();
    if (!line || !okay) throw new Error('Missing caption or Okay');
    expect(line.y + line.height).toBeLessThan(okay.y);
    await expect(caption(page)).toBeInViewport({ ratio: 1 });
  }
});

for (const child of [ada, ben]) {
  test(`placement follows the grade ${child.grade} default without repeating written words`, async ({
    page,
  }) => {
    await quietNarration(page);
    const said = await recordSpeech(page, true);
    await seedLocalChild(page, { ...child, placement: true });
    await seedLocalEvents(page, [
      { type: 'island.named', childId: child.id, payload: { name: 'Shell' } },
    ]);
    await pick(page, child.name);
    const controls = page.getByTestId('placement-controls');
    const bubble = controls.locator('.ni-bubble__text');
    await expect(bubble).toBeVisible();
    await expect.poll(async () => (await said()).at(-1)).toBe(await bubble.textContent());
    if (child === ben) await expect(bubble).toHaveAttribute('data-captioned', '');
    await expect(caption(page)).toHaveCount(0);
    await controls.locator('[data-placement-sprout]').click();
    await expect.poll(async () => (await said()).at(-1)).toMatch(/little plant/);
    if (child === ben) await expect(caption(page)).toHaveText(/little plant/);
    else await expect(caption(page)).toHaveCount(0);
    await finish(page);
    await expect(page.locator('[data-captioned], .ni-narration')).toHaveCount(0);
  });
}
