import { expect, type Page, test } from '@playwright/test';
import {
  type LocalEvent,
  localEvents,
  type SeedEvent,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { playRequest } from '../soak/play';

// Golden journey 4 (09 §3), the returning session: pick the profile → the first math interaction
// within 10 s (measured) → a request completed in 3 different workshops → build → wind-down at
// the budget.
//
// - "Three different workshops": three themed workshops (the Practice Pier is not one of them).
//   Ada (Kindergarten, not marked advanced: an advanced prior is a grade up, 04 §5, and the
//   planner would send these requests elsewhere) has counting to 100 behind her (a parent
//   override), as lantern-grove.spec.ts seeds it, and the Builders' Yard stands on her island.
//   Her island then offers cards for Lantern Grove, Road Crew and the Builders' Yard. The cards
//   rotate with the plan, so each round taps a card whose place tag (#212) is one of the three not
//   played yet, and checks the workshop it opens.
// - "Build": the first building the day's materials pay for, from the Build sheet, on a plot.
// - "Pick profile → first math interaction within 10 s (measured)": from the tap on the profile
//   to the first screen that takes an answer (the warm-up item, its widget loaded, its recorded
//   prompt said), on the page's clock, which nothing moves meanwhile (real time): held to 10 s.
//   The session's first try is checked to be that warm-up (context `warmup`, CNT.01). The app's
//   own measure, the `first-problem` entry (apps/web/src/island/firstProblem.ts: the tap on a
//   request to its first task on screen), is kept as the app records it (`keepMeasures`) and held
//   to the same budget. Both go into the test's annotations.
// - The child is local to this browser (no pairing, no sync), with a Storehouse from earlier
//   sessions. Every item is answered right in its real widget (the soak's answerer,
//   e2e/soak/play.ts).
//
// Time: the page runs on Playwright's clock (running, not paused), and the recorded lines play in
// real time, as a child hears them. Only the wind-down moves the clock to the budget.

const CHILD = {
  id: '019c0000-0000-7000-8000-00000000e4a1',
  name: 'Ada',
  grade: 'K' as const,
  advanced: false,
};
const STOREHOUSE = { stone: 5, light: 3 };
const K_BUDGET_MS = 10 * 60_000;
const FIRST_PROBLEM_BUDGET_MS = 10_000;
/** The three themed workshops and the materials each makes. */
const WORKSHOPS = [
  { id: 'lantern-grove', makes: ['light'] },
  { id: 'road-crew', makes: ['stone'] },
  { id: 'builders-yard', makes: ['glass', 'beam'] },
] as const;

const of = (events: LocalEvent[], type: string) => events.filter((e) => e.type === type);

/**
 * Keeps each `performance.measure` the app makes: Playwright's clock replaces `performance`, and
 * its timeline lists no entries, so the duration is read where the app hands it over. Call after
 * `page.clock.install()`.
 */
async function keepMeasures(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const measure = performance.measure.bind(performance);
    const kept: { name: string; duration: number }[] = [];
    (window as unknown as { __measures: typeof kept }).__measures = kept;
    performance.measure = ((name: string, opts?: PerformanceMeasureOptions | string) => {
      if (opts && typeof opts === 'object' && typeof opts.duration === 'number')
        kept.push({ name, duration: opts.duration });
      return measure(name, opts);
    }) as typeof performance.measure;
  });
}

/** The page's clock (Playwright's: real time, plus every step the test moves it by). */
const pageNow = (page: Page) => page.evaluate(() => Date.now());

/** The app's own first-problem measures so far (ms), oldest first. */
const firstProblems = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __measures: { name: string; duration: number }[] }).__measures
      .filter((m) => m.name === 'first-problem')
      .map((m) => m.duration),
  );

