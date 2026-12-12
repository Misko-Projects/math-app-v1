// The scripted play-through of #34 (`pnpm soak`; not one of CI's checks). Every run is one browser
// context on the tablet profile (960×600, touch, CPU slowed 4×), on the real clock, with the real
// narration clips, against the production topology on its own port. A run records what the probe
// sees (record.ts) and `report.mjs` measures it; the tests assert only that each step happened
// (a request reached its parade, a flow opened), never how long anything took.
//
// - `tour <grade> <workshop>`: a child whose only unmastered skill is the workshop's (as its spec
//   seeds it) plays one whole request there and goes home; three workshops per grade also walk the
//   island's flows: build, decorate, the Collection Book, the jar, a festival (one), the wind-down.
// - `plain <grade>`: a child at their own level, default settings: whatever the island recommends,
//   request after request, until the app's own wind-down. Math density comes from these.
// - `soak K`: the plain session continued, sessions back to back in one context, for 20 minutes.
// - `first-run <grade>`: a new child: the guide, the character, the island's name, the placement
//   adventure's boxes, the first home, the sunset.
//
// The child is local to the browser: no device is paired.
import { expect, type Page, test } from '@playwright/test';
import { type LocalChild, type SeedEvent, seedLocalChild } from '../fixtures/localChild';
import { probeItem } from '../fixtures/placementMirror';
import { answerByItem, answerWrong } from './answer';
import {
  buildOne,
  CHILDREN,
  decorateOne,
  endParade,
  enter,
  type Grade,
  onLevel,
  pickRequest,
  seedTour,
  setSessionMinutes,
  settleHome,
  tourMaterials,
  visitBook,
  visitJar,
  WORKSHOPS,
} from './island';
import { check, playRequest, type RequestLog } from './play';
import { Recorder } from './record';

const PASS = process.env.SOAK_PASS ?? 'measured';
const GRADES: Grade[] = ['K', '2'];
/** The workshops whose tour also walks the island's flows (three per grade, on level). */
const FULL_TOUR: Record<Grade, string[]> = {
  K: ['lantern-grove', 'ten-boat-dock', 'clock-tower'],
  '2': ['brick-factory', 'market', 'weigh-station'],
};
/** The full tour that also has a festival on. */
const FESTIVAL: Record<Grade, string> = { K: 'lantern-grove', '2': 'market' };

const runName = (...parts: string[]) => [PASS, ...parts].join('-');

/** A week of play and a festival on, eight of its ten items done (as festival.spec seeds it). */
function festivalOn(childId: string): SeedEvent[] {
  const DAY = 24 * 3600;
  const days: SeedEvent[] = Array.from({ length: 7 }, (_, d) => ({
    type: 'session.started',
    childId,
    payload: { sessionId: `soak-day-${d}`, budgetMinutes: 20, trigger: 'child' },
    at: 200 + d * DAY,
  }));
  const T = 200 + 6 * DAY + 100;
  return [
    ...days,
    {
      type: 'festival.started',
      childId,
      payload: { festivalId: 'lantern-night', kind: 'festival', occurrence: 1 },
      at: T,
    },
    ...Array.from({ length: 8 }, (_, i) => ({
      type: 'festival.item',
      childId,
      payload: { festivalId: 'lantern-night', occurrence: 1, itemId: `earlier-${i}` },
      at: T + 1 + i,
    })),
  ];
}

/** Plays the open request to its parade and back to the island; drains the probe after. */
async function oneRequest(
  page: Page,
  rec: Recorder,
  how: 'first' | 'recommended' | 'festival',
  makes: string[] = [],
  place?: string,
  wrongEvery = Number(process.env.SOAK_WRONG_EVERY ?? 3),
): Promise<RequestLog> {
  let picked: { id: string | null; workshop: string; matched?: boolean } = {
    id: null,
    workshop: 'festival',
  };
  if (how !== 'festival') {
    // What the island offered (the report says why a request went where it went).
    const offered = await page
      .getByTestId('requests')
      .locator('li')
      .evaluateAll((lis) =>
        lis.map((li) =>
          Array.from(li.querySelectorAll('[data-picture]'), (p) => p.getAttribute('data-picture')),
        ),
      )
      .catch(() => []);
    await rec.note('offered', offered);
    picked = await pickRequest(page, how, makes, place);
  }
  await rec.note('request-start', picked);
  const log = await playRequest(page, {
    wrongEvery,
    dump: (name, body) => rec.dump(name, body),
    shot: (label) => rec.shot(label),
    tick: () => rec.drain(),
  });
  log.requestId = picked.id;
  log.matched = picked.matched;
  if (how !== 'festival') log.workshop = picked.workshop;
  await rec.note('request-end', log);
  if (log.end === 'summary') {
    await page.waitForTimeout(1500);
    await rec.shot('parade');
    await endParade(page);
    await rec.note('parade-end');
  }
  await rec.drain();
  return log;
}

