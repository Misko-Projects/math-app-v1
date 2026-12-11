// The item screen's gating (#34): a reader's widget takes input while the prompt is still being
// said; a kindergartner's waits for the prompt, as before. The real RequestPlay, a fake runner and
// an audio whose prompt ends only when the test says so.
import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type { AudioManager, NarrationKey, PresentedItem } from '@number-island/shared';
import { UiProvider } from '@number-island/ui';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import type { PierTaskRunner } from '@/runner/TaskRunner';

const said: { key: NarrationKey; end: () => void }[] = [];
const audio = {
  say: vi.fn(
    (key: NarrationKey) =>
      new Promise<void>((end) => {
        said.push({ key, end });
      }),
  ),
  sfx: vi.fn(),
  stop: vi.fn(),
  cancelSpeech: vi.fn(),
  cancelHelperLines: vi.fn(),
} as unknown as AudioManager;

vi.mock('@/app/AppServices', async (orig) => ({
  ...(await orig<typeof import('@/app/AppServices')>()),
  useAppServices: () => ({ audio }),
}));

const { RequestPlay } = await import('./RequestPlay');

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

afterEach(() => {
  cleanup();
  said.length = 0;
  vi.clearAllMocks();
});

function runnerFor(item: PresentedItem): PierTaskRunner {
  const task = {
    kind: 'item' as const,
    task: { mode: 'item' },
    item,
    attemptNo: 1,
    hintLevel: 0,
    tier: 'concrete' as const,
  };
  return {
    current: () => task,
    next: () => null,
    hint: () => null,
    submit: vi.fn(),
    lessonAnswer: vi.fn(),
    skipWorked: () => null,
    itemTime: vi.fn(),
    idle: vi.fn(),
    breakOffered: () => false,
    answerBreak: vi.fn(),
    endReason: () => null,
    progress: () => ({ done: 0, total: 1, materialEarned: 0 }),
    finish: vi.fn(() => new Promise(() => {})),
  } as unknown as PierTaskRunner;
}

function anItem(): PresentedItem {
  const t = fixtureContent().graph.templates['CNT.02.t1'];
  if (!t) throw new Error('no CNT.02.t1');
  const { answer: _answer, ...shown } = engine.generateItem(t, 7);
  return shown as PresentedItem;
}

const phaseOf = (c: HTMLElement) =>
  c.querySelector('[data-testid="pier"]')?.getAttribute('data-phase');

describe('RequestPlay: when the widget takes input (#34)', () => {
  it('a reader (text mode) may start while the prompt is still being said', async () => {
    const item = anItem();
    const view = render(
      <UiProvider ageMode="g1-up" textLabels>
        <RequestPlay runner={runnerFor(item)} onLeave={() => {}} />
      </UiProvider>,
    );
    await waitFor(() => expect(said.map((s) => s.key)).toContain(item.prompt.narration));
    // The prompt has not ended, and the widget is already the child's.
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
  });

  it('a kindergartner (no text mode) waits for the prompt, as before', async () => {
    const item = anItem();
    const view = render(
      <UiProvider ageMode="k" textLabels={false}>
        <RequestPlay runner={runnerFor(item)} onLeave={() => {}} />
      </UiProvider>,
    );
    await waitFor(() => expect(said.map((s) => s.key)).toContain(item.prompt.narration));
    await new Promise((r) => setTimeout(r, 50));
    expect(phaseOf(view.container)).toBe('prompt');
    for (const s of said) s.end();
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
  });
});
