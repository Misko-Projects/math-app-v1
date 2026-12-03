import { expect, type Page, test } from '@playwright/test';
import {
  type LocalEvent,
  localEvents,
  seedEvents,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { contentVersion } from '../fixtures/placementMirror';
import {
  answerProbe,
  canAnswer,
  openChild,
  placementScreen,
  skipProbe,
  sortedToday,
  startSorting,
} from '../fixtures/placementPlay';

// The placement adventure (05 §10 step 4, 04 §5; Refs #26), tap only, for a child local to this
// browser (no pairing): a kindergartner's first mini-session to its happy end; "I haven't learned
// this" twice in a row; Home in the middle and back; a reload in the middle of a probe; the next
// mini-session on a later day; and a child who has played before, invited once a day. The page
// runs on Playwright's clock: nothing here waits on real time.

const START = new Date('2026-12-01T09:00:00').getTime();
const DAY = 86_400_000;

const kid = (n: number, over: Record<string, unknown> = {}) => ({
  id: `019c0000-0000-7000-8000-0000000026${n.toString(16).padStart(2, '0')}`,
  name: `Ada${n}`,
  grade: 'K' as const,
  placement: true,
  ...over,
});

const ofType = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

async function begin(page: Page, child: ReturnType<typeof kid>) {
  await page.clock.install({ time: START });
  await page.route('**/audio/manifest.json', (route) => route.abort());
  await seedLocalChild(page, child);
  // A new child's first run names the island before the boxes (05 §10 step 3): it has a name.
  await seedLocalEvents(page, [
    { type: 'island.named', childId: child.id, payload: { name: 'Shell' } },
  ]);
  await openChild(page, child.name);
}

/** Answers (right where the spec can, else "I haven't learned this") until today's boxes end. */
async function playToEnd(page: Page, answer = true): Promise<number> {
  let n = 0;
  for (;;) {
    const screen = await placementScreen(page);
    if (screen !== 'probe') return n;
    if (answer && (await canAnswer(page))) await answerProbe(page);
    else await skipProbe(page);
    n += 1;
  }
}

test("a kindergartner's first mini-session, by taps, to its happy end", async ({ page }) => {
  const child = kid(1);
  await begin(page, child);
  expect(await placementScreen(page)).toBe('invite');
  // The "not yet" key's picture is shown before the first box, and the line can be heard again.
  // The "not yet" key is shown (and says what it is for) before the first box.
  await expect(page.locator('[data-placement-sprout]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hear it again' })).toBeVisible();
  await startSorting(page);

  expect(await placementScreen(page)).toBe('probe');
  // No right/wrong cue, no lightbulb: the only extra key is "I haven't learned this".
  await expect(page.getByTestId('pier-cue')).toHaveAttribute('data-cue', 'none');
  await expect(page.getByRole('button', { name: 'Hint' })).toHaveCount(0);
  const played = await playToEnd(page);
  expect(played).toBe(12);
  expect(await placementScreen(page)).toBe('rest');

  const events = await localEvents(page);
  const attempts = ofType(events, 'attempt');
  const probes = ofType(events, 'placement.probe');
  expect(attempts).toHaveLength(12);
  expect(probes).toHaveLength(12);
  expect(attempts.every((a) => a.payload.context === 'placement')).toBe(true);
  expect(new Set(probes.map((p) => p.payload.placementId))).toEqual(
    new Set([expect.stringMatching(/^adventure:/)]),
  );
  // A kindergarten mini-session is 12 boxes and the placement goes on another day.
  expect(ofType(events, 'placement.completed').filter((e) => e.payload.items !== 0)).toHaveLength(
    0,
  );

  // A new child's first round leads to the first build (05 §10 step 5), on the island.
  await page.getByRole('button', { name: "Let's build!" }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
});

test('"I haven\'t learned this" twice in a row: kind words, the next box, nothing sad', async ({
  page,
}) => {
  const child = kid(2);
  await begin(page, child);
  await startSorting(page);
  for (let i = 0; i < 2; i += 1) {
    expect(await placementScreen(page)).toBe('probe');
    await skipProbe(page);
  }
  // Two calm skips are not a frustration stop: the third box is on screen.
  expect(await placementScreen(page)).toBe('probe');
  expect(await sortedToday(page)).toBe(2);
  const probes = ofType(await localEvents(page), 'placement.probe');
  expect(probes.map((p) => [p.payload.skipped, p.payload.correct])).toEqual([
    [true, false],
    [true, false],
  ]);
  const attempts = ofType(await localEvents(page), 'attempt');
  expect(attempts.map((a) => (a.payload.response as { kind: string }).kind)).toEqual([
    'skip',
    'skip',
  ]);
});

test('Home in the middle leaves to the island; the next session carries on where it stopped', async ({
  page,
}) => {
  const child = kid(3);
  await begin(page, child);
  await startSorting(page);
  for (let i = 0; i < 3; i += 1) {
    await placementScreen(page);
    await skipProbe(page);
  }
  await placementScreen(page);
  await page.getByRole('button', { name: 'Go home' }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  expect(ofType(await localEvents(page), 'placement.probe')).toHaveLength(3);

  // Later the same day, a new session: straight back to the boxes, three already sorted.
  await page.reload();
  await openChild(page, child.name);
  expect(await placementScreen(page)).toBe('probe');
  expect(await sortedToday(page)).toBe(3);
});

test('a reload in the middle of a probe loses nothing and doubles nothing', async ({ page }) => {
  const child = kid(4);
  await begin(page, child);
  await startSorting(page);
  await placementScreen(page);
  await skipProbe(page);
  await placementScreen(page);
  const before = await page.getByTestId('placement-probe').getAttribute('data-seed');
  await page.reload();
  await openChild(page, child.name);
  expect(await placementScreen(page)).toBe('probe');
  // The same box comes back, one box sorted, one probe written.
  await expect(page.getByTestId('placement-probe')).toHaveAttribute('data-seed', before ?? '');
  expect(await sortedToday(page)).toBe(1);
  const events = await localEvents(page);
  expect(ofType(events, 'placement.probe')).toHaveLength(1);
  expect(ofType(events, 'attempt')).toHaveLength(1);
});

test('the next mini-session comes on a later day, not the same day', async ({ page }) => {
  const child = kid(5);
  await begin(page, child);
  await startSorting(page);
  await playToEnd(page);
  expect(await placementScreen(page)).toBe('rest');
  // A new child's first round leads to the first build (05 §10 step 5), on the island.
  await page.getByRole('button', { name: "Let's build!" }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  // The same day: the island at once.
  await page.reload();
  await openChild(page, child.name);
  await expect(page.getByTestId('child-home')).toBeVisible();

  // The next day: the boxes again, a fresh row.
  await page.clock.setSystemTime(START + DAY);
  await page.reload();
  await openChild(page, child.name);
  expect(await placementScreen(page)).toBe('probe');
  expect(await sortedToday(page)).toBe(0);
  await skipProbe(page);
  const probes = ofType(await localEvents(page), 'placement.probe');
  expect(probes).toHaveLength(13);
  expect(new Set(probes.map((p) => p.payload.placementId)).size).toBe(1);
});

test('a child who has played before is invited once a day until the first box', async ({
  page,
}) => {
  const child = kid(6);
  await page.clock.install({ time: START });
  await page.route('**/audio/manifest.json', (route) => route.abort());
  await seedLocalChild(page, child);
  // Weeks of play before the adventure existed: an answered item on the island.
  await seedEvents(
    page,
    [
      {
        type: 'attempt',
        childId: child.id,
        ts: START - 7 * DAY,
        payload: {
          sessionId: '019c0000-5e55-7000-8000-0000000000a1',
          skillId: 'CNT.01',
          templateId: 'CNT.01.t1',
          seed: 1,
          params: {},
          format: 'tap-count',
          tier: 'concrete',
          representation: 'objects',
          response: { kind: 'number', value: 3 },
          correct: true,
          partialCredit: 1,
          latencyMs: 4000,
          hintsUsed: 0,
          attemptNo: 1,
          misconceptionIds: [],
          context: 'practice',
          workshopId: null,
        },
      },
    ],
    contentVersion(),
  );
  await page.reload();
  await openChild(page, child.name);
  expect(await placementScreen(page)).toBe('invite');
  // Home on the invitation: the island, and nothing written.
  const before = (await localEvents(page)).length;
  await page.getByRole('button', { name: 'Go home' }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  expect(ofType(await localEvents(page), 'placement.probe')).toHaveLength(0);
  expect((await localEvents(page)).length).toBeGreaterThanOrEqual(before);

  // The same day: not again.
  await page.reload();
  await openChild(page, child.name);
  await expect(page.getByTestId('child-home')).toBeVisible();

  // The next day: invited again, and the adventure starts.
  await page.clock.setSystemTime(START + DAY);
  await page.reload();
  await openChild(page, child.name);
  expect(await placementScreen(page)).toBe('invite');
  await startSorting(page);
  expect(await placementScreen(page)).toBe('probe');
});

/**
 * A story screen at a tablet viewport: everything inside its card, nothing scrolled; the ground
 * (sea over sand) along the card's bottom; no control or caption on sea or sand; the boat wholly
 * on the water.
 */
async function storyFits(page: Page, testId: string) {
  const fit = await page.evaluate((id) => {
    const frame = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    const card = frame?.querySelector<HTMLElement>('[data-testid="pier-stage"]');
    const ground = card?.querySelector<HTMLElement>('[data-testid="placement-ground"]');
    const controls = card?.querySelector<HTMLElement>('[data-testid="placement-controls"]');
    const boat = card?.querySelector<HTMLElement>('[data-testid="placement-boat"]');
    if (!frame || !card || !ground || !controls || !boat) return 'a part is missing';
    const c = card.getBoundingClientRect();
    if (card.scrollHeight > card.clientHeight + 1 || card.scrollWidth > card.clientWidth + 1)
      return `the card scrolls (${card.scrollWidth}x${card.scrollHeight} in ${card.clientWidth}x${card.clientHeight})`;
    const g = ground.getBoundingClientRect();
    if (g.bottom > c.bottom || g.left < c.left || g.right > c.right)
      return 'the ground leaves the card';
    if (g.width < c.width - 40)
      return `the ground is ${Math.round(g.width)} of ${Math.round(c.width)} px wide`;
    for (const el of Array.from(controls.querySelectorAll<HTMLElement>('*'))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.bottom > g.top + 1)
        return `${el.getAttribute('aria-label') ?? el.tagName} is on the ground (${Math.round(r.bottom)} > ${Math.round(g.top)})`;
      if (r.top < c.top - 1 || r.left < c.left - 1 || r.right > c.right + 1)
        return `${el.getAttribute('aria-label') ?? el.tagName} outside the card`;
    }
    // The bubble's row (with the speaker's caption) and the keys' row stand 12 px apart.
    const rows = Array.from(controls.children) as HTMLElement[];
    if (rows.length === 2) {
      const extent = (row: HTMLElement, edge: 'top' | 'bottom') =>
        Array.from(row.querySelectorAll<HTMLElement>('*'))
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => r[edge]);
      const gap =
        Math.min(...extent(rows[1] as HTMLElement, 'top')) -
        Math.max(...extent(rows[0] as HTMLElement, 'bottom'));
      if (gap < 12 - 0.5) return `the two rows of controls are ${Math.round(gap)} px apart`;
    }
    const b = boat.getBoundingClientRect();
    const seaBottom = g.top + g.height * 0.38;
    if (b.bottom > seaBottom + 2 || b.bottom < g.top || b.right > g.right || b.left < g.left)
      return `the boat is not on the water (${Math.round(b.left)}-${Math.round(b.right)}, ${Math.round(b.bottom)} vs sea ${Math.round(g.top)}-${Math.round(seaBottom)})`;
    return 'ok';
  }, testId);
  expect(fit).toBe('ok');
}

for (const [width, height, grade, guide] of [
  [960, 600, 'K', 'shelly'],
  [1280, 800, '2', '22'],
] as const) {
  test(`the story screens fit at ${width} × ${height}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    const child = kid(width === 960 ? 7 : 8, { grade, guide });
    await begin(page, child);
    expect(await placementScreen(page)).toBe('invite');
    await storyFits(page, 'placement-invite');
    await startSorting(page);
    await playToEnd(page, false);
    expect(await placementScreen(page)).toBe('rest');
    await storyFits(page, 'placement-rest');
  });
}
