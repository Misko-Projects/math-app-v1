import { expect, test } from '@playwright/test';
import { type LocalEvent, localEvents, seedEvents, seedLocalChild } from '../fixtures/localChild';
import { playedWeeks } from '../fixtures/parentSeed';
import { contentVersion } from '../fixtures/placementMirror';
import { quietNarration } from '../fixtures/quietNarration';
import { familyProjection, recordSpeech } from '../fixtures/recordSpeech';
import { giveStubToken, openStubbedParentArea, stubParentServer } from '../support/parentGateStub';

// Golden journey 8 (09 §3; #23, #25 slice 4), a parent and a child on one tablet: the parent opens a
// skill's evidence, marks it learned, leaves a gift with a message and a decoration, and leaves the
// parent area; the child opens the waiting parcel, hears the message in the device's own voice,
// and owns the decoration.
//
// The child is local to this browser and the PIN check is stubbed (no pairing). Speech goes
// through Web Speech with one recorded test voice (recordSpeech), so what is said is checked
// directly. Nothing here waits on, or asserts, elapsed real time.

const ADA = { id: '019c0000-0000-7000-8000-00000000e8a1', name: 'Ada', grade: 'K' as const };
const SKILL = 'CNT.05';
const MESSAGE = 'Ada, you counted so well this week!';
const PIECE = 'star-balloon';
/** The parent's words for the kinds of question and levels of CNT.05's templates (06 §3). */
const KIND_WORDS: Record<string, string> = {
  'tap-count': 'counting things by tapping',
  'numeral-pick': 'choosing the right number',
  'number-pad': 'typing the answer',
};
const LEVEL_WORDS: Record<string, string> = {
  concrete: 'with objects to move',
  pictorial: 'with pictures',
  abstract: 'with numbers only',
};