/** Waits for the sunset (the session's budget, or the end of the first day), then its end. */
async function untilSunsetEnds(page: Page, rec: Recorder, polls = 2400): Promise<boolean> {
  const sunset = page.getByTestId('sunset');
  let seen = false;
  let ended = false;
  for (let i = 0; i < polls; i += 1) {
    if ((await sunset.count()) > 0) {
      if (!seen) await rec.note('sunset');
      if (!seen) {
        await page.waitForTimeout(1500);
        await rec.shot('sunset');
      }
      seen = true;
      const button = sunset.getByRole('button').last();
      if (await button.isVisible().catch(() => false)) {
        await page.waitForTimeout(4000);
        await button.click().catch(() => {});
      }
    } else if (seen) {
      ended = true;
      break;
    }
    if (i % 40 === 0) await rec.drain();
    await page.waitForTimeout(250);
  }
  // Ended only when the sunset was seen and then left the screen; still showing is not an end.
  await rec.note('sunset-end', { seen, ended });
  return ended;
}

/** A context's page, recorded. */
async function recorded(page: Page, meta: ConstructorParameters<typeof Recorder>[1]) {
  const rec = new Recorder(page, meta);
  await rec.start();
  return rec;
}

for (const grade of GRADES) {
  for (const w of WORKSHOPS) {
    test(`tour ${grade} ${w.id}`, async ({ page }) => {
      test.setTimeout(20 * 60_000);
      // SOAK_FULL=0: the request only (the screenshot pass), no build-to-sunset tour.
      const full = process.env.SOAK_FULL !== '0' && FULL_TOUR[grade].includes(w.id);
      const rec = await recorded(page, {
        run: runName('tour', grade, w.id),
        kind: 'tour',
        grade,
        workshop: w.id,
        pass: PASS,
      });
      try {
        const child = CHILDREN[grade];
        // The full tour's materials and festival history go in the same seed as the workshop's
        // setup (a second seed call would overwrite its first events).
        await seedTour(
          page,
          grade,
          w,
          full
            ? [tourMaterials(child.id), ...(FESTIVAL[grade] === w.id ? festivalOn(child.id) : [])]
            : [],
        );
        if (full) {
          // The shortest session a parent can set: the wind-down comes after the tour.
          await setSessionMinutes(page, child.id, 5);
        }
        await rec.note('meta', { onLevel: onLevel(w) === grade, skill: w.skill, full });
        await enter(page, child.name);
        await rec.note('home');
        await rec.heap('start');
        expect(await settleHome(page)).not.toBeNull();
        await rec.shot('arrival');
        await page.waitForTimeout(2000);
        const log = await oneRequest(page, rec, 'first', w.makes);
        // Where the island sent it is measured, not asserted: a request elsewhere is a finding.
        await rec.note('routed', { wanted: w.id, playedIn: log.workshop });
        expect(log.end, log.stuck ?? '').toBe('summary');
        await settleHome(page);
        await rec.note('home-again');
        await page.waitForTimeout(2000);
        await rec.shot('home-again');
        if (full) {
          await rec.note('build', await buildOne(page));
          await settleHome(page);
          await rec.note('decorate', await decorateOne(page));
          await settleHome(page);
          await visitBook(page);
          await rec.note('book');
          await rec.note('jar', await visitJar(page));
          await rec.drain();
          if (FESTIVAL[grade] === w.id) {
            const sign = page.getByTestId('festival-sign');
            if ((await sign.count()) > 0) {
              await sign.click();
              const scene = page.getByTestId('festival-scene');
              await expect(scene).toBeVisible();
              await page.waitForTimeout(1500);
              await scene.getByRole('button', { name: /help/i }).click();
              const f = await oneRequest(page, rec, 'festival');
              await rec.note('festival', { end: f.end, items: f.items.length });
              await settleHome(page);
            } else await rec.note('festival', 'no festival sign on the island');
          }
          // Idle time does not count toward the session: play on to the wind-down.
          await plainSession(page, rec);
          expect(await untilSunsetEnds(page, rec)).toBe(true);
        }
        await rec.heap('end');
      } finally {
        await rec.save();
      }
    });
  }

  // The acceptance (#34, `pnpm soak:accept`): one request in each workshop the grade plays at
  // its level, then the island's own exit, so the session ends and `session.ended` gives the
  // app's math density; the app's first-problem measure gives tap -> first widget.
  for (const w of WORKSHOPS.filter((x) => onLevel(x) === grade)) {
    test(`accept tour ${grade} ${w.id}`, async ({ page }) => {
      test.setTimeout(15 * 60_000);
      const rec = await recorded(page, {
        run: runName('accept', grade, w.id),
        kind: 'tour',
        grade,
        workshop: w.id,
        pass: PASS,
      });
      try {
        await seedTour(page, grade, w, []);
        await rec.note('meta', {
          onLevel: true,
          skill: w.skill,
          full: false,
          accept: true,
          // The child seeded: the grade's advanced child, or one not marked advanced (island.ts).
          advanced: w.advanced !== false && CHILDREN[grade].advanced === true,
        });
        await enter(page, CHILDREN[grade].name);
        await rec.note('home');
        expect(await settleHome(page)).not.toBeNull();
        await page.waitForTimeout(2000);
        // Its card: one showing its material, or for a workshop that makes none of its own, one
        // whose place tag is its building.
        const log = await oneRequest(page, rec, 'first', w.makes, `building/${w.id}`);
        await rec.note('routed', { wanted: w.id, playedIn: log.workshop, matched: log.matched });
        // The request played is one for this workshop's material, never a stand-in card.
        expect(log.matched, `a request card for ${w.id}`).toBe(true);
        expect(log.end, log.stuck ?? '').toBe('summary');
        expect(await settleHome(page)).not.toBeNull();
        // Back on the island: a film of the request (#34) runs from request-start to here.
        await rec.note('home-again');
        await page.waitForTimeout(1500);
        // The island's exit: the session ends (`child-exit`) and the picker shows.
        await page.getByTestId('child-home').getByRole('button', { name: 'All done' }).click();
        await expect(
          page.getByRole('button', { name: CHILDREN[grade].name, exact: true }),
        ).toBeVisible({ timeout: 60_000 });
        await rec.note('session-ended');
      } finally {
        await rec.save();
      }
    });
  }

  test(`plain ${grade}`, async ({ page }) => {
    test.setTimeout(45 * 60_000);
    const rec = await recorded(page, {
      run: runName('plain', grade),
      kind: 'plain',
      grade,
      workshop: null,
      pass: PASS,
    });
    try {
      await seedLocalChild(page, CHILDREN[grade]);
      await enter(page, CHILDREN[grade].name);
      await rec.heap('start');
      await plainSession(page, rec);
      expect(await untilSunsetEnds(page, rec)).toBe(true);
      await rec.heap('end');
    } finally {
      await rec.save();
    }
  });

  test(`first-run ${grade}`, async ({ page }) => {
    test.setTimeout(30 * 60_000);
    const rec = await recorded(page, {
      run: runName('first-run', grade),
      kind: 'first-run',
      grade,
      workshop: null,
      pass: PASS,
    });
    try {
      const child: LocalChild = {
        ...CHILDREN[grade],
        guide: null,
        avatarMade: false,
        placement: true,
      };
      await seedLocalChild(page, child);
      await rec.note('meta', { advanced: child.advanced === true });
      await firstRun(page, rec, child);
    } finally {
      await rec.save();
    }
  });
}

