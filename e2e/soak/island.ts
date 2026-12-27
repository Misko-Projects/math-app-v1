// The island side of the scripted play-through (#34): which request each workshop gets and how it
// is seeded (as the workshop specs seed theirs), the two children, and the flows walked between
// requests (home, build, decorate, the Collection Book, the jar, the wind-down).
import { expect, type Page } from '@playwright/test';
import {
  type LocalChild,
  type SeedEvent,
  seedLocalChild,
  seedLocalEvents,
} from '../fixtures/localChild';
import { pastAttempt, skillIds } from '../fixtures/placementMirror';

export type Grade = 'K' | '2';

/** An advanced kindergartner and an advanced second-grader (the two children of the trial). */
export const CHILDREN: Record<Grade, LocalChild> = {
  K: { id: '019c0000-0000-7000-8000-0000000534a1', name: 'Kit', grade: 'K', advanced: true },
  '2': { id: '019c0000-0000-7000-8000-0000000534a2', name: 'Tess', grade: '2', advanced: true },
};

export interface WorkshopPlan {
  id: string;
  /** The one skill left unmastered: the request the home recommends. */
  skill: string;
  /** The skill's grade (content): the grade that is "on level" here. */
  skillGrade: 'K' | '1' | '2' | '3';
  /** What the workshop makes (05 §4): its request card shows these pictures. */
  makes?: string[];
  /** Built before the child arrives (none: a workshop that works from the start, or the pier). */
  build: string | null;
  /** An earlier practice try on this template: the request opens with practice, not the lesson. */
  past?: string;
  /**
   * The skills a parent marked mastered (default: every skill but `skill`). The two workshops that
   * work from the start get a new child's request as their specs seed it.
   */
  mastered?: string[];
  /**
   * The child not marked advanced, as the workshop's own spec seeds it: an advanced child's grade
   * prior is a grade up (04 §5), and with it the planner sends these requests to another workshop.
   */
  advanced?: false;
  /** Extra events (the orchard's placement, the first home). */
  extra?: (childId: string) => SeedEvent[];
}

const placed = (childId: string, id: string, plot: [number, number]): SeedEvent => ({
  type: 'building.placed',
  childId,
  payload: { instanceId: id, buildingId: id, plot },
});

/**
 * The fourteen, each with the skill its own e2e spec plays (the route the specs prove), except the
 * pier: a skill no built workshop hosts goes there (05 §4), here telling time without the tower.
 */
export const WORKSHOPS: WorkshopPlan[] = [
  {
    id: 'road-crew',
    makes: ['stone'],
    skill: 'CNT.01',
    skillGrade: 'K',
    build: null,
    mastered: [],
  },
  {
    id: 'lantern-grove',
    makes: ['light'],
    skill: 'SUB.01',
    skillGrade: 'K',
    build: null,
    mastered: ['CNT.01'],
    advanced: false,
  },
  {
    id: 'ten-boat-dock',
    makes: ['plank'],
    skill: 'CPS.03',
    skillGrade: 'K',
    build: 'ten-boat-dock',
    extra: (c) => [placed(c, 'shell-cottage', [3, 4])],
    advanced: false,
  },
  {
    id: 'treasure-beach',
    makes: ['gem'],
    skill: 'CMP.04',
    skillGrade: '1',
    build: 'treasure-beach',
  },
  {
    id: 'brick-factory',
    makes: ['brick'],
    skill: 'MDA.15',
    skillGrade: '2',
    build: 'brick-factory',
  },
  {
    id: 'garden-terraces',
    makes: ['produce'],
    skill: 'MUL.07',
    skillGrade: '3',
    build: 'garden-terraces',
  },
  {
    id: 'bakery',
    makes: ['bread'],
    skill: 'MUL.12',
    skillGrade: '1',
    build: 'bakery',
    past: 'MUL.12.t1',
  },
  {
    id: 'market',
    makes: ['coin'],
    skill: 'MON.07',
    skillGrade: '3',
    build: 'market',
    past: 'MON.07.t1',
  },
  {
    id: 'clock-tower',
    makes: ['ticket'],
    skill: 'TIM.01',
    skillGrade: '1',
    build: 'clock-tower',
    past: 'TIM.01.t1',
  },
  {
    id: 'builders-yard',
    makes: ['glass', 'beam'],
    skill: 'MEA.01',
    skillGrade: 'K',
    build: 'builders-yard',
    past: 'MEA.01.t1',
  },
  {
    id: 'weigh-station',
    makes: ['rope', 'flag'],
    skill: 'ALG.07',
    skillGrade: '2',
    build: 'weigh-station',
    past: 'ALG.07.t1',
  },
  {
    id: 'rhythm-orchard',
    makes: ['fruit'],
    skill: 'ADD.02',
    skillGrade: 'K',
    build: 'rhythm-orchard',
    past: 'ADD.02.t1',
    extra: (c) => [
      placed(c, 'shell-cottage', [3, 4]),
      {
        type: 'resident.arrived',
        childId: c,
        payload: { residentId: 'hobb', homeInstanceId: 'shell-cottage', via: 'home' },
      },
      {
        type: 'placement.completed',
        childId: c,
        payload: {
          placementId: 'soak-w12',
          strand: null,
          posterior: { 'ADD.02': 0.9 },
          assumed: ['ADD.02'],
          items: 3,
          reason: 'budget',
        },
      },
    ],
  },
  {
    id: 'puzzle-tower',
    skill: 'PUZ.05',
    skillGrade: '3',
    build: 'puzzle-tower',
    past: 'PUZ.05.t1',
  },
  { id: 'practice-pier', skill: 'TIM.01', skillGrade: '1', build: null, past: 'TIM.01.t1' },
];