test('golden journey 4: a returning child completes requests in three themed workshops, builds, and the day winds down', async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The recorded narration plays (no quietNarration): a kindergartner without text labels answers
  // once the prompt has been said (02 §5.3), so the 10 s below holds the prompt's real clip.
  await page.clock.install();
  await keepMeasures(page);
  await seedLocalChild(page, CHILD);
  const seed: SeedEvent[] = [
    { type: 'skill.override', childId: CHILD.id, payload: { skillId: 'CNT.01', to: 'mastered' } },
    {
      type: 'building.placed',
      childId: CHILD.id,
      payload: { instanceId: 'builders-yard', buildingId: 'builders-yard', plot: [6, 2] },
    },
    {
      type: 'material.produced',
      childId: CHILD.id,
      payload: {
        sessionId: 'an-earlier-session',
        requestId: 'an-earlier-request',
        workshopId: 'practice-pier',
        materials: STOREHOUSE,
      },
    },
  ];
  await seedLocalEvents(page, seed);

  const scene = page.locator('[data-scene="island"]');
  let built = '';
  const requests = page.getByTestId('requests').locator('[data-request]');
  /** The card that shows a workshop's material. */
  /** The card whose place tag is the workshop's building: a request played there (#212). */
  const cardFor = (workshop: string) =>
    page
      .getByTestId('requests')
      .locator('li')
      .filter({ has: page.locator(`[data-place="building/${workshop}"]`) })
      .locator('[data-request]')
      .first();
  let pickedAt = 0;

  await test.step('pick the profile: the island, with a request for each workshop', async () => {
    await page.getByTestId('tap-to-start').click();
    pickedAt = await pageNow(page);
    await page.getByRole('button', { name: CHILD.name, exact: true }).click();
    await expect(page.getByTestId('child-home')).toBeVisible();
    await expect(page.locator('[data-request][data-recommended="true"]')).toHaveCount(1);
  });

  const played: string[] = [];
  const playedIn: string[] = [];
  let roadStones = 0;
  let triedBefore = 0;
  for (const n of [1, 2, 3]) {
    await test.step(`request ${n}: in a workshop not played yet, to its end, paid in its material`, async () => {
      await expect(requests.first()).toBeVisible();
      // The cards rotate with the plan: any themed workshop of the three not played yet.
      const open = WORKSHOPS.filter((w) => !playedIn.includes(w.id));
      let w: (typeof WORKSHOPS)[number] | undefined;
      // The column shows what fits; "More" pages through the cards waiting below (as a child
      // would look for the one she wants).
      for (let page_ = 0; page_ < 4 && !w; page_ += 1) {
        for (const candidate of open)
          if ((await cardFor(candidate.id).count()) > 0) {
            w = candidate;
            break;
          }
        const more = page.getByTestId('requests-more');
        if (w || (await more.count()) === 0) break;
        await more.getByRole('button').click();
      }
      w ??= open[0] as (typeof WORKSHOPS)[number];
      playedIn.push(w.id);
      const card = cardFor(w.id);
      const shown = await page
        .getByTestId('requests')
        .locator('li')
        .evaluateAll((lis) =>
          lis.map((li) =>
            Array.from(li.querySelectorAll('[data-picture], [data-place]'))
              .map((e) => e.getAttribute('data-picture') ?? `place:${e.getAttribute('data-place')}`)
              .join('+'),
          ),
        );
      await expect(
        card,
        `a card for ${open.map((o) => o.id).join(' or ')} (cards: ${shown.join(' | ')})`,
      ).toBeVisible();
      const id = (await card.getAttribute('data-request')) as string;
      expect(played).not.toContain(id);
      played.push(id);
      await card.click();
      await expect(page).toHaveURL(new RegExp(`/workshop/${w.id}$`));
      await expect(page.getByTestId('pier')).toHaveAttribute('data-workshop', w.id);

      if (n === 1) {
        // The first math interaction (09 §3: from picking the profile): the profile tap → the
        // first screen that takes an answer, its recorded prompt said, within 10 s. Nothing has
        // moved the page's clock since the tap, so it has run in real time. That screen is the
        // session's warm-up (04 §6.1): Ada's highest practiced-track skill is CNT.01 (mastered),
        // so rule (a) makes it one CNT.01 item, not a lesson (a lesson is rule (e), for a child
        // who has answered nothing).
        const stage = page.getByTestId('pier-stage');
        triedBefore = of(await localEvents(page), 'attempt').length;
        await expect(page.getByTestId('pier'), 'the warm-up item takes an answer').toHaveAttribute(
          'data-phase',
          'answer',
          { timeout: 2 * FIRST_PROBLEM_BUDGET_MS },
        );
        await expect(stage.locator('.ni-widget')).toHaveAttribute('data-registered', 'true');
        await expect(stage.locator('.ni-widget__loading')).toHaveCount(0);
        const fromPick = (await pageNow(page)) - pickedAt;
        expect(fromPick, 'profile tap → the first answer taken (page clock)').toBeLessThanOrEqual(
          FIRST_PROBLEM_BUDGET_MS,
        );
        // The app's own measure (request tap → first task), a separate number.
        await expect.poll(() => firstProblems(page)).toHaveLength(1);
        const [measured] = await firstProblems(page);
        expect(measured, 'first-problem (tap on a request → its first task)').toBeLessThanOrEqual(
          FIRST_PROBLEM_BUDGET_MS,
        );
        testInfo.annotations.push(
          {
            type: 'first-problem ms (app measure)',
            description: String(Math.round(measured ?? -1)),
          },
          {
            type: 'profile tap → first answer taken ms (page clock)',
            description: String(Math.round(fromPick)),
          },
        );
        const accepted = of(await localEvents(page), 'request.accepted');
        expect(accepted).toHaveLength(1);
        expect(accepted[0]?.payload.requestId).toBe(id);
      }

      // Every item answered right (the seeded try from before this session aside).
      const log = await playRequest(page, { wrongEvery: 0, dump: () => {} });
      const items = log.items.map(
        (i) => `${i.phase}:${i.format}:${i.tries.join('/')}${i.error ? ` [${i.error}]` : ''}`,
      );
      const wrong = of(await localEvents(page), 'attempt')
        .filter((a) => a.payload.correct !== true)
        .map((a) => `${a.payload.templateId} ${JSON.stringify(a.payload.response)}`);
      expect(
        log.stuck,
        `request ${n} played through (${items.join(', ')}; wrong: ${wrong.join(' | ')})`,
      ).toBeUndefined();
      expect(wrong, `request ${n}: every try right (${items.join(', ')})`).toEqual([]);
      expect(log.workshop).toBe(w.id);
      expect(log.items.length, `request ${n} had items to answer`).toBeGreaterThan(0);
      if (n === 1) {
        // The session's first try is the warm-up, on CNT.01 (04 §6.1 rule (a), above).
        const first = of(await localEvents(page), 'attempt')[triedBefore]?.payload;
        expect(first, 'the first try of the session').toMatchObject({
          context: 'warmup',
          skillId: 'CNT.01',
        });
      }
      if (log.end === 'summary') await page.getByRole('button', { name: 'Okay!' }).click();
      await expect(page.getByTestId('child-home')).toBeVisible();
      // The request's result is in (what it made, a road stone laid): the island offers requests.
      await expect(requests.first()).toBeVisible();
      const events = await localEvents(page);
      const completed = of(events, 'request.completed');
      expect(completed).toHaveLength(n);
      expect(completed.at(-1)?.payload).toMatchObject({ requestId: id, endedEarly: false });
      expect(completed.at(-1)?.payload.items).toBe(completed.at(-1)?.payload.firstTryCorrect);
      // What it made is beside the Storehouse, and in it: the workshop's own material.
      const produced = of(events, 'material.produced').at(-1)?.payload as {
        requestId: string;
        workshopId: string;
        materials: Record<string, number>;
      };
      expect(produced.requestId).toBe(id);
      expect(produced.workshopId).toBe(w.id);
      expect(w.makes.some((m) => (produced.materials[m] ?? 0) > 0)).toBe(true);
      const units = Object.values(produced.materials).reduce((sum, k) => sum + k, 0);
      // A Road Crew request lays one of its stones on the road (#27): the others arrived.
      const onRoad = of(events, 'road.extended').length - roadStones;
      expect([0, 1]).toContain(onRoad);
      roadStones += onRoad;
      await expect(page.getByTestId('arrived')).toHaveAttribute(
        'data-count',
        String(units - onRoad),
      );
    });
  }

  await test.step('three different themed workshops, every answer right', async () => {
    const events = await localEvents(page);
    expect(of(events, 'request.accepted')).toHaveLength(3);
    const workshops = of(events, 'material.produced')
      .slice(1)
      .map((e) => e.payload.workshopId);
    expect(new Set(workshops)).toEqual(new Set(WORKSHOPS.map((w) => w.id)));
    const attempts = of(events, 'attempt');
    expect(attempts.length).toBeGreaterThanOrEqual(3);
    expect(attempts.every((a) => a.payload.correct === true)).toBe(true);
    expect(new Set(played).size).toBe(3);
  });

  await test.step('build: the first building the day paid for, on a highlighted plot', async () => {
    await page.getByRole('button', { name: 'Build', exact: true }).click();
    const card = page.getByTestId('build-sheet').locator('[data-card][data-state="ready"]').first();
    await expect(card).toBeVisible();
    built = (await card.getAttribute('data-card')) as string;
    const standing = await scene.locator(`[data-building="${built}"]`).count();
    await card.getByRole('button', { name: 'Build it' }).click();
    await page.getByTestId('plot-targets').getByRole('button').first().click();
    await expect(page.getByTestId('construction')).toBeVisible();
    await page.getByRole('button', { name: 'Go on', exact: true }).click();
    await expect(scene.locator(`[data-building="${built}"]`)).toHaveCount(standing + 1);
    expect(
      of(await localEvents(page), 'building.placed').filter((e) => e.payload.buildingId === built),
    ).toHaveLength(standing + 1);
    // A building that brings a resident shows the arrival card once it stands (#25): a tap
    // sends it away.
    const arrival = page.getByTestId('arrival');
    if ((await arrival.count()) > 0) {
      await arrival.click();
      await expect(arrival).toHaveCount(0);
    }
    await expect(requests.first()).toBeVisible();
  });

  await test.step('decorate: a piece from the tray onto the island', async () => {
    await page.getByRole('button', { name: 'Decorate', exact: true }).click();
    const tray = page.getByTestId('decor-tray');
    await expect(tray).toBeVisible();
    await expect(requests).toHaveCount(0);
    // The parent gate stays a grown-up's way in while the child decorates: nothing lies over it.
    const gateOnTop = await page.getByRole('button', { name: /^Grown-ups/ }).evaluate((gate) => {
      const r = gate.getBoundingClientRect();
      return gate.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    expect(gateOnTop).toBe(true);
    await tray.locator('[data-state="spare"]').first().click();
    await page.getByTestId('plot-targets').getByRole('button').first().click();
    await expect(scene.locator('[data-decor-instance]')).toHaveCount(1);
    await expect(tray.locator('[data-state="placed"]')).toHaveCount(1);
    await tray.getByRole('button', { name: 'Okay!' }).click();
    await expect(requests.first()).toBeVisible();
    expect(of(await localEvents(page), 'decor.placed')).toHaveLength(1);
  });

  await test.step('wind-down at the budget: the sunset recaps the day, then the picker', async () => {
    expect(of(await localEvents(page), 'session.ended')).toHaveLength(0);
    await page.clock.fastForward(K_BUDGET_MS);
    await expect(page.getByTestId('sunset')).toBeVisible();
    // What was made today (not the Storehouse from before) and what was built.
    const today = of(await localEvents(page), 'material.produced')
      .slice(1)
      .flatMap((e) => Object.entries(e.payload.materials as Record<string, number>));
    const recap = page.getByTestId('recap');
    for (const material of new Set(today.map(([id]) => id))) {
      const count = today.filter(([id]) => id === material).reduce((sum, [, k]) => sum + k, 0);
      await expect(recap.locator(`li[data-material="${material}"]`)).toHaveAttribute(
        'data-count',
        String(count),
      );
    }
    await expect(recap.locator(`[data-built="${built}"]`)).toBeVisible();
    await expect(page.getByText('Great playing! See you next time!')).toBeVisible();
    expect(
      await page.evaluate(() => ({
        w: document.documentElement.scrollWidth - innerWidth,
        h: document.documentElement.scrollHeight - innerHeight,
      })),
    ).toEqual({ w: 0, h: 0 });
    const ended = of(await localEvents(page), 'session.ended');
    expect(ended).toHaveLength(1);
    expect(ended[0]?.payload).toMatchObject({ reason: 'wind-down' });
    await page.getByRole('button', { name: 'Okay!' }).click();
    await expect(page.getByRole('button', { name: CHILD.name, exact: true })).toBeVisible();
    await expect(page.getByTestId('sunset')).toHaveCount(0);
  });

  expect(errors).toEqual([]);
});