/** Request after request, as the island recommends, until the sunset shows. */
// The demo of #35 (issue #35's fourth criterion): one request per grade, as a child plays it, at
// real speed for a video (SOAK_VIDEO=1 SOAK_CPU=1 SOAK_PASS=demo; the README says how). It plans
// its own single wrong answer (the first item), whatever SOAK_WRONG_EVERY says. The welcome, the Profile Picker, the island and its request cards, one
// request in its workshop (the first item answered wrong once, the others right), the parade,
// and the island again with the Storehouse opened. Any console error or page error fails it.
const DEMO: Record<Grade, string> = { K: 'lantern-grove', '2': 'market' };
for (const grade of GRADES)
  test(`demo ${grade}`, async ({ page }) => {
    test.setTimeout(15 * 60_000);
    const w = WORKSHOPS.find((x) => x.id === DEMO[grade]);
    if (!w) throw new Error(`no workshop ${DEMO[grade]}`);
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300));
    });
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 300)));
    const rec = await recorded(page, {
      run: runName('demo', grade),
      kind: 'tour',
      grade,
      workshop: w.id,
      pass: PASS,
    });
    try {
      const child = CHILDREN[grade];
      await seedTour(page, grade, w, []);
      await rec.note('welcome');
      await page.waitForTimeout(1500);
      await page.getByTestId('tap-to-start').click();
      const name = page.getByRole('button', { name: child.name, exact: true });
      await expect(name).toBeVisible();
      await rec.note('picker');
      await page.waitForTimeout(3000);
      await name.click();
      await expect(page.getByTestId('child-home')).toBeVisible({ timeout: 30_000 });
      expect(await settleHome(page)).not.toBeNull();
      await rec.note('home');
      // The island and its request cards, long enough to be seen.
      await page.waitForTimeout(6000);
      const log = await oneRequest(page, rec, 'first', w.makes, undefined, Number.MAX_SAFE_INTEGER);
      expect(log.end, log.stuck ?? '').toBe('summary');
      // The demo shows exactly one wrong answer, as the app logged it, and the drawn cue visible
      // after it (a planned wrong guess that turned out right would leave none).
      const wrong = log.items.filter((it) => it.tries.includes(false));
      expect(
        log.items.flatMap((it) => it.tries).filter((t) => !t),
        'one wrong try logged',
      ).toHaveLength(1);
      expect(wrong[0]?.reacted.wrongSeen ?? 0, 'the wrong-answer cue was seen').toBeGreaterThan(0);
      await settleHome(page);
      await rec.note('home-again');
      await page.waitForTimeout(2500);
      await page.getByTestId('storehouse-open').click();
      await rec.note('storehouse');
      await page.waitForTimeout(5000);
      await rec.note('demo-end');
      expect(errors, 'no console or page error during the demo').toEqual([]);
    } finally {
      await rec.save();
    }
  });

