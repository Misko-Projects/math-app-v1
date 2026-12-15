import { expect, type Page, test } from '@playwright/test';
import {
  pierScreen,
  playWrongUntil,
  seedTabletChildren,
  tabletFamilySettings,
  tabletToken,
} from '../fixtures/aiPlay';
import { E2E_FAMILY, LAPTOP_STATE, openParentArea, TABLET_STATE } from '../fixtures/family';
import { localEvents, seedEvents } from '../fixtures/localChild';
import { playedWeeks } from '../fixtures/parentSeed';
import {
  drawnFaceJpeg,
  EXIF_MARKER,
  everythingTheBrowserKeeps,
  jpegFacts,
  withExif,
} from '../fixtures/photoPlay';
import { contentVersion } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { recordSpeech } from '../fixtures/recordSpeech';
import { expectNoAxeViolations } from '../support/axe';

// Golden journey 1 (09 §3): parent setup wizard → add 2 children → pair the device. Runs once per
// E2E run, in the `golden-setup` project (Android-tablet emulation), against a fresh database:
// `POST /setup` works only while no family exists (08 §2). It then pairs a second device with a
// code and opens the parent area through the gate there.
//
// Golden journey 7a (the feedback half) runs next, on the same tablet, before every other project:
// it turns the helper on and leaves it off again, so no other spec ever meets it.

test.describe.configure({ mode: 'serial' });

