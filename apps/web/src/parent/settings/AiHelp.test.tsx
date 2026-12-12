// Settings, "AI help", and the AI log (07 §2, §7, §8.4, §8.6): each server state says what it is,
// the switch posts the consent and writes the family switch in the safe order, and the log shows
// one child's lines newest first, old rows included.

import {
  AI_HELPER_NAME,
  type AiConsentRequest,
  type ChildId,
  type HealthResponse,
  latestSuggestion,
  type MisconceptionId,
  type SkillId,
} from '@number-island/shared';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { savedSummaryKey } from '@/data/savedSummaries';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import type { ParentApi } from '../api';
import { CHOSEN_CHILD_KEY } from '../childChoice';
import { createParentGate } from '../gate';
import { ParentContextForTests } from '../ParentContext';
import { PhotoLookPage } from '../photo/PhotoLookPage';
import {
  aiHelpState,
  costLine,
  PHOTO_IS,
  PHOTO_LABEL,
  PHOTO_LIMIT,
  PHOTO_SENT,
  providerOf,
  SUMMARY_IS,
  SUMMARY_LABEL,
  SUMMARY_LIMIT,
  SUMMARY_SENT,
  WHAT_IS_SENT,
} from './AiHelp';
import { AiLogPage, childLines } from './AiLogPage';
import { ParentSettings } from './ParentSettings';

const NAME = AI_HELPER_NAME;
const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  localStorage.clear();
});

const health = (over: Partial<HealthResponse> = {}): HealthResponse => ({
  ok: true,
  version: '0',
  contentVersion: 'dev',
  ai: { feedback: true, vision: false, summary: false },
  aiModels: { feedback: 'gpt-4o-mini', vision: null, summary: null },
  aiBudget: { monthlyUsd: 10, left: true },
  ...over,
});

let clock: ReturnType<typeof testDevice>['clock'];
async function boot() {
  const device = testDevice();
  clock = device.clock;
  restore = device.enableLiveQueries();
  const app = await device.boot();
  booted.push(app);
  await app.store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await app.store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  localStorage.setItem(CHOSEN_CHILD_KEY, CHILD_K);
  return app;
}

async function renderAt(path: string, api: Partial<ParentApi>, app?: AppServices) {
  const services = app ?? (await boot());
  const parentApi = api as ParentApi;
  const router = createMemoryRouter(
    [
      { path: '/parent/settings', element: <ParentSettings /> },
      { path: '/parent/settings/ai-log', element: <AiLogPage /> },
      { path: '/parent/family', element: <p>family</p> },
      { path: '/parent/photo-look', element: <PhotoLookPage /> },
    ],
    { initialEntries: [path] },
  );
  render(
    <AppProviders services={services}>
      <ParentContextForTests
        api={parentApi}
        gate={createParentGate({ store: services.store, api: parentApi })}
      >
        <RouterProvider router={router} />
      </ParentContextForTests>
    </AppProviders>,
  );
  return services;
}

const group = () => screen.getByTestId('ai-help');
const hintsSwitch = () => screen.queryByRole('switch', { name: `Hints from ${NAME}` });

describe('the AI help state', () => {
  it('reads the server’s health: checking, out of reach, no key, budget used up, ready', () => {
    expect(aiHelpState(null)).toEqual({ kind: 'checking' });
    expect(aiHelpState('unreachable')).toEqual({ kind: 'unreachable' });
    expect(aiHelpState(health({ ai: { feedback: false, vision: false, summary: false } }))).toEqual(
      { kind: 'no-key' },
    );
    expect(aiHelpState(health({ aiBudget: { monthlyUsd: 5, left: false } }))).toEqual({
      kind: 'spent',
      monthlyUsd: 5,
    });
    expect(aiHelpState(health())).toEqual({
      kind: 'ready',
      model: 'gpt-4o-mini',
      monthlyUsd: 10,
    });
    // An older server, with no model or budget in its health: ready, with neither sentence.
    const { aiBudget: _budget, aiModels: _models, ...older } = health();
    expect(aiHelpState(older)).toEqual({ kind: 'ready', model: null, monthlyUsd: null });
    expect(providerOf('gpt-4o-mini')).toBe('OpenAI');
    expect(providerOf('claude-haiku')).toBe('Anthropic');
    expect(providerOf('mock-feedback')).toBe('test');
    expect(providerOf('llama')).toBeNull();
  });
});