/** The grade a workshop's request is on level for: K and grade 1 for the kindergartner (advanced). */
export const onLevel = (w: WorkshopPlan): Grade =>
  w.skillGrade === 'K' || w.skillGrade === '1' ? 'K' : '2';

/** Opens the app once, stores the child, then the workshop's island and skills. */
export async function seedTour(
  page: Page,
  grade: Grade,
  w: WorkshopPlan,
  more: readonly SeedEvent[] = [],
): Promise<void> {
  const child = CHILDREN[grade];
  await seedLocalChild(page, w.advanced === false ? { ...child, advanced: false } : child);
  const c = child.id;
  const events: SeedEvent[] = [
    ...(w.extra?.(c) ?? []).filter(
      (e) => e.type === 'building.placed' || e.type === 'resident.arrived',
    ),
    ...(w.mastered ?? skillIds().filter((id) => id !== w.skill)).map((skillId) => ({
      type: 'skill.override',
      childId: c,
      payload: { skillId, to: 'mastered' },
    })),
    ...(w.past ? [pastAttempt(c, w.past, 0) as unknown as SeedEvent] : []),
    ...(w.extra?.(c) ?? []).filter(
      (e) => e.type !== 'building.placed' && e.type !== 'resident.arrived',
    ),
    // After the overrides: the workshop's rule holds when it is placed.
    ...(w.build ? [placed(c, w.build, [1, 2])] : []),
  ];
  // One call: seedLocalEvents numbers its ids from 1, so a second call would overwrite these.
  await seedLocalEvents(page, [...events, ...more]);
  if (w.id === 'rhythm-orchard') await dropLearnerRow(page, c);
}

/** Materials enough for a build, for the tour's build step. */
export const tourMaterials = (childId: string): SeedEvent => ({
  type: 'material.produced',
  childId,
  payload: {
    sessionId: null,
    requestId: null,
    workshopId: 'road-crew',
    materials: { stone: 40, light: 40, plank: 40 },
  },
});

/** The child's learner row cached at the first open is dropped: the next open folds the seeds. */
async function dropLearnerRow(page: Page, childId: string) {
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['projections'], 'readwrite');
          tx.onerror = () => reject(tx.error);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.objectStore('projections').delete(`skills:${id.toLowerCase()}`);
        };
      }),
    childId,
  );
  await page.goto('/');
  await expect(page.getByTestId('tap-to-start')).toBeVisible();
}