async function plainSession(page: Page, rec: Recorder): Promise<number> {
  let played = 0;
  for (let i = 0; i < 40; i += 1) {
    const home = await settleHome(page, 2400);
    if (home === null) break;
    await page.waitForTimeout(2000);
    if ((await page.getByTestId('sunset').count()) > 0) break;
    const log = await oneRequest(page, rec, 'recommended');
    played += 1;
    if (log.end === 'stuck') {
      // The script could not finish this request: the child's own way out (Go home), then on.
      await rec.note('stuck', log.stuck);
      const home = page.getByRole('button', { name: 'Go home' }).first();
      if (!(await home.isVisible().catch(() => false))) break;
      await home.click();
      await rec.note('left-stuck-request');
      continue;
    }
    if (log.end === 'sunset') break;
  }
  return played;
}

for (const grade of GRADES)
  test(`soak ${grade}`, async ({ page }) => {
    const minutes = Number(process.env.SOAK_MINUTES ?? 20);
    test.setTimeout((minutes + 25) * 60_000);
    const rec = await recorded(page, {
      run: runName('soak', grade),
      kind: 'soak',
      grade,
      workshop: null,
      pass: PASS,
    });
    try {
      const child = CHILDREN[grade];
      await seedLocalChild(page, child);
      await rec.heap('start');
      const until = Date.now() + minutes * 60_000;
      let sessions = 0;
      // The loop's length is the soak's length: nothing is asserted on time.
      while (Date.now() < until) {
        // The picker (after a sunset), behind "Tap to start" only the first time.
        const card = page.getByRole('button', { name: child.name, exact: true });
        const start = page.getByTestId('tap-to-start');
        await expect(start.or(card).first()).toBeVisible({ timeout: 60_000 });
        if (await start.isVisible()) await start.click();
        await card.click();
        await expect(page.getByTestId('child-home')).toBeVisible({ timeout: 30_000 });
        await plainSession(page, rec);
        expect(await untilSunsetEnds(page, rec)).toBe(true);
        sessions += 1;
        await rec.heap(`session ${sessions} end`);
      }
      await rec.note('soak', { sessions, minutes });
      await rec.heap('end');
    } finally {
      await rec.save();
    }
  });