describe('Settings, AI help', () => {
  it('names what Anthropic says about training and how long it keeps the data (#35)', async () => {
    await renderAt('/parent/settings', {
      health: async () =>
        health({ aiModels: { feedback: 'claude-haiku', vision: null, summary: null } }),
    });
    await screen.findByRole('switch', { name: `Hints from ${NAME}` });
    expect(group().textContent).toContain(
      'Anthropic says this data is not used for training by default and is deleted within 30 days, unless it must be kept longer to enforce its usage policy or by law.',
    );
  });

  it('ready: says what is sent, to whom, and the monthly cap; on posts consent first, off writes the switch first', async () => {
    const calls: string[] = [];
    const aiConsent = vi.fn(async (c: AiConsentRequest) => {
      calls.push(`consent ${c.feedback}`);
    });
    const app = await renderAt('/parent/settings', { health: async () => health(), aiConsent });
    const put = app.store.putSettings.bind(app.store);
    vi.spyOn(app.store, 'putSettings').mockImplementation(async (row) => {
      if (row.key === 'family') calls.push(`switch ${String(row.value['ai.feedback'])}`);
      return put(row);
    });
    const on = await screen.findByRole('switch', { name: `Hints from ${NAME}` });
    expect(group().textContent).toContain(WHAT_IS_SENT);
    expect(group().textContent).toContain(
      'It goes to OpenAI, model gpt-4o-mini. OpenAI says this data is not used for training unless you opt in, and abuse monitoring logs are kept for up to 30 days, or longer when the law requires it.',
    );
    expect(group().textContent).toContain(costLine(10));
    // No dash in the parent's words (the model's id is a name, not words).
    expect(group().textContent?.replaceAll('gpt-4o-mini', '')).not.toMatch(/[‐-―-]/);
    expect(within(group()).queryByRole('radio')).toBeNull();

    fireEvent.click(on);
    await waitFor(async () => expect((await app.store.familySettings())['ai.feedback']).toBe(true));
    // Only the feature changed: the server keeps the weekly summary's consent as it was.
    expect(aiConsent).toHaveBeenCalledWith({ feedback: true });
    expect(calls).toEqual(['consent true', 'switch true']);
    // On: how the helper talks.
    const phrases = await within(group()).findByRole('radio', { name: /Ready-made phrases/ });
    expect((phrases as HTMLInputElement).checked).toBe(true);

    calls.length = 0;
    fireEvent.click(hintsSwitch() as HTMLElement);
    await waitFor(() => expect(calls).toEqual(['switch false', 'consent false']));
  });

  it('a consent the server refused leaves the switch off', async () => {
    const aiConsent = vi.fn(async () => {
      throw new Error('offline');
    });
    const app = await renderAt('/parent/settings', { health: async () => health(), aiConsent });
    fireEvent.click(await screen.findByRole('switch', { name: `Hints from ${NAME}` }));
    await waitFor(() => expect(aiConsent).toHaveBeenCalled());
    await act(async () => {});
    expect((await app.store.familySettings())['ai.feedback']).toBe(false);
  });

  it('no key: says so and offers no switch to turn on', async () => {
    await renderAt('/parent/settings', {
      health: async () => health({ ai: { feedback: false, vision: false, summary: false } }),
    });
    expect(
      await screen.findByText(
        `Hints from ${NAME} need an AI key on your Number Island server, and the server has none. Everything else works without it.`,
      ),
    ).toBeTruthy();
    expect(hintsSwitch()).toBeNull();
  });

  it('budget used up: says so, never the amount spent; a switch already on can still be turned off', async () => {
    const app = await boot();
    await app.store.putSettings({
      key: 'family',
      value: { ...(await app.store.familySettings()), 'ai.feedback': true },
    });
    await renderAt(
      '/parent/settings',
      { health: async () => health({ aiBudget: { monthlyUsd: 10, left: false } }) },
      app,
    );
    expect(await screen.findByText(/This month’s AI budget of \$10 is used up\./)).toBeTruthy();
    expect(hintsSwitch()?.getAttribute('aria-checked')).toBe('true');
  });

  const withSummary = (over: Partial<HealthResponse> = {}) =>
    health({
      ai: { feedback: true, vision: false, summary: true },
      aiModels: { feedback: 'gpt-4o-mini', vision: null, summary: 'claude-haiku-4-5' },
      ...over,
    });
  const summaryGroup = () => screen.getByTestId('ai-summary');
  const summarySwitch = () => screen.queryByRole('switch', { name: SUMMARY_LABEL });

  it('weekly summary, ready: says what is sent and the limits; on posts its consent alone, then the switch', async () => {
    const calls: string[] = [];
    const aiConsent = vi.fn(async (c: AiConsentRequest) => {
      calls.push(`consent ${JSON.stringify(c)}`);
    });
    const app = await renderAt('/parent/settings', {
      health: async () => withSummary(),
      aiConsent,
    });
    const on = await screen.findByRole('switch', { name: SUMMARY_LABEL });
    expect(on.getAttribute('aria-checked')).toBe('false');
    const text = summaryGroup().textContent ?? '';
    for (const t of [SUMMARY_IS, SUMMARY_SENT, SUMMARY_LIMIT, costLine(10, 'summary')]) {
      expect(text).toContain(t);
    }
    expect(text).toContain('It goes to Anthropic');
    expect(text.replaceAll('claude-haiku-4-5', '')).not.toMatch(/[‐-―-]/);
    expect(text).not.toMatch(/Glim/);

    fireEvent.click(on);
    await waitFor(async () =>
      expect((await app.store.familySettings())['ai.parentSummary']).toBe(true),
    );
    expect(calls).toEqual(['consent {"parentSummary":true}']);
    expect((await app.store.familySettings())['ai.feedback']).toBe(false);
  });

  it('weekly summary, off: writes the switch, forgets the saved AI summaries, then withdraws consent', async () => {
    const app = await boot();
    await app.store.putSettings({
      key: 'family',
      value: { ...(await app.store.familySettings()), 'ai.parentSummary': true },
    });
    localStorage.setItem(savedSummaryKey(CHILD_K, '2026-11-02'), '{}');
    const aiConsent = vi.fn(async (_c: AiConsentRequest) => {
      // The switch is already off and the summaries gone when the consent is withdrawn.
      expect((await app.store.familySettings())['ai.parentSummary']).toBe(false);
      expect(localStorage.getItem(savedSummaryKey(CHILD_K, '2026-11-02'))).toBeNull();
    });
    await renderAt('/parent/settings', { health: async () => withSummary(), aiConsent }, app);
    const sw = await screen.findByRole('switch', { name: SUMMARY_LABEL });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(sw);
    await waitFor(() => expect(aiConsent).toHaveBeenCalledWith({ parentSummary: false }));
    expect(localStorage.getItem(CHOSEN_CHILD_KEY)).toBe(CHILD_K);
  });

  it('weekly summary, a consent the server refused leaves the switch off', async () => {
    const aiConsent = vi.fn(async () => {
      throw new Error('offline');
    });
    const app = await renderAt('/parent/settings', {
      health: async () => withSummary(),
      aiConsent,
    });
    fireEvent.click(await screen.findByRole('switch', { name: SUMMARY_LABEL }));
    await waitFor(() => expect(aiConsent).toHaveBeenCalled());
    await act(async () => {});
    expect((await app.store.familySettings())['ai.parentSummary']).toBe(false);
  });

  it('weekly summary, no key or server out of reach: says the Number Island summary still shows; no switch to turn on', async () => {
    await renderAt('/parent/settings', { health: async () => health() });
    expect(
      await within(await screen.findByTestId('ai-summary')).findByText(
        /needs an AI key on your Number Island server, and the server has none\. The summary made by Number Island still shows on the Overview\./,
      ),
    ).toBeTruthy();
    expect(summarySwitch()).toBeNull();
    cleanup();
    await renderAt('/parent/settings', {
      health: async () => {
        throw new Error('offline');
      },
    });
    expect(
      await within(await screen.findByTestId('ai-summary')).findByText(
        /Couldn’t reach your Number Island server, so the weekly summary with AI can’t be turned on now\./,
      ),
    ).toBeTruthy();
    expect(summarySwitch()).toBeNull();
  });

  it('weekly summary, budget used up: says so; a switch already on can still be turned off', async () => {
    const app = await boot();
    await app.store.putSettings({
      key: 'family',
      value: { ...(await app.store.familySettings()), 'ai.parentSummary': true },
    });
    await renderAt(
      '/parent/settings',
      { health: async () => withSummary({ aiBudget: { monthlyUsd: 10, left: false } }) },
      app,
    );
    expect(
      await within(await screen.findByTestId('ai-summary')).findByText(
        /shows the summary made by Number Island until the first day of next month/,
      ),
    ).toBeTruthy();
    expect(summarySwitch()?.getAttribute('aria-checked')).toBe('true');
  });

  const withPhoto = (over: Partial<HealthResponse> = {}) =>
    health({
      ai: { feedback: true, vision: true, summary: true },
      aiModels: { feedback: 'gpt-4o-mini', vision: 'claude-opus-5-5', summary: 'gpt-4o-mini' },
      ...over,
    });
  const photoGroup = () => screen.getByTestId('ai-photo');
  const photoSwitch = () => screen.queryByRole('switch', { name: PHOTO_LABEL });

  it('the photo, ready: says what is sent, to whom and the limits; on posts its consent alone, then the switch', async () => {
    const calls: string[] = [];
    const aiConsent = vi.fn(async (c: AiConsentRequest) => {
      calls.push(`consent ${JSON.stringify(c)}`);
    });
    const app = await renderAt('/parent/settings', { health: async () => withPhoto(), aiConsent });
    const on = await screen.findByRole('switch', { name: PHOTO_LABEL });
    expect(on.getAttribute('aria-checked')).toBe('false');
    expect(within(group()).getAllByRole('switch')).toHaveLength(3);
    const text = photoGroup().textContent ?? '';
    for (const t of [PHOTO_IS, PHOTO_SENT, PHOTO_LIMIT, costLine(10, 'photo')]) {
      expect(text).toContain(t);
    }
    expect(text).toContain('It goes to Anthropic, model claude-opus-5-5.');
    expect(text.replaceAll('claude-opus-5-5', '')).not.toMatch(/[‐-―-]/);
    expect(text).not.toMatch(/Glim|not available/);
    // The way in shows once the switch is on.
    expect(screen.queryByRole('link', { name: 'Make a look from a photo' })).toBeNull();
    fireEvent.click(on);
    await waitFor(async () =>
      expect((await app.store.familySettings())['ai.avatarPhoto']).toBe(true),
    );
    expect(calls).toEqual(['consent {"avatarPhoto":true}']);
    expect(await screen.findByRole('link', { name: 'Make a look from a photo' })).toBeTruthy();
  });

  it('the photo, off: writes the switch first, then withdraws the consent', async () => {
    const app = await boot();
    await app.store.putSettings({
      key: 'family',
      value: { ...(await app.store.familySettings()), 'ai.avatarPhoto': true },
    });
    const aiConsent = vi.fn(async (_c: AiConsentRequest) => {
      expect((await app.store.familySettings())['ai.avatarPhoto']).toBe(false);
    });
    await renderAt('/parent/settings', { health: async () => withPhoto(), aiConsent }, app);
    const sw = await screen.findByRole('switch', { name: PHOTO_LABEL });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(sw);
    await waitFor(() => expect(aiConsent).toHaveBeenCalledWith({ avatarPhoto: false }));
  });

  it('the photo, no key, out of reach or budget used up: says so; no switch to turn on', async () => {
    await renderAt('/parent/settings', { health: async () => health() });
    expect(
      await within(await screen.findByTestId('ai-photo')).findByText(
        /needs an AI key from Anthropic on your Number Island server, and the server has none/,
      ),
    ).toBeTruthy();
    expect(photoSwitch()).toBeNull();
    cleanup();
    await renderAt('/parent/settings', {
      health: async () => withPhoto({ aiBudget: { monthlyUsd: 10, left: false } }),
    });
    expect(
      await within(await screen.findByTestId('ai-photo')).findByText(
        /You can make a look from a photo again on the first day of next month/,
      ),
    ).toBeTruthy();
    expect(photoSwitch()).toBeNull();
    cleanup();
    await renderAt('/parent/settings', {
      health: async () => {
        throw new Error('offline');
      },
    });
    expect(
      await within(await screen.findByTestId('ai-photo')).findByText(
        /so making a look from a photo can’t be turned on now/,
      ),
    ).toBeTruthy();
  });

  it('a look still waits: turned off, the way to take it back stays, and taking it back works', async () => {
    const app = await boot();
    await app.store.putSettings({
      key: 'family',
      value: { ...(await app.store.familySettings()), 'ai.avatarPhoto': true },
    });
    await app.store.append(
      'avatar.suggestion',
      {
        suggestionId: '019c0000-0000-7000-8000-000000005101',
        action: 'offered',
        look: {
          skinTone: 's04',
          hairStyle: 'curly',
          hairColor: 'auburn',
          eyeColor: 'green',
          eyebrows: 'arched',
          glasses: 'round',
          freckles: true,
        },
      },
      { childId: CHILD_K },
    );
    const aiConsent = vi.fn(async (_c: AiConsentRequest) => {});
    await renderAt('/parent/settings', { health: async () => withPhoto(), aiConsent }, app);
    const sw = await screen.findByRole('switch', { name: PHOTO_LABEL });
    fireEvent.click(sw);
    await waitFor(() => expect(aiConsent).toHaveBeenCalledWith({ avatarPhoto: false }));
    expect(photoSwitch()?.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(await screen.findByRole('link', { name: 'Take back a look you sent' }));
    expect(await screen.findByText(/is turned off/)).toBeTruthy();
    const takeBack = await screen.findByRole('button', { name: 'Take it back' });
    await act(async () => {
      fireEvent.click(takeBack);
    });
    await waitFor(async () =>
      expect(
        latestSuggestion(await app.store.eventsOfType(['avatar.suggestion']), CHILD_K)?.state,
      ).toBe('withdrawn'),
    );
    expect((await app.store.familySettings())['ai.avatarPhoto']).toBe(false);
  });

  it('a look still waits and the server has no key: the way to take it back shows', async () => {
    const app = await boot();
    await app.store.append(
      'avatar.suggestion',
      {
        suggestionId: '019c0000-0000-7000-8000-000000005102',
        action: 'offered',
        look: {
          skinTone: 's04',
          hairStyle: 'curly',
          hairColor: 'auburn',
          eyeColor: 'green',
          eyebrows: 'arched',
          glasses: 'round',
          freckles: true,
        },
      },
      { childId: CHILD_K },
    );
    await renderAt('/parent/settings', { health: async () => health() }, app);
    expect(
      await within(await screen.findByTestId('ai-photo')).findByRole('link', {
        name: 'Take back a look you sent',
      }),
    ).toBeTruthy();
  });

  it('links to the AI log', async () => {
    await renderAt('/parent/settings', { health: async () => health() });
    expect(await screen.findByRole('link', { name: `See what ${NAME} said` })).toBeTruthy();
  });
});

describe('the AI log', () => {
  it('one child’s lines, newest first; another child’s are not shown', () => {
    const row = (id: string, ts: number, childId: string | null) => ({
      id,
      ts,
      childId: childId as ChildId | null,
      skillId: null,
      text: id,
    });
    const rows = [row('a', 1, CHILD_K), row('b', 3, CHILD_K.toUpperCase()), row('c', 2, CHILD_G2)];
    expect(childLines(rows, CHILD_K as ChildId).map((r) => r.id)).toEqual(['b', 'a']);
  });

  it('shows the words and the helper’s guess; an old row with no skill or guess reads the same', async () => {
    const app = await boot();
    await app.store.logAi({
      childId: CHILD_K as ChildId,
      skillId: null,
      text: 'An old line.',
      misconceptionId: null,
    });
    clock.advance(60_000);
    const mc = app.content.misconceptions[0];
    const skill = Object.keys(app.content.store.graph.skills)[0] as SkillId;
    await app.store.logAi({
      childId: CHILD_K as ChildId,
      skillId: skill,
      text: 'Touch each one as you count.',
      misconceptionId: (mc?.id ?? null) as MisconceptionId | null,
    });
    await app.store.logAi({
      childId: CHILD_G2 as ChildId,
      skillId: null,
      text: 'Ben’s line.',
      misconceptionId: null,
    });
    await renderAt('/parent/settings/ai-log', {}, app);
    const log = await screen.findByTestId('ai-log');
    await screen.findByText('“Touch each one as you count.”');
    const items = log.querySelectorAll('li');
    expect([...items].map((li) => li.querySelector('.text-lg')?.textContent)).toEqual([
      '“Touch each one as you count.”',
      '“An old line.”',
    ]);
    expect(log.textContent).toContain(`${NAME} thought: ${mc?.name}`);
    expect(log.textContent).not.toContain('Ben’s line.');
    expect(log.textContent).toContain('on this tablet only');
  });

  it('a child with no lines yet', async () => {
    await renderAt('/parent/settings/ai-log', {});
    expect(await screen.findByText(`${NAME} has not said anything to Ada yet.`)).toBeTruthy();
  });
});
