import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import {
  pierScreen,
  playWrongUntil,
  seedTabletChildren,
  tabletFamilySettings,
  tabletToken,
} from '../fixtures/aiPlay';
import { E2E_FAMILY, openParentArea } from '../fixtures/family';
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

/** Journey 1's paired tablet, for journey 7a (this run's output folder, cleaned each run). */
const TABLET_STATE = fileURLToPath(
  new URL('../test-results/journey-1-tablet.json', import.meta.url),
);

test.describe.configure({ mode: 'serial' });

test('golden journey 1: fresh setup, two children, this device paired, a second device joins', async ({
  page,
  browser,
}) => {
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

  // 4. AI helpers: every feature is a switch, off. A feature the server has no key for, and the
  //    photo (not available yet), is locked Off with what it needs. The e2e server runs the mock
  //    provider for hints and the summary; the step follows what /api/health reports.
  await expect(page.getByRole('heading', { name: 'AI helpers (optional)' })).toBeVisible();
  const health = (await (await page.request.get('/api/health')).json()) as {
    ai: { feedback: boolean; summary: boolean; vision: boolean };
  };
  const switches = page.getByRole('switch');
  await expect(switches).toHaveCount(3);
  await expect(page.locator('[role="switch"][aria-checked="true"]')).toHaveCount(0);
  const locked = 1 + (health.ai.feedback ? 0 : 1) + (health.ai.summary ? 0 : 1);
  await expect(page.locator('[role="switch"][aria-disabled="true"]')).toHaveCount(locked);
  if (!health.ai.feedback || !health.ai.summary) {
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
});
