import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  type LocalEvent,
  localEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { skillIds } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { recordSpeech } from '../fixtures/recordSpeech';
import { playRequest } from '../soak/play';

// #364, what the Practice Pier delivers. A kindergartner whose family has a home and no Ten-Boat
// Dock, and whose every skill but the partners of ten (CPS.03) a parent marked mastered, gets that
// request on the pier. While it is played the friend who asked stands at the bench with the beads,
// and no goods are on screen, because none are written yet. The summary draws the pieces the log
// records, going to the Storehouse, and the island shows the same number beside the Storehouse.
// Once the summary's line is said, the friend says thank you (#365): once, and again on a tap.
//
// Then every way the page can go away: Home or Back after one right answer, a reload on the
// summary, and a reload in the middle of the request. What was written is paid once and shown once;
// what was not written is never claimed. (The middle of a request writes no goods, in any
// workshop: the answers are kept, the goods are not.)
//
// The children are local to this browser (no pairing). The pier plays every format, so the soak's
// answerer (e2e/soak/play.ts) plays: the first item wrong and then right, the others right at once.
// Every line ends as soon as it is said (`recordSpeech`); nothing asserts elapsed time.

const HOME_BUILT = (childId: string) => ({
  type: 'building.placed',
  childId,
  payload: { instanceId: 'shell-cottage', buildingId: 'shell-cottage', plot: [3, 4] },
});

/** What the log says the picked request made: one entry per `material.produced`. */
const produced = (events: LocalEvent[], requestId: string | null) =>
  events
    .filter((e) => e.type === 'material.produced' && e.payload.requestId === requestId)
    .map((e) => e.payload.materials as Record<string, number>);
const sum = (materials: Record<string, number>) =>
  Object.values(materials).reduce((a, b) => a + b, 0);

async function openPier(page: Page, child: { id: string; name: string; grade: 'K' }) {
  await seedLocalChild(page, child);
  await seedLocalEvents(page, [
    HOME_BUILT(child.id),
    ...skillIds()
      .filter((id) => id !== 'CPS.03')
      .map((skillId) => ({
        type: 'skill.override',
        childId: child.id,
        payload: { skillId, to: 'mastered' },
      })),
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: child.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  const request = page.getByTestId('requests').locator('[data-request]').first();
  const picked = await request.getAttribute('data-request');
  await request.click();
  await expect(page).toHaveURL(/\/workshop\/practice-pier$/);
  await expect(page.getByTestId('pier')).toHaveAttribute('data-workshop', 'practice-pier');
  return picked;
}

/**
 * Plays the open request to its end, or until `items` are answered: the first wrong and then
 * right, the others right. After every item no goods are on screen: none are written yet.
 */
async function play(page: Page, items?: number) {
  const pier = page.getByTestId('pier');
  await expect(pier.getByTestId('pier-friend')).toBeVisible();
  const goods = pier.locator('[data-product], [data-part="storehouse"]');
  await expect(goods).toHaveCount(0);
  const log = await playRequest(page, {
    wrongEvery: 1000,
    think: 500,
    dump: () => {},
    tick: () => expect(goods).toHaveCount(0),
    items,
  });
  const tries = log.items.map((i) => `${i.phase}:${i.format}:${i.tries.join('/')}`).join(', ');
  expect(log.end, `played (${tries}; ${log.stuck ?? ''})`).toBe(items ? 'feedback' : 'summary');
}

/** The friend who says thank you on the summary: who it is, their bubble, and its words. */
async function thanksOn(summary: Locator) {
  const thanks = summary.getByTestId('friend-thanks');
  const bubble = thanks.getByRole('button');
  // In kindergarten the bubble shows the speaker; the words are its name.
  const words = (await bubble.getAttribute('aria-label')) ?? '';
  expect(words).toMatch(/^Thank you/);
  return { words, bubble, friend: await thanks.getAttribute('data-resident') };
}

test('the pier shows who asked, then what the request made and where it goes', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await quietNarration(page);
  const said = await recordSpeech(page);
  const picked = await openPier(page, {
    id: '019c0000-0000-7000-8000-00000000e364',
    name: 'Ines',
    grade: 'K',
  });
  const asked = await page.getByTestId('pier-friend').getAttribute('data-resident');
  await play(page);

  // The summary: the same friend, and as many pieces as the log records.
  const summary = page.getByTestId('pier-summary');
  await expect(summary.getByText('All done! New things for the Storehouse!')).toBeVisible();
  await expect(summary.getByTestId('pier-friend')).toHaveAttribute('data-resident', asked ?? '');
  const materials = produced(await localEvents(page), picked);
  expect(materials).toHaveLength(1);
  const made = sum(materials[0] ?? {});
  expect(made).toBeGreaterThan(1);
  await expect(summary.locator('[data-piece]')).toHaveCount(made);
  await expect(summary.locator('[data-part="storehouse"]')).toBeVisible();
  await expect(summary.getByTestId('pier-parade-decor')).toHaveCount(0);
  // The voices in their order (#365): the summary's line, then the friend's thanks, each once.
  const { words, bubble, friend } = await thanksOn(summary);
  expect(friend).toBe(asked);
  const done = 'All done! New things for the Storehouse!';
  const ending = async () => {
    const lines = await said();
    return lines.slice(lines.indexOf(done));
  };
  await expect.poll(ending).toEqual([done, words]);
  await bubble.click();
  await expect.poll(ending).toEqual([done, words, words]);
  await page.getByRole('button', { name: 'Okay!' }).click();

  // The island: the same number, beside the Storehouse.
  await expect(page.getByTestId('child-home')).toBeVisible();
  const arrived = page.getByTestId('arrived');
  await expect(arrived).toHaveAttribute('data-count', String(made));
  await expect(arrived.locator('[data-arrived="stored"]')).toHaveCount(1);
  await expect(arrived.locator('[data-arrived="road"], [data-arrived="decor"]')).toHaveCount(0);
  expect((await said()).filter((line) => line === words)).toHaveLength(2);
  expect(errors).toEqual([]);
});

/** Opens the app again after a reload, as the same child: the island, with a friend asking. */
async function openAgain(page: Page, name: string) {
  await page.reload();
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByTestId('requests').locator('[data-request]').first()).toBeVisible();
}

