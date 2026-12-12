// The item screen's gating (#34): a reader's widget takes input while the prompt is still being
// said; a kindergartner's waits for the prompt, as before. The real RequestPlay, a fake runner and
// an audio whose prompt ends only when the test says so.
import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type { AudioManager, NarrationKey, PresentedItem } from '@number-island/shared';
import { UiProvider } from '@number-island/ui';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import type { PierTaskRunner } from '@/runner/TaskRunner';
import { HAND_BACK_BEAT_MS } from './itemOpening';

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

  it("a hint asked for during the prompt keeps the clock stopped until the hint's line ends", async () => {
    const item = anItem();
    const runner = runnerFor(item);
    runner.hint = vi.fn(() => ({ level: 2, say: 'h.add.join', actions: [] })) as never;
    vi.mocked(runner.submit).mockReturnValue(new Promise(() => {}));
    const view = render(
      <UiProvider ageMode="g1-up" textLabels>
        <RequestPlay runner={runner} onLeave={() => {}} />
      </UiProvider>,
    );
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    const bulb = await waitFor(() => {
      const b = view.container.querySelector('.ni-hint');
      if (!b) throw new Error('no lightbulb');
      return b.closest('button') ?? b;
    });
    fireEvent.click(bulb);
    await waitFor(() => expect(said.map((s) => s.key)).toContain('h.add.join'));
    // The hint's line cut the prompt short: the prompt's promise settles now.
    for (const s of said.filter((x) => x.key !== 'h.add.join')) s.end();
    const HOLD = 400;
    await new Promise((r) => setTimeout(r, HOLD));
    said.find((s) => s.key === 'h.add.join')?.end();
    const hintEnded = performance.now();
    await new Promise((r) => setTimeout(r, 0));
    fireEvent.click(await view.findByRole('button', { name: '0' }));
    fireEvent.click(view.getByRole('button', { name: /check/i }));
    const checked = performance.now();
    await waitFor(() => expect(runner.submit).toHaveBeenCalled());
    const meta = vi.mocked(runner.submit).mock.calls[0]?.[1];
    // The answering time is what came after the hint; the HOLD spent listening to it is not in it
    // (with the bug it would be, on top of the same after-hint time).
    expect(meta?.latencyMs).toBeLessThan(checked - hintEnded + HOLD / 2);
  });
});

describe('RequestPlay: a hint during a story opening (#34)', () => {
  it('stops the story: no story line starts once the lightbulb has taken over', async () => {
    const t = fixtureContent().graph.templates['ADD.12.t1'];
    if (!t) throw new Error('no ADD.12.t1');
    const { answer: _answer, ...shown } = engine.generateItem(t, 3);
    const item = shown as PresentedItem;
    if (item.widget.format !== 'story-problem') throw new Error('not a story');
    const storyKeys = item.widget.lines.map((l) => l.key);
    const runner = runnerFor(item);
    runner.hint = vi.fn(() => ({ level: 2, say: 'h.add.join', actions: [] })) as never;
    const view = render(
      <UiProvider ageMode="g1-up" textLabels>
        <RequestPlay runner={runner} onLeave={() => {}} />
      </UiProvider>,
    );
    await waitFor(() => expect(said.map((s) => s.key)).toContain(item.prompt.narration));
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    const bulb = await waitFor(() => {
      const b = view.container.querySelector('.ni-hint');
      if (!b) throw new Error('no lightbulb');
      return b.closest('button') ?? b;
    });
    fireEvent.click(bulb);
    await waitFor(() => expect(said.map((s) => s.key)).toContain('h.add.join'));
    // The hint's line cut the instruction short.
    said.find((s) => s.key === item.prompt.narration)?.end();
    await new Promise((r) => setTimeout(r, 100));
    expect(said.map((s) => s.key).filter((k) => storyKeys.includes(k))).toEqual([]);
  });

  it("a reader's first input on the widget stops the telling at once (06 §5)", async () => {
    const t = fixtureContent().graph.templates['ADD.12.t1'];
    if (!t) throw new Error('no ADD.12.t1');
    const { answer: _answer, ...shown } = engine.generateItem(t, 3);
    const item = shown as PresentedItem;
    const runner = runnerFor(item);
    const view = render(
      <UiProvider ageMode="g1-up" textLabels>
        <RequestPlay runner={runner} onLeave={() => {}} />
      </UiProvider>,
    );
    await waitFor(() => expect(said.map((s) => s.key)).toContain(item.prompt.narration));
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    const widget = await waitFor(() => {
      const w = view.container.querySelector('.ni-widget [data-format], .ni-widget > *');
      if (!w) throw new Error('no widget');
      return w;
    });
    expect(audio.cancelSpeech).not.toHaveBeenCalled();
    fireEvent.pointerDown(widget);
    expect(audio.cancelSpeech).toHaveBeenCalledTimes(1);
    // Only the first input stops it.
    fireEvent.pointerDown(widget);
    expect(audio.cancelSpeech).toHaveBeenCalledTimes(1);
    // The cancel cuts the prompt off (its promise settles): the story's lines do not start then,
    // though no click or traced move has come yet (a press held down).
    const story = (item.widget as unknown as { lines: { key: NarrationKey }[] }).lines.map(
      (l) => l.key,
    );
    expect(story.length).toBeGreaterThan(0);
    for (const s of [...said]) s.end();
    await new Promise((r) => setTimeout(r, 50));
    for (const s of [...said]) s.end();
    await new Promise((r) => setTimeout(r, 50));
    expect(said.map((s) => s.key).filter((k) => story.includes(k))).toEqual([]);
  });
});