/** Sets the child's session length (minutes) in the local settings, as a parent would. */
export async function setSessionMinutes(page: Page, childId: string, minutes: number) {
  await page.evaluate(
    ({ id, minutes }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['settings'], 'readwrite');
          tx.onerror = () => reject(tx.error);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          const store = tx.objectStore('settings');
          const key = `child:${id}`;
          const got = store.get(key);
          got.onsuccess = () => {
            const value = got.result?.value ?? {
              dailyCapMinutes: null,
              quietHours: null,
              timedChallenges: false,
              captions: true,
              tapOnly: false,
              snapRadiusPx: 48,
              speakOnTap: false,
              weeklyGoal: 5,
            };
            store.put({ key, value: { ...value, sessionMinutes: minutes }, updatedAt: Date.now() });
          };
        };
      }),
    { id: childId, minutes },
  );
}

/** Tap to start, then the child's card on the picker. */
export async function enter(page: Page, name: string) {
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible({ timeout: 30_000 });
}

/**
 * Until the island takes a request: taps through what stands over it (an arrival card, the full
 * jar, a moment). Returns the cards it tapped; null when the sunset came instead.
 */
export async function settleHome(page: Page, polls = 240): Promise<string[] | null> {
  const tapped: string[] = [];
  const requests = page.getByTestId('requests').locator('[data-request]');
  for (let i = 0; i < polls; i += 1) {
    if ((await page.getByTestId('sunset').count()) > 0) return null;
    if (
      await requests
        .first()
        .isVisible()
        .catch(() => false)
    )
      return tapped;
    for (const id of ['arrival', 'jar-full-moment', 'mastery-moment', 'moment']) {
      const card = page.getByTestId(id);
      if (await card.isVisible().catch(() => false)) {
        await page.waitForTimeout(1500);
        const button = card.getByRole('button').first();
        await ((await button.count()) > 0 ? button : card).click().catch(() => {});
        tapped.push(id);
      }
    }
    const goOn = page.getByRole('button', { name: 'Go on', exact: true });
    if (await goOn.isVisible().catch(() => false)) await goOn.click().catch(() => {});
    // The festival scene after a festival request: its card, then home.
    if (
      await page
        .getByTestId('festival-scene')
        .isVisible()
        .catch(() => false)
    ) {
      const scene = page.getByTestId('festival-scene');
      const okay = scene.getByRole('button', { name: 'Okay!', exact: true });
      // The scene's own way back only: "Okay!" already returns to the island, whose exit (then
      // "Go home", "All done" since #35) leaves to "Who is playing?" and ended the full tour
      // there (#34 slice 3).
      const goHome = scene.getByRole('button', { name: 'Go home', exact: true });
      await page.waitForTimeout(1500);
      if (await okay.isVisible().catch(() => false)) {
        await okay.click().catch(() => {});
        tapped.push('festival-okay');
        await page.waitForTimeout(1000);
      }
      if (await goHome.isVisible().catch(() => false)) {
        await goHome.click().catch(() => {});
        tapped.push('festival-home');
      }
    }
    await page.waitForTimeout(250);
  }
  return tapped;
}