/** A new child's first day: guide, character, the island's name, the boxes, the first home. */
async function firstRun(page: Page, rec: Recorder, child: LocalChild) {
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: child.name, exact: true }).click();
  await rec.note('picked');
  const chooser = page.getByTestId('guide-chooser');
  await expect(chooser).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3000);
  await rec.shot('guide-chooser');
  await page.getByRole('button', { name: 'Shelly, the turtle' }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: "Let's go!" }).click();
  await rec.note('guide-chosen');
  const creator = page.getByTestId('creator');
  await expect(creator).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3000);
  await rec.shot('creator');
  await creator.getByRole('tab', { name: 'Your buddy', exact: true }).click();
  await page.waitForTimeout(1500);
  await creator.getByRole('radiogroup', { name: 'Pick a buddy' }).getByRole('radio').nth(1).click();
  await page.waitForTimeout(1500);
  await creator.getByRole('button', { name: 'Done!' }).click();
  await rec.note('creator-done');
  const sheet = page.getByTestId('name-sheet');
  await expect(sheet).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3000);
  await rec.shot('name-sheet');
  await sheet.locator('[data-island-name]').first().click();
  await page.waitForTimeout(1500);
  await sheet.getByRole('button', { name: 'Okay!' }).click();
  await rec.note('named');
  await expect(page.getByTestId('placement-invite')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2500);
  await rec.shot('invite');
  await page.getByRole('button', { name: "Let's sort!" }).click();
  await expect(page.getByTestId('placement-invite')).toHaveCount(0, { timeout: 30_000 });
  await rec.note('sorting');
  const stage = page.getByTestId('pier-stage');
  const boxes = { answered: 0, skipped: 0, unanswered: [] as string[] };
  for (let i = 0; i < 40; i += 1) {
    const screen = await placementScreen(page);
    if (screen !== 'probe') break;
    await page.waitForTimeout(1500);
    const probe = page.getByTestId('placement-probe');
    const template = (await probe.getAttribute('data-template')) ?? '';
    const seed = Number(await probe.getAttribute('data-seed'));
    const format = (await stage.locator('.ni-widget').first().getAttribute('data-format')) ?? '?';
    const item = probeItem(template, seed);
    await rec.shot('first-box');
    const ok = await answerByItem(stage, item).catch(() => false);
    if (ok) {
      await check(stage);
      boxes.answered += 1;
    } else {
      boxes.unanswered.push(`${format}:${template}`);
      rec.dump(`firstrun-${format}-${template}`, await stage.innerHTML().catch(() => ''));
      const skip = page.getByRole('button', { name: "I haven't learned this" });
      if ((await skip.count()) > 0) await skip.click();
      else {
        await answerWrong(stage, format);
        await check(stage);
      }
      boxes.skipped += 1;
    }
    await page.waitForTimeout(500);
    if (i % 4 === 3) await rec.drain();
  }
  await rec.note('boxes', boxes);
  // The rest screen, then the first build from the sheet that opens by itself.
  for (let i = 0; i < 240; i += 1) {
    if (
      await page
        .getByTestId('build-sheet')
        .isVisible()
        .catch(() => false)
    )
      break;
    const go = page.getByTestId('placement-rest').getByRole('button').last();
    if (await go.isVisible().catch(() => false)) {
      await page.waitForTimeout(2000);
      await rec.shot('rest');
      await go.click().catch(() => {});
    }
    await page.waitForTimeout(250);
  }
  await rec.note('build-sheet');
  await page.waitForTimeout(2500);
  await rec.shot('build-sheet');
  await page.getByTestId('build-pointed').getByRole('button').click({ force: true });
  const plots = page.locator('[data-testid="plot-targets"] button');
  if (
    await plots
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false)
  )
    await plots.first().click();
  await rec.note('built');
  expect(await untilSunsetEnds(page, rec)).toBe(true);
}

/** The adventure's screen now (on the real clock): probe, invite, rest, done, home, or null. */
async function placementScreen(page: Page): Promise<string | null> {
  for (let i = 0; i < 480; i += 1) {
    const s = await page.evaluate(() => {
      const has = (id: string) => document.querySelector(`[data-testid="${id}"]`) !== null;
      const phase = document
        .querySelector('[data-testid="placement-probe"] [data-testid="pier"]')
        ?.getAttribute('data-phase');
      if (phase === 'answer') return 'probe';
      // A probe on screen in another phase (loading, checking): keep polling.
      if (has('placement-probe')) return null;
      if (has('placement-invite')) return 'invite';
      if (has('placement-rest')) return 'rest';
      if (has('placement-done')) return 'done';
      if (has('build-sheet')) return 'build';
      if (has('child-home')) return 'home';
      return null;
    });
    if (s) return s;
    await page.waitForTimeout(250);
  }
  return null;
}