describe('RequestPlay: the item span when the child leaves (#34, 04 §7a)', () => {
  it('reports the time on screen once, read before the visible clock stops', async () => {
    const item = anItem();
    const runner = runnerFor(item);
    const view = render(
      <UiProvider ageMode="g1-up" textLabels>
        <RequestPlay runner={runner} onLeave={() => {}} />
      </UiProvider>,
    );
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    await new Promise((r) => setTimeout(r, 120));
    view.unmount();
    expect(runner.itemTime).toHaveBeenCalledTimes(1);
    expect(vi.mocked(runner.itemTime).mock.calls[0]?.[0]).toBeGreaterThanOrEqual(100);
  });
});

describe('RequestPlay: a wrong try hands the item back (#34)', () => {
  /** A wrong try on a tap-count item whose feedback line ("look again") never ends. */
  async function wrongTry(textLabels: boolean) {
    const item = anItem();
    const runner = runnerFor(item);
    // Level 1, as the engine builds it: its line, then the prompt again.
    const hint = { level: 1, say: 'h.replay', actions: [{ op: 'replay-prompt' }] };
    const shown = vi.fn();
    vi.mocked(runner.submit).mockResolvedValue({
      correct: false,
      retry: true,
      hint,
      say: { key: 'fb.tap-count.retry' },
      shown,
      onAiFeedback: () => {},
    } as unknown as Awaited<ReturnType<PierTaskRunner['submit']>>);
    const view = render(
      <UiProvider ageMode={textLabels ? 'g1-up' : 'k'} textLabels={textLabels}>
        <RequestPlay runner={runner} onLeave={() => {}} />
      </UiProvider>,
    );
    if (!textLabels) {
      await waitFor(() => expect(said.length).toBeGreaterThan(0));
      for (const s of said) s.end();
    }
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    // The pad's 0 is never this item's count (CNT.02 counts from 1).
    fireEvent.click(await view.findByRole('button', { name: '0' }));
    fireEvent.click(view.getByRole('button', { name: /check/i }));
    await waitFor(() => expect(said.map((s) => s.key)).toContain('fb.tap-count.retry'));
    return { view, shown };
  }

  it('a reader has it again a beat later, while the feedback line is still being said', async () => {
    const { view, shown } = await wrongTry(true);
    expect(phaseOf(view.container)).toBe('hint');
    // The rung's words are not up yet: it is not recorded as shown.
    expect(shown).not.toHaveBeenCalled();
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'), {
      timeout: HAND_BACK_BEAT_MS + 1_000,
    });
    expect(shown).toHaveBeenCalledTimes(1);
    // The feedback line has not ended; the hint's line waits for it.
    expect(said.map((s) => s.key)).not.toContain('h.replay');
  });

  it('a reader who leaves during the beat has not been shown the hint', async () => {
    const { view, shown } = await wrongTry(true);
    view.unmount();
    await new Promise((r) => setTimeout(r, HAND_BACK_BEAT_MS + 200));
    expect(shown).not.toHaveBeenCalled();
  });

  it('a demonstration rung is not shown to a reader who leaves before the fresh widget is up', async () => {
    const item = anItem();
    const runner = runnerFor(item);
    const shown = vi.fn();
    let answer: (fb: unknown) => void = () => {};
    vi.mocked(runner.submit).mockReturnValue(
      new Promise((r) => {
        answer = r as (fb: unknown) => void;
      }) as ReturnType<PierTaskRunner['submit']>,
    );
    const view = render(
      <UiProvider ageMode="g1-up" textLabels>
        <RequestPlay runner={runner} onLeave={() => {}} />
      </UiProvider>,
    );
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    fireEvent.click(await view.findByRole('button', { name: '0' }));
    fireEvent.click(view.getByRole('button', { name: /check/i }));
    await waitFor(() => expect(runner.submit).toHaveBeenCalled());
    answer({
      correct: false,
      retry: true,
      hint: { level: 3, say: 'h.replay', actions: [{ op: 'highlight', target: 'objects' }] },
      say: { key: 'fb.tap-count.retry' },
      shown,
      onAiFeedback: () => {},
    });
    // The wrong answer is in; the child leaves before the screen renders the fresh widget.
    await Promise.resolve();
    await Promise.resolve();
    view.unmount();
    await new Promise((r) => setTimeout(r, HAND_BACK_BEAT_MS + 200));
    expect(shown).not.toHaveBeenCalled();
  });

  it('a kindergartner has it once the feedback and the hint have been said, as before', async () => {
    const { view } = await wrongTry(false);
    await new Promise((r) => setTimeout(r, HAND_BACK_BEAT_MS + 300));
    expect(phaseOf(view.container)).toBe('hint');
    // The feedback line ends; the hint's line plays and the widget still waits for it.
    said.find((s) => s.key === 'fb.tap-count.retry')?.end();
    await waitFor(() => expect(said.map((s) => s.key)).toContain('h.replay'));
    await new Promise((r) => setTimeout(r, HAND_BACK_BEAT_MS + 300));
    expect(phaseOf(view.container)).toBe('hint');
    // The hint's line ends; the prompt is said again, and the widget still waits for it.
    const prompts = () => said.filter((s) => s.key === anItem().prompt.narration);
    const before = prompts().length;
    said.find((s) => s.key === 'h.replay')?.end();
    await waitFor(() => expect(prompts().length).toBe(before + 1));
    await new Promise((r) => setTimeout(r, 200));
    expect(phaseOf(view.container)).toBe('hint');
    // Once the prompt has been said again, the widget is the child's again.
    prompts().at(-1)?.end();
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
  });
});