/** Taps the recommended request (else the first). Returns its id and workshop. */
export async function pickRequest(
  page: Page,
  which: 'first' | 'recommended',
  /** The materials of the workshop wanted: the card whose pictures show one of them. */
  makes: string[] = [],
  /**
   * For a workshop that makes nothing of its own (the Practice Pier, the Puzzle Tower's decor):
   * the card whose place tag is its building, that is a request the island routes there.
   */
  place?: string,
): Promise<{ id: string | null; workshop: string; matched: boolean }> {
  const all = page.getByTestId('requests').locator('[data-request]');
  const want = makes.length
    ? makes.map((m) => `[data-picture="material/${m}"]`).join(', ')
    : place
      ? `[data-place="${place}"]`
      : null;
  const making = want
    ? page
        .getByTestId('requests')
        .locator('li')
        .filter({ has: page.locator(want) })
        .locator('[data-request]')
    : null;
  const recommended = page.locator(
    '[data-testid="requests"] [data-request][data-recommended="true"]',
  );
  const matched = making !== null && (await making.count()) > 0;
  const card =
    making && matched
      ? making.first()
      : which === 'recommended' && (await recommended.count()) > 0
        ? recommended.first()
        : all.first();
  const id = await card.getAttribute('data-request');
  await card.click();
  await page.waitForURL(/\/workshop\//, { timeout: 30_000 });
  const workshop = /\/workshop\/([^/?#]+)/.exec(page.url())?.[1] ?? '?';
  return { id, workshop, matched };
}

/** After the parade: its "Okay!" (or whatever ends it), back on the island. */
export async function endParade(page: Page) {
  const summary = page.getByTestId('pier-summary');
  for (let i = 0; i < 240; i += 1) {
    if ((await summary.count()) === 0) return;
    const okay = summary.getByRole('button').last();
    if (await okay.isEnabled().catch(() => false)) {
      await page.waitForTimeout(800);
      await okay.click().catch(() => {});
    }
    await page.waitForTimeout(250);
  }
}

/** Builds whatever the sheet offers first (a ready card), on the first free plot. */
export async function buildOne(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  const sheet = page.getByTestId('build-sheet');
  await expect(sheet).toBeVisible();
  const pages = Number((await sheet.getAttribute('data-pages')) ?? '1');
  for (let p = 0; p < pages; p += 1) {
    const ready = sheet.locator('[data-state="ready"]').getByRole('button', { name: 'Build it' });
    if ((await ready.count()) > 0) {
      const card = await sheet.locator('[data-state="ready"]').first().getAttribute('data-card');
      await page.waitForTimeout(1200);
      await ready.first().click();
      await page.getByTestId('plot-targets').getByRole('button').first().click();
      const goOn = page.getByRole('button', { name: 'Go on', exact: true });
      // The construction plays (≤ 6 s, 05 §6): it is watched, not skipped.
      await page
        .getByTestId('construction')
        .waitFor({ state: 'detached', timeout: 60_000 })
        .catch(async () => {
          if (await goOn.isVisible()) await goOn.click();
        });
      return card ?? 'built';
    }
    if (p < pages - 1) await page.getByTestId('build-next').click();
  }
  await page
    .getByRole('button', { name: 'Close this' })
    .click()
    .catch(() => {});
  return 'nothing ready';
}

/** One piece of decor from the tray onto the island, if the tray has one. */
export async function decorateOne(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Decorate', exact: true }).click();
  const tray = page.getByTestId('decor-tray');
  await expect(tray).toBeVisible();
  const spare = tray.locator('[data-state="spare"]');
  let result = 'no decor to place';
  if ((await spare.count()) > 0) {
    await page.waitForTimeout(1000);
    await spare.first().click();
    await page.getByTestId('plot-targets').getByRole('button').first().click();
    result = 'placed';
  }
  await page.waitForTimeout(800);
  await tray.getByRole('button', { name: 'Okay!' }).click();
  return result;
}

/** The Collection Book: open, a page, listen, back, close. */
export async function visitBook(page: Page) {
  await page.getByTestId('book-open').click();
  const book = page.getByTestId('collection-book');
  await expect(book).toBeVisible();
  await page.waitForTimeout(1500);
  const met = book.locator('[data-testid="book-tile"][data-met="true"]').first();
  if ((await met.count()) > 0) {
    await met.click();
    await page.waitForTimeout(1500);
    const listen = book.getByTestId('book-listen');
    if ((await listen.count()) > 0) {
      await listen.click();
      await page.waitForTimeout(3000);
    }
    await book
      .getByTestId('book-page-back')
      .click()
      .catch(() => {});
  }
  await page.waitForTimeout(800);
  await book.getByTestId('book-close').click();
}

/** The weekly jar: a tap on it, if it is a button. */
export async function visitJar(page: Page): Promise<string> {
  const jar = page.locator('[data-testid="weekly-jar"], [data-testid="jar"]').first();
  if ((await jar.count()) === 0) return 'no jar on the island';
  await jar.click().catch(() => {});
  await page.waitForTimeout(2500);
  const close = page.getByRole('button', { name: /Okay!|Close|Go back/ }).first();
  if (await close.isVisible().catch(() => false)) await close.click().catch(() => {});
  return 'tapped';
}