test('golden journey 8: a parent sees a skill’s evidence, marks it learned and leaves a gift; the child opens it and hears the message', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'android-tablet', 'a tablet journey');
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await quietNarration(page);
  const said = await recordSpeech(page);
  await stubParentServer(page);
  await seedLocalChild(page, ADA);
  await giveStubToken(page);
  const now = Date.now();
  const played: LocalEvent[] = playedWeeks({ id: ADA.id, skills: [SKILL, 'CNT.03'] }, now, {
    seed: 8,
    weeks: 2,
  });
  await seedEvents(page, played, contentVersion());
  await openStubbedParentArea(page);

  await test.step('the parent opens the skill’s evidence and marks it learned', async () => {
    await page.getByRole('link', { name: 'Skills', exact: true }).click();
    await page.locator('a[href$="/skills/CNT"]').click();
    await page.locator(`a[href$="/${SKILL}"]`).click();
    await expect(page.getByRole('heading', { name: 'Last tries counted' })).toBeVisible();
    // The evidence is the child's own play on this skill: one row per try, newest first, up to 10.
    const tries = played.filter((e) => e.type === 'attempt' && e.payload.skillId === SKILL);
    expect(tries.length).toBeGreaterThan(0);
    const rows = page
      .getByText('Newest first, up to 10.')
      .locator('xpath=following-sibling::ol[1]/li');
    await expect(rows).toHaveCount(Math.min(tries.length, 10));
    // This skill's tries, not the other seeded skill's: each row's result, newest first, is the
    // right or wrong of this skill's own last tries.
    const newest = [...tries].sort((a, b) => b.ts - a.ts).slice(0, 10);
    const shown = await rows.evaluateAll((lis) =>
      lis.map((li) => ({
        result: li.querySelector('span.font-bold')?.textContent ?? '',
        lines: Array.from(li.querySelectorAll('p.text-base')).map((p) => p.textContent ?? ''),
      })),
    );
    expect(shown.map((r) => r.result.startsWith('Right'))).toEqual(
      newest.map((t) => t.payload.correct === true),
    );
    // Each row is that try: its kind of question and level (06 §3's words for the try's format
    // and tier), and the question itself rebuilt from it.
    expect(shown.map((r) => r.lines[0])).toEqual(
      newest.map((t) => {
        const kind = KIND_WORDS[t.payload.format as string];
        const level = LEVEL_WORDS[t.payload.tier as string];
        if (!kind || !level) throw new Error(`no words for ${t.payload.format} ${t.payload.tier}`);
        return `${kind.charAt(0).toUpperCase()}${kind.slice(1)}, ${level}`;
      }),
    );
    for (const [i, r] of shown.entries())
      expect(r.lines[1]?.trim(), `row ${i + 1}: the question asked`).toBeTruthy();
    await page.getByRole('button', { name: 'Mark as learned' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Mark as learned' }).click();
    // The override is saved (in the log) and the skill map shows it as the parent's.
    await expect(page.getByText(/^Marked as learned by you on /)).toBeVisible();
    await expect(page.getByText('Learned (set by you)', { exact: true }).first()).toBeVisible();
    const overrides = (await localEvents(page)).filter((e) => e.type === 'skill.override');
    expect(overrides.map((e) => e.payload)).toContainEqual(
      expect.objectContaining({ skillId: SKILL, to: 'mastered' }),
    );
  });

  await test.step('the parent leaves a gift with a message', async () => {
    await page.getByRole('link', { name: 'Gifts', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Gifts and milestones' })).toBeVisible();
    await page.getByRole('radio', { name: ADA.name, exact: true }).check({ force: true });
    await page.getByTestId(`gift-piece-${PIECE}`).click();
    await page.getByTestId('gift-message').fill(MESSAGE);
    await expect(page.getByText(`${MESSAGE.length} of 140`)).toBeVisible();
    await page.getByTestId('gift-leave').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(`Leave this gift for ${ADA.name}?`);
    await expect(dialog).toContainText('A gift cannot be taken back once it is left.');
    await dialog.getByRole('button', { name: 'Leave the gift' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('gift-row').first()).toContainText('Waiting');
    const left = (await localEvents(page)).filter((e) => e.type === 'gift.left');
    expect(left).toHaveLength(1);
    expect(left[0]?.payload).toMatchObject({ toChildId: ADA.id, decorId: PIECE, message: MESSAGE });
    await page.getByRole('button', { name: 'Back to the island' }).click();
  });

  await test.step('the child opens the parcel, hears the message and owns the piece', async () => {
    await page.getByTestId('tap-to-start').click();
    await page.getByRole('button', { name: ADA.name, exact: true }).click();
    await expect(page.getByTestId('child-home')).toBeVisible();
    const parcel = page.getByTestId('gift-parcel');
    await expect(parcel).toBeVisible();
    await parcel.click();
    const card = page.getByTestId('gift-card');
    await expect(card).toHaveAttribute('data-saved', 'true');
    await expect(card).toHaveAttribute('data-open', 'true');
    await expect(page.getByTestId('gift-piece')).toBeVisible();
    await expect(page.getByTestId('gift-message-text')).toContainText(MESSAGE);
    await expect.poll(said).toContain(MESSAGE);
    expect((await said()).filter((t) => t === MESSAGE)).toHaveLength(1);
    await page.getByTestId('gift-card-close').click();
    await expect(card).toBeHidden();
    await expect(parcel).toBeHidden();
    await expect(page.getByTestId('decor-open')).toBeFocused();
    const opened = (await localEvents(page)).filter((e) => e.type === 'gift.opened');
    expect(opened).toHaveLength(1);
    expect(opened[0]?.childId).toBeNull();
    expect(opened[0]?.payload).toMatchObject({ openedBy: ADA.id });
    await expect
      .poll(
        async () =>
          (await familyProjection<{ decorOwned: Record<string, number> }>(page, 'collection'))
            ?.decorOwned[PIECE],
      )
      .toBe(1);
  });
  expect(errors).toEqual([]);
});
