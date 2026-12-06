import { expect, type Page, test } from '@playwright/test';
import { localEvents, seedLocalChild, seedLocalEvents } from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';

// #25, the week's shell jar: each Pebbling a child helps puts one shell in it. A kindergartner's
// jar has room for 5 (the weekly goal); four are in from earlier this week. The child plays one
// request (the warmup's last step and one item at Road Crew, then Home): its shell is written with
// its `request.completed`, the jar fills, and the full-jar card shows once on the way home. The
// jar keeps its five shells when the child comes back.
//
// The child is local to this browser (no pairing). Time: the page runs on Playwright's clock, set
// to a Wednesday at noon in the family's zone, so the week is the one seeded whatever the day the
// spec runs; the lesson's demo is played out by running that clock.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e2a5', name: 'Ada', grade: 'K' as const };
const WEDNESDAY = new Date('2026-11-18T18:00:00Z');
const WEEK = '2026-11-16';

const jar = (page: Page) => page.getByTestId('weekly-jar');

test('one shell per Pebbling helped: the fifth fills the jar, once, and it stays full', async ({
  page,
}) => {
  await quietNarration(page);
  await page.clock.install({ time: WEDNESDAY });
  await seedLocalChild(page, CHILD);
  await seedLocalEvents(
    page,
    Array.from({ length: 4 }, (_, i) => ({
      type: 'goal.progress',
      childId: CHILD.id,
      payload: { weekStart: WEEK, delta: 1, requestId: `earlier-${i}` },
    })),
  );
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(jar(page)).toHaveAttribute('data-shells', '4');
  await expect(jar(page)).toHaveAttribute('data-places', '5');
  // What a screen reader hears: its name, then what is in it.
  await expect(jar(page)).toHaveAccessibleName(
    'Shell jar. You helped 4 Pebblings this week. Your jar has room for 5.',
  );

  // One request: the warmup's last step, one item, then Home.
  const request = page.locator('[data-request][data-recommended="true"]');
  const requestId = await request.getAttribute('data-request');
  await request.click();
  const pier = page.getByTestId('pier');
  const chart = page.getByTestId('pier-stage').locator('.ni-hc[data-mode="next"]');
  const until = async (phases: RegExp) =>
    expect(async () => {
      await page.clock.runFor(1000);
      await expect(pier).toHaveAttribute('data-phase', phases, { timeout: 250 });
    }).toPass();
  const answerNext = async () => {
    const start = Number(await chart.locator('[data-start="true"]').getAttribute('data-n'));
    await chart.locator(`[data-n="${start + 1}"]`).click();
    await page.clock.fastForward(3000);
    await page.getByTestId('pier-stage').getByRole('button', { name: 'Check' }).click();
    await expect(pier).toHaveAttribute('data-phase', 'feedback');
  };
  await until(/turn/);
  await answerNext();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await until(/answer/);
  await answerNext();
  await page.getByRole('button', { name: 'Go home' }).click();

  // Home: the full-jar card, then the jar with five shells. What the request made waits for the
  // card, then stands above the corner, out of its row (a family of one child).
  const card = page.getByTestId('jar-full-moment');
  await expect(card).toBeVisible();
  await expect(card.getByRole('button')).toHaveAccessibleName(/./);
  await expect(page.getByTestId('arrived')).toBeHidden();
  await card.getByRole('button').click();
  await expect(card).toHaveCount(0);
  await expect(jar(page)).toHaveAttribute('data-shells', '5');
  await expect(page.getByTestId('arrived')).toBeVisible();
  expect(
    await page.evaluate(() => {
      const r = (el: Element | null) => (el as Element).getBoundingClientRect();
      const corner = document.querySelector('[data-testid="home-corner"]') as Element;
      const items = Array.from(corner.children)
        .filter((el) => el.getAttribute('data-testid') !== 'arrived')
        .map(r)
        .filter((b) => b.width > 0);
      const chip = r(document.querySelector('[data-testid="arrived"]'));
      return {
        oneRow:
          Math.max(...items.map((b) => b.bottom)) - Math.min(...items.map((b) => b.bottom)) <= 8,
        above: chip.bottom <= Math.min(...items.map((b) => b.top)),
      };
    }),
  ).toEqual({ oneRow: true, above: true });
  const shells = (await localEvents(page)).filter((e) => e.type === 'goal.progress');
  // The shell records the goal it was earned under (#23).
  expect(shells.map((e) => e.payload)).toContainEqual({
    weekStart: WEEK,
    delta: 1,
    requestId,
    target: 5,
  });
  expect(shells).toHaveLength(5);

  // Back again: the jar is still full and the card does not come back.
  await page.reload();
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(jar(page)).toHaveAttribute('data-shells', '5');
  await expect(jar(page)).toHaveAccessibleName(
    'Shell jar. You filled your jar! You helped 5 Pebblings this week.',
  );
  await expect(page.getByTestId('jar-full-moment')).toHaveCount(0);
});