describe('RequestPlay: Check stays off until the answer changes (#34)', () => {
  /** A wrong try on a tap-count item, then the item handed back to the child. */
  async function handedBack(textLabels: boolean, pad = false) {
    const shown = anItem();
    // The number-pad layout types digits and Enter from the keyboard (desktop).
    const item = pad
      ? ({ ...shown, widget: { ...shown.widget, input: 'pad' } } as PresentedItem)
      : shown;
    const runner = runnerFor(item);
    vi.mocked(runner.submit).mockResolvedValue({
      correct: false,
      retry: true,
      say: { key: 'fb.tap-count.retry' },
      shown: () => {},
      onAiFeedback: () => {},
    } as unknown as Awaited<ReturnType<PierTaskRunner['submit']>>);
    const view = render(
      <UiProvider ageMode={textLabels ? 'g1-up' : 'k'} textLabels={textLabels}>
        <RequestPlay runner={runner} onLeave={() => {}} />
      </UiProvider>,
    );
    if (!textLabels) {
      await waitFor(() => expect(said.length).toBeGreaterThan(0));
      for (const s of said) s.end();
    }
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    fireEvent.click(await view.findByRole('button', { name: '0' }));
    const check = () => view.getByRole('button', { name: /check/i }) as HTMLButtonElement;
    expect(check().disabled).toBe(false);
    fireEvent.click(check());
    await waitFor(() => expect(runner.submit).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    return { view, runner, check };
  }

  for (const reader of [false, true]) {
    it(`${reader ? 'a reader' : 'a kindergartner'}: off after a wrong try, on once the answer changes`, async () => {
      const { view, runner, check } = await handedBack(reader);
      expect(check().disabled).toBe(true);
      // Pressing the dead Check sends nothing and does not count as a change.
      fireEvent.pointerDown(check());
      fireEvent.click(check());
      expect(runner.submit).toHaveBeenCalledTimes(1);
      expect(check().disabled).toBe(true);
      // The child changes the answer: Check is live again and sends it.
      fireEvent.click(view.getByRole('button', { name: '1' }));
      await waitFor(() => expect(check().disabled).toBe(false));
      await new Promise((r) => setTimeout(r, 450)); // Check's own 400 ms debounce
      fireEvent.click(check());
      await waitFor(() => expect(runner.submit).toHaveBeenCalledTimes(2));
    });
  }

  it("the keyboard's Enter does not send the same wrong answer again", async () => {
    const { runner, check } = await handedBack(true, true);
    await new Promise((r) => setTimeout(r, 450));
    fireEvent.keyDown(document.body, { key: 'Enter' });
    await new Promise((r) => setTimeout(r, 50));
    expect(runner.submit).toHaveBeenCalledTimes(1);
    // A digit typed changes the answer, and Enter sends it.
    fireEvent.keyDown(document.body, { key: '1' });
    await waitFor(() => expect(check().disabled).toBe(false));
    await new Promise((r) => setTimeout(r, 450));
    fireEvent.keyDown(document.body, { key: 'Enter' });
    await waitFor(() => expect(runner.submit).toHaveBeenCalledTimes(2));
  });
});
