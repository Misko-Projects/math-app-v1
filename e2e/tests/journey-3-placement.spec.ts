import { expect, test } from '@playwright/test';
import { learnerProjection, localEvents, seedEvents, seedLocalChild } from '../fixtures/localChild';
import { allRightDays, contentVersion, gradeOf } from '../fixtures/placementMirror';
import { answerProbe, openChild, placementScreen } from '../fixtures/placementPlay';
import { quietNarration } from '../fixtures/quietNarration';

// Golden journey 3 (09 §3; Refs #26): a grade 2 child "working above grade" whose answers are all
// right ends the placement adventure with grade-3 skills assumed, and the island plans from there.
//
// A grade 2 child's adventure is up to three mini-sessions of 20 boxes, one a day. The first two
// days are written as events by the same engine in the spec's Node process (every answer right,
// from the same empty start the app has for a new child): their probes include formats the
// workshop specs cannot answer yet (fraction-pick, fraction-line, clock-read, shape-sort,
// pattern-extend, puzzle-grid, number-line-jump, bar-graph-read, story-problem). The third day is
// played in the real widgets, each answer typed or tapped right, until the placement stops. The
// page runs on Playwright's clock.

const CHILD = {
  id: '019c0000-0000-7000-8000-0000000026f3',
  name: 'Theo',
  grade: '2' as const,
  advanced: true,
  placement: true,
};
const START = new Date('2026-12-01T09:00:00').getTime();
const DAY = 86_400_000;

test('journey 3: grade 2, above grade, every answer right: grade-3 skills assumed', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.clock.install({ time: START + 2 * DAY });
  await quietNarration(page);
  await seedLocalChild(page, CHILD);
  const placementId = 'adventure:019c0000-0000-7000-8000-0000000026f4';
  const earlier = allRightDays({
    childId: CHILD.id,
    grade: CHILD.grade,
    advanced: true,
    placementId,
    days: 2,
    start: START,
  });
  expect(earlier.done).toBe(false);
  // A new child's first run named the island before the boxes (05 §10 step 3).
  await seedEvents(
    page,
    [
      { type: 'island.named', childId: CHILD.id, ts: START, payload: { name: 'Shell' } },
      ...earlier.events,
    ],
    contentVersion(),
  );
  await page.reload();
  await openChild(page, CHILD.name);

  // Day 3: the adventure carries on (no invitation: a run is in progress), every box answered
  // right in its widget, until the placement stops.
  const formats: string[] = [];
  for (let i = 0; i < 20; i += 1) {
    const screen = await placementScreen(page);
    if (screen !== 'probe') break;
    formats.push(await answerProbe(page));
  }
  expect(formats.length).toBeGreaterThan(0);
  expect(await placementScreen(page)).toBe('done');

  const events = await localEvents(page);
  const done = events.filter(
    (e) => e.type === 'placement.completed' && e.payload.placementId === placementId,
  );
  expect(done).toHaveLength(1);
  const assumed = done[0]?.payload.assumed as string[];
  const grade3 = assumed.filter((s) => gradeOf(s) === '3');
  expect(grade3.length).toBeGreaterThan(10);
  // Every live answer was right.
  const live = events.filter(
    (e) =>
      e.type === 'placement.probe' &&
      e.ts >= START + 2 * DAY &&
      e.payload.placementId === placementId,
  );
  expect(live.length).toBe(formats.length);
  expect(live.every((e) => e.payload.correct === true)).toBe(true);

  // The island plans from the measured level: the projection holds the grade-3 skills assumed.
  // A new child's last box leads to the first build (05 §10 step 5), on the island.
  await page.getByRole('button', { name: "Let's build!" }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  const state = (await learnerProjection(page, CHILD.id)) as unknown as {
    skills: Record<string, { assumed?: boolean }>;
  } | null;
  const assumedNow = Object.entries(state?.skills ?? {})
    .filter(([, s]) => s.assumed)
    .map(([id]) => id);
  expect(assumedNow).toEqual(expect.arrayContaining(grade3));
  await expect(page.locator('[data-request][data-recommended="true"]')).toBeVisible();
});