for (const way of ['Home', 'Back'] as const)
  test(`left by ${way} after one right answer: that one is kept, and opening the app again pays no more`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await quietNarration(page);
    await recordSpeech(page);
    const child = { id: '019c0000-0000-7000-8000-00000000e365', name: 'Omar', grade: 'K' as const };
    const picked = await openPier(page, child);
    await play(page, 1);
    if (way === 'Home') await page.getByRole('button', { name: 'Go home' }).click();
    else await page.goBack();
    await expect(page.getByTestId('child-home')).toBeVisible();
    await expect(page.getByTestId('arrived')).toHaveAttribute('data-count', '1');
    const before = produced(await localEvents(page), picked);
    expect(before.map(sum)).toEqual([1]);

    // It arrived once: nothing arrives again, and the log holds the one payment.
    await openAgain(page, child.name);
    await expect(page.getByTestId('arrived')).toHaveCount(0);
    expect(produced(await localEvents(page), picked)).toEqual(before);
  });

test('the page reloaded on the summary: what it showed is kept, once', async ({ page }) => {
  test.setTimeout(120_000);
  await quietNarration(page);
  const said = await recordSpeech(page);
  const child = { id: '019c0000-0000-7000-8000-00000000e366', name: 'Lena', grade: 'K' as const };
  const picked = await openPier(page, child);
  await play(page);
  const shown = await page.getByTestId('pier-summary').locator('[data-piece]').count();
  expect(shown).toBeGreaterThan(1);
  const { words } = await thanksOn(page.getByTestId('pier-summary'));
  await expect.poll(said).toContain(words);
  // The reload empties the record of what was said: the friend does not say thank you again.
  await openAgain(page, child.name);
  await expect(page.getByTestId('arrived')).toHaveCount(0);
  expect(await said()).not.toContain(words);
  expect(produced(await localEvents(page), picked).map(sum)).toEqual([shown]);
});

test('the page killed in the middle of a request: the answers are kept, no goods are claimed, and the child can start again', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await quietNarration(page);
  await recordSpeech(page);
  const child = { id: '019c0000-0000-7000-8000-00000000e367', name: 'Teo', grade: 'K' as const };
  const picked = await openPier(page, child);
  await play(page, 1);
  const attempts = (events: LocalEvent[]) => events.filter((e) => e.type === 'attempt').length;
  const answered = attempts(await localEvents(page));
  expect(answered).toBeGreaterThan(0);

  await openAgain(page, child.name);
  await expect(page.getByTestId('arrived')).toHaveCount(0);
  const events = await localEvents(page);
  expect(attempts(events)).toBe(answered);
  expect(produced(events, picked)).toEqual([]);
  // At once into a request: nothing to clear up first.
  await page.getByTestId('requests').locator('[data-request]').first().click();
  await expect(page.getByTestId('pier')).toBeVisible();
  await expect(page.getByTestId('pier').locator('[data-product]')).toHaveCount(0);
});