test('golden journey 1: fresh setup, two children, this device paired, a second device joins', async ({
  page,
  browser,
}) => {
  // Two devices load the whole app from nothing (the second in a fresh context): on a loaded CI
  // runner that once took 42 s (9.5 s usually), past the 30 s default. Same steps, same checks.
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // First run: the welcome screen.
  await page.goto('/');
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome to Number Island' }),
  ).toBeVisible();
  await page.getByRole('link', { name: /Set up our island/ }).click();

  // 1. Family: passphrase and PIN, validated before anything is sent.
  await expect(page.getByRole('heading', { name: 'Create your family' })).toBeVisible();
  await page.getByRole('button', { name: 'Next: children' }).click();
  await expect(page.getByText('Give your family a name.')).toBeVisible();
  await page.getByLabel('Family name').fill(E2E_FAMILY.familyName);
  await page.getByLabel('Parent passphrase').fill(E2E_FAMILY.passphrase);
  await page.getByLabel('Passphrase again').fill(E2E_FAMILY.passphrase);
  await page.getByLabel('Parent PIN').fill(E2E_FAMILY.pin);
  await page.getByLabel('PIN again').fill(E2E_FAMILY.pin);
  await page.getByRole('button', { name: 'Next: children' }).click();

  // 2. Children: two of them.
  await expect(page.getByRole('heading', { name: 'Who will play?' })).toBeVisible();
  for (const [i, child] of E2E_FAMILY.children.entries()) {
    if (i > 0) await page.getByRole('button', { name: '+ Add another child' }).click();
    await page.getByLabel('First name or nickname').fill(child.name);
    await page.getByLabel('Birth year').selectOption(child.birthYear);
    await page.getByText(child.grade, { exact: true }).click();
    if (child.advanced) await page.getByText('Working above grade level').click();
    await page.getByRole('button', { name: 'Add child' }).click();
    await expect(page.getByRole('list', { name: 'Children' }).getByText(child.name)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Next: this device' }).click();

  // 3. Pair this device: POST /setup creates the family and pairs it.
  await expect(page.getByRole('heading', { name: 'Pair this device' })).toBeVisible();
  await page.getByLabel('Name for this device').fill(E2E_FAMILY.deviceName);
  await page.getByRole('button', { name: 'Create our island' }).click();

  // 4. AI helpers: every feature is a switch, off. A feature the server has no key for is locked
  //    Off with what it needs. The e2e server runs the mock provider for hints, the summary and
  //    the photo; the step follows what /api/health reports.
  await expect(page.getByRole('heading', { name: 'AI helpers (optional)' })).toBeVisible();
  const health = (await (await page.request.get('/api/health')).json()) as {
    ai: { feedback: boolean; summary: boolean; vision: boolean };
  };
  const switches = page.getByRole('switch');
  await expect(switches).toHaveCount(3);
  await expect(page.locator('[role="switch"][aria-checked="true"]')).toHaveCount(0);
  const locked =
    (health.ai.feedback ? 0 : 1) + (health.ai.summary ? 0 : 1) + (health.ai.vision ? 0 : 1);
  await expect(page.locator('[role="switch"][aria-disabled="true"]')).toHaveCount(locked);
  if (!health.ai.feedback || !health.ai.summary || !health.ai.vision) {
    await expect(page.getByText(/Needs (OPENAI|ANTHROPIC)_API_KEY/).first()).toBeVisible();
  }
  await page.getByRole('button', { name: 'Save and finish' }).click();

  // 5. Ready.
  await expect(page.getByRole('heading', { name: 'Your island is ready!' })).toBeVisible();
  await expect(
    page.getByText('Mia and Leo can start playing now.', { exact: false }),
  ).toBeVisible();

  // The server has the family, this device, and (after sync) both children.
  const devices = await page.request.get('/api/devices');
  expect(devices.status()).toBe(200);
  expect(
    ((await devices.json()) as { devices: { name: string }[] }).devices.map((d) => d.name),
  ).toEqual([E2E_FAMILY.deviceName]);
  await expect
    .poll(async () => {
      const res = await page.request.get('/api/export');
      if (!res.ok()) return [];
      const file = (await res.json()) as {
        profiles: { name: string; grade: string; advanced: boolean }[];
      };
      return file.profiles.map((p) => `${p.name}:${p.grade}:${p.advanced}`).sort();
    })
    .toEqual(['Leo:2:true', 'Mia:K:false']);

  // Pairing an additional device by code.
  await page.getByRole('button', { name: 'Pair another device' }).click();
  const code = await page.getByTestId('pair-code').getAttribute('data-code');
  expect(code).toMatch(/^\d{6}$/);

  const laptop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const second = await laptop.newPage();
  await second.goto('/');
  await expect(second).toHaveURL(/\/welcome$/);
  await second.getByRole('link', { name: /Join with a code/ }).click();
  await second.getByLabel('Pairing code').fill(code as string);
  await second.getByLabel('Name for this device').fill('Laptop');
  await second.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(second).not.toHaveURL(/\/(welcome|join)$/);

  // The second device has the family: through the parent gate, its parent area lists both children.
  await openParentArea(second);
  await second.getByRole('link', { name: 'Family and this device' }).click();
  await expect(second.getByText(/^(Mia and Leo|Leo and Mia) play on this island\.$/)).toBeVisible();
  // Golden journey 6 opens both devices again (no new pairing, 08 §2 rate limit).
  await laptop.storageState({ path: LAPTOP_STATE, indexedDB: true });
  await laptop.close();

  // Golden journey 7a starts from this paired tablet (no new pairing, 08 §2 rate limit).
  await page.context().storageState({ path: TABLET_STATE, indexedDB: true });
  expect(errors).toEqual([]);
});

/** A child kept on this tablet only: the family on the server never has her. */
const ADA = { id: '019c0000-0000-7000-8000-0000000007a1', name: 'Ada', grade: 'K' } as const;
/** The e2e server's mock provider answers a text-mode request with this line. */
const MOCK_LINE = "Let's look again together.";

/** Asks the server for a line as the tablet would; true when it answers with one in `mode`. */
async function serverAnswers(page: Page, token: string, mode: 'text' | null): Promise<boolean> {
  const res = await page.request.post('/api/ai/feedback', {
    headers: { authorization: `Bearer ${token}` },
    data: {
      ageBand: '5-6',
      grade: 'K',
      skill: { id: 'CPS.03', name: 'Partners of 10' },
      item: {
        format: 'tenframe-fill',
        tier: 'pictorial',
        promptText: '7 and how many make 10?',
        params: { a: 7 },
      },
      correctAnswer: '3',
      childResponse: '4',
      attemptNo: 1,
      matchedMisconceptions: [],
      misconceptionLibrary: [],
      recentPattern: { sameSkillWrongInRow: 1 },
      phraseBank: ['ph.frame.empty-boxes'],
    },
  });
  const body = (await res.json()) as { feedback: { mode: string } | null };
  return mode === null ? body.feedback === null : body.feedback?.mode === mode;
}

async function openSettings(page: Page) {
  await openParentArea(page);
  await page.getByRole('link', { name: 'Settings' }).first().click();
  const group = page.getByTestId('ai-help');
  await group.scrollIntoViewIfNeeded();
  return group;
}

test.describe('golden journey 7a', () => {
  test.use({ storageState: TABLET_STATE });

  test('golden journey 7a: AI feedback on and off, with the mock provider', async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const asked: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/api/ai/feedback')) asked.push(r.url());
    });
    await quietNarration(page);
    const said = await recordSpeech(page);
    await page.goto('/');
    const token = await tabletToken(page);
    // The family document as journey 1 left it (hints off), to put back on the server at the end.
    const family = await tabletFamilySettings(page);

    try {
      await test.step('the parent turns the hints on in Settings, in text mode', async () => {
        const group = await openSettings(page);
        const hints = group.getByRole('switch', { name: /^Hints from / });
        await hints.click();
        await expect(hints).toHaveAttribute('aria-checked', 'true');
        const text = group.getByRole('radio', { name: /Its own short sentences/ });
        await text.click();
        await expect(text).toBeChecked();
        await expect(group.getByText(/This server uses a test stand in/).first()).toBeVisible();
        await expectNoAxeViolations(page, 'Settings, AI help on');
        // The consent is posted and the family switch synced: the server answers in text mode.
        await expect.poll(() => serverAnswers(page, token, 'text'), { timeout: 30_000 }).toBe(true);
      });

      // From here nothing reaches the server's sync: Ada stays on this tablet.
      await page.route('**/api/sync', (route) => route.abort('internetdisconnected'));
      await seedTabletChildren(page, [ADA]);

      await test.step('a wrong answer brings the helper: its introduction, then its line, said', async () => {
        await playWrongUntil(page, ADA.name, async (screen) => screen === 'helper');
        const helper = page.getByTestId('ai-helper');
        await expect(helper).toHaveAttribute('data-showing', 'intro');
        await expect(helper).toHaveAttribute('data-showing', 'line', { timeout: 15_000 });
        await expect(helper).toContainText(MOCK_LINE);
        await expect.poll(said, { timeout: 10_000 }).toContain(MOCK_LINE);
        await page.getByTestId('pier').getByRole('button', { name: 'Go home' }).click();
      });

      await test.step('the AI log has the line', async () => {
        const group = await openSettings(page);
        await group.getByRole('link', { name: /^See what .+ said$/ }).click();
        const log = page.getByTestId('ai-log');
        await expect(log).toBeVisible();
        await page
          .getByRole('group', { name: 'Whose lines' })
          .getByText(ADA.name, { exact: true })
          .click();
        await expect(page.getByRole('radio', { name: ADA.name })).toBeChecked();
        await expect(log.getByText(`“${MOCK_LINE}”`)).toBeVisible();
        await expect(log.getByText(/Kept for 90 days, on this tablet only/)).toBeVisible();
        await expectNoAxeViolations(page, 'the AI log');
      });

      await test.step('the parent turns the hints off: the same play has only the game’s own feedback', async () => {
        const group = await openSettings(page);
        const hints = group.getByRole('switch', { name: /^Hints from / });
        await hints.click();
        await expect(hints).toHaveAttribute('aria-checked', 'false');
        // The consent is withdrawn at once: the server answers nothing.
        await expect.poll(() => serverAnswers(page, token, null), { timeout: 15_000 }).toBe(true);
        asked.length = 0;
        await playWrongUntil(page, ADA.name, async (screen) => screen === 'feedback');
        // Past the helper's 5 s window: still no helper, and no request was made.
        await page.waitForTimeout(6000);
        await expect(page.getByTestId('ai-helper')).toHaveCount(0);
        expect(['feedback', 'answer']).toContain(await pierScreen(page));
        expect(asked).toEqual([]);
      });
    } finally {
      // The family switch off on the server too, without Ada: the other projects never meet the
      // helper.
      const res = await page.request.post('/api/sync', {
        headers: { authorization: `Bearer ${token}` },
        data: {
          cursor: null,
          events: [],
          profiles: [],
          settings: [
            {
              key: 'family',
              value: { ...family.value, 'ai.feedback': false },
              updatedAt: Date.now(),
            },
          ],
        },
      });
      expect(res.status()).toBe(200);
      await page.request.post('/api/ai/consent', {
        data: { feedback: false, parentSummary: false, avatarPhoto: false },
      });
    }
    expect(errors).toEqual([]);
  });

  test('golden journey 7a: the weekly summary, AI off then on, with the mock provider', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const asked: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/api/ai/parent-summary')) asked.push(r.url());
    });
    await quietNarration(page);
    await page.goto('/');
    const token = await tabletToken(page);
    const family = await tabletFamilySettings(page);
    /** The family switch on the server, as a tablet's sync would leave it. */
    const serverSwitch = async (on: boolean) => {
      const res = await page.request.post('/api/sync', {
        headers: { authorization: `Bearer ${token}` },
        data: {
          cursor: null,
          events: [],
          profiles: [],
          settings: [
            {
              key: 'family',
              value: { ...family.value, 'ai.parentSummary': on },
              updatedAt: Date.now(),
            },
          ],
        },
      });
      expect(res.status()).toBe(200);
    };

    // Nothing reaches the server's sync from here: Ben and his weeks stay on this tablet.
    await page.route('**/api/sync', (route) => route.abort('internetdisconnected'));
    await seedTabletChildren(page, [SUMMARY_CHILD]);
    const day = 86_400_000;
    const d = new Date();
    const monday =
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) -
      ((d.getUTCDay() + 6) % 7) * day;
    await seedEvents(
      page,
      playedWeeks(
        {
          id: SUMMARY_CHILD.id,
          skills: ['MDA.01', 'MDA.12', 'PV.03', 'MUL.01'],
          mistakes: ['MC.borrow-no-decrement'],
        },
        monday + 2 * 3_600_000,
        { seed: 5, weeks: 3 },
      ),
      contentVersion(),
    );
    await page.reload();

    const overview = async () => {
      await openParentArea(page);
      await page.getByRole('link', { name: 'Overview' }).first().click();
      await page
        .getByRole('group', { name: 'Whose week' })
        .getByText(SUMMARY_CHILD.name, { exact: true })
        .click();
      const card = page.getByTestId('weekly-summary');
      await expect(card).toBeVisible();
      return card;
    };
    const text = page.getByTestId('weekly-summary-text');

    try {
      await test.step('AI off: the summary made by Number Island, and nothing is asked', async () => {
        const card = await overview();
        await expect(text).toHaveAttribute('data-source', 'template');
        await expect(card.getByText('Made by Number Island from last week’s play.')).toBeVisible();
        await expect(card).not.toContainText('written by AI');
        await expectNoAxeViolations(page, 'the Overview with the weekly summary');
        expect(asked).toEqual([]);
      });

      await test.step('the parent turns the summary on in Settings', async () => {
        const group = await openSettings(page);
        const sw = group.getByRole('switch', { name: SUMMARY_SWITCH });
        await sw.click();
        await expect(sw).toHaveAttribute('aria-checked', 'true');
        await expect(page.getByTestId('ai-summary')).toContainText('At most one request a week');
        await expectNoAxeViolations(page, 'Settings, weekly summary on');
        await serverSwitch(true);
      });

      await test.step('AI on: the mock provider’s wording, said to be written by AI, asked once', async () => {
        const card = await overview();
        await expect(text).toHaveAttribute('data-source', 'ai', { timeout: 30_000 });
        await expect(text).toContainText(`A steady week of maths for ${SUMMARY_CHILD.name}.`);
        await expect(card.getByText(/^Written by AI from last week’s numbers\./)).toBeVisible();
        await card.getByRole('button', { name: 'Show the version made by Number Island' }).click();
        await expect(text).toHaveAttribute('data-source', 'template');
        expect(asked).toHaveLength(1);
        // Reopened: the saved wording, with no second request.
        await page.getByRole('link', { name: 'Settings' }).first().click();
        await overview();
        await expect(text).toHaveAttribute('data-source', 'ai');
        expect(asked).toHaveLength(1);
      });

      await test.step('turned off: the summary made by Number Island again', async () => {
        const group = await openSettings(page);
        const sw = group.getByRole('switch', { name: SUMMARY_SWITCH });
        await sw.click();
        await expect(sw).toHaveAttribute('aria-checked', 'false');
        await overview();
        await expect(text).toHaveAttribute('data-source', 'template');
        expect(asked).toHaveLength(1);
      });
    } finally {
      // Off on the server too: the other projects never meet the AI summary.
      await serverSwitch(false);
      await page.request.post('/api/ai/consent', { data: { parentSummary: false } });
    }
    expect(errors).toEqual([]);
  });
});

test.describe('golden journey 7b', () => {
  test.use({ storageState: TABLET_STATE });

  test('golden journey 7b: a look from a drawn photo, with the mock provider; the child confirms it', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const sent: Buffer[] = [];
    page.on('request', (r) => {
      if (!r.url().includes('/api/ai/avatar-from-photo')) return;
      const body = r.postDataJSON() as { photo: { data: string } };
      sent.push(Buffer.from(body.photo.data, 'base64'));
    });
    await quietNarration(page);
    await page.goto('/');
    const token = await tabletToken(page);
    const family = await tabletFamilySettings(page);
    const serverSwitch = async (on: boolean) => {
      const res = await page.request.post('/api/sync', {
        headers: { authorization: `Bearer ${token}` },
        data: {
          cursor: null,
          events: [],
          profiles: [],
          settings: [
            {
              key: 'family',
              value: { ...family.value, 'ai.avatarPhoto': on },
              updatedAt: Date.now(),
            },
          ],
        },
      });
      expect(res.status()).toBe(200);
    };

    // Nothing reaches the server's sync from here: Cy and the look stay on this tablet.
    await page.route('**/api/sync', (route) => route.abort('internetdisconnected'));
    await seedTabletChildren(page, [PHOTO_CHILD]);
    await page.reload();
    const photo = withExif(await drawnFaceJpeg(page));
    expect(photo.includes(Buffer.from(EXIF_MARKER))).toBe(true);

    try {
      await test.step('the parent turns the photo switch on in Settings', async () => {
        const group = await openSettings(page);
        const photoGroup = page.getByTestId('ai-photo');
        const sw = photoGroup.getByRole('switch', { name: PHOTO_SWITCH });
        await sw.click();
        await expect(sw).toHaveAttribute('aria-checked', 'true');
        await expect(photoGroup).toContainText('At most 3 photos a day.');
        await expect(group).toBeVisible();
        await expectNoAxeViolations(page, 'Settings, look from a photo on');
        await serverSwitch(true);
      });

      await test.step('the privacy note comes before any photo is chosen', async () => {
        await page
          .getByTestId('ai-photo')
          .getByRole('link', { name: 'Make a look from a photo' })
          .click();
        await page
          .getByRole('group', { name: 'Whose look' })
          .getByText(PHOTO_CHILD.name, { exact: true })
          .click();
        const note = page.getByTestId('photo-privacy');
        await expect(note).toContainText('not kept on this device or on your Number Island server');
        await expectNoAxeViolations(page, 'the look from a photo page');
      });

      await test.step('a drawn face is sent once: made smaller, with no EXIF', async () => {
        await page.locator('input[type=file]:not([capture])').setInputFiles({
          name: 'drawn-face.jpg',
          mimeType: 'image/jpeg',
          buffer: photo,
        });
        await page.getByRole('button', { name: 'Send this photo' }).click();
        const result = page.getByTestId('photo-result');
        await expect(result).toBeVisible({ timeout: 30_000 });
        await expectNoAxeViolations(page, 'the look from a photo, result');
        expect(sent).toHaveLength(1);
        const up = sent[0] as Buffer;
        const facts = jpegFacts(up);
        expect(facts.markers).not.toContain(0xe1);
        expect(up.includes(Buffer.from('Exif'))).toBe(false);
        expect(up.includes(Buffer.from(EXIF_MARKER))).toBe(false);
        expect(Math.max(facts.width, facts.height)).toBeLessThanOrEqual(768);
        expect(Math.max(facts.width, facts.height)).toBeGreaterThan(0);
        await result.getByRole('button', { name: `Send to ${PHOTO_CHILD.name}’s creator` }).click();
        await expect(page.getByTestId('photo-last')).toContainText(
          `This look is waiting for ${PHOTO_CHILD.name}.`,
        );
      });

      await test.step('nothing the browser keeps holds a piece of the photo', async () => {
        const up = (sent[0] as Buffer).toString('base64');
        const kept = await everythingTheBrowserKeeps(page);
        for (const at of [200, up.length >> 1, up.length - 200])
          expect(kept).not.toContain(up.slice(at, at + 48));
      });

      await test.step('the child arrives: the creator opens on the look, the child taps Done', async () => {
        await page.goto('/');
        await page.getByTestId('tap-to-start').click();
        await page.getByRole('button', { name: PHOTO_CHILD.name, exact: true }).click();
        const creator = page.getByTestId('creator');
        await expect(creator).toBeVisible({ timeout: 15_000 });
        const look = JSON.parse(
          (await creator.getByTestId('creator-doll').getAttribute('data-look')) ?? '{}',
        );
        expect(look).toMatchObject(MOCK_LOOK);
        await creator.getByRole('button', { name: 'Done!' }).click();
        await expect(creator).toHaveCount(0, { timeout: 15_000 });
        const mine = (await localEvents(page)).filter((e) => e.childId === PHOTO_CHILD.id);
        const updated = mine.filter((e) => e.type === 'avatar.updated');
        expect(updated).toHaveLength(1);
        expect(updated[0]?.payload).toMatchObject({ source: 'photo-suggestion' });
        expect(
          mine.filter((e) => e.type === 'avatar.suggestion').map((e) => e.payload.action),
        ).toEqual(['offered', 'used']);
      });
    } finally {
      // Off on the server too: the other projects never meet the photo feature.
      await serverSwitch(false);
      await page.request.post('/api/ai/consent', { data: { avatarPhoto: false } });
    }
    expect(sent).toHaveLength(1);
    expect(errors).toEqual([]);
  });
});

/** A child kept on this tablet only, for the photo half. */
const PHOTO_CHILD = {
  id: '019c0000-0000-7000-8000-0000000007c1',
  name: 'Cy',
  grade: 'K',
} as const;
const PHOTO_SWITCH = /^Make a look from a photo/;
/** The e2e server's mock vision provider answers with this look. */
const MOCK_LOOK = {
  skinTone: 's04',
  hairStyle: 'curly',
  hairColor: 'auburn',
  eyeColor: 'green',
  eyebrows: 'arched',
  glasses: 'round',
  freckles: true,
} as const;

/** A child kept on this tablet only, with three weeks of play, for the summary half. */
const SUMMARY_CHILD = {
  id: '019c0000-0000-7000-8000-0000000007b2',
  name: 'Ben',
  grade: '2',
} as const;
const SUMMARY_SWITCH = /^Weekly summary with AI/;
