// The item screen's gating (#34): a reader's widget takes input while the prompt is still being
// said; a kindergartner's waits for the prompt, as before. The real RequestPlay, a fake runner and
// an audio whose prompt ends only when the test says so.
import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type {
  AudioManager,
  NarrationJson,
  NarrationKey,
  PresentedItem,
} from '@number-island/shared';
import { createAudioManager, UiProvider } from '@number-island/ui';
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

/** The screen's audio: the fake above, or a test's real manager. */
const services: { audio: AudioManager } = { audio };

vi.mock('@/app/AppServices', async (orig) => ({
  ...(await orig<typeof import('@/app/AppServices')>()),
  useAppServices: () => services,
}));

const { RequestPlay } = await import('./RequestPlay');

let narration: NarrationJson = {};

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  narration = compiled.narration;
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

afterEach(() => {
  cleanup();
  services.audio = audio;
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

describe('RequestPlay: a feedback line that has started is heard to its end (06 §5)', () => {
  interface Spoken {
    key: NarrationKey | undefined;
    end: () => void;
    cancelled: boolean;
  }

  /** The real audio manager, speaking through a Web Speech whose lines end when the test says. */
  async function realAudio() {
    const spoken: Spoken[] = [];
    let starting: NarrationKey | undefined;
    const manager = createAudioManager({
      narration,
      manifest: null,
      createContext: () => null,
      warn: () => {},
      speech: {
        available: true,
        speak: () => {
          let end: () => void = () => {};
          const done = new Promise<void>((r) => {
            end = r;
          });
          const line: Spoken = { key: starting, end, cancelled: false };
          spoken.push(line);
          return {
            done,
            cancel: () => {
              line.cancelled = true;
              end();
            },
          };
        },
        cancel: () => {},
        prime: () => {},
      },
    });
    manager.subscribe((e) => {
      if (e.type === 'line-start') starting = e.key;
    });
    await manager.unlock();
    services.audio = manager;
    const keys = () => spoken.map((s) => s.key);
    const last = (key: NarrationKey) => spoken.filter((s) => s.key === key).at(-1);
    const count = (key: NarrationKey) => spoken.filter((s) => s.key === key).length;
    return { manager, spoken, keys, last, count };
  }

  const taskOf = (item: PresentedItem) => ({
    kind: 'item' as const,
    task: { mode: 'item' },
    item,
    attemptNo: 1,
    hintLevel: 0,
    tier: 'concrete' as const,
  });

  /** A runner whose first answer is right (praise `fb.correct.1`); `then` is what Next brings. */
  function praisingRunner(then: 'item' | 'break' | 'summary') {
    const first = anItem();
    const second = { ...anItem(), itemId: 'second' } as PresentedItem;
    const runner = runnerFor(first);
    runner.next = (() => (then === 'summary' ? null : taskOf(second))) as never;
    runner.breakOffered = () => then === 'break';
    vi.mocked(runner.submit).mockResolvedValue({
      correct: true,
      retry: false,
      say: { key: 'fb.correct.1' },
      shown: () => {},
      onAiFeedback: () => {},
    } as unknown as Awaited<ReturnType<PierTaskRunner['submit']>>);
    vi.mocked(runner.finish).mockResolvedValue({
      items: 1,
      firstTryCorrect: 1,
      reason: 'done',
      materials: {},
    } as unknown as Awaited<ReturnType<PierTaskRunner['finish']>>);
    return { runner, first };
  }

  /** Plays the first item to its praise; the praise is sounding and has not ended. */
  async function untilPraise(reader: boolean, then: 'item' | 'break' | 'summary' = 'item') {
    const a = await realAudio();
    const { runner, first } = praisingRunner(then);
    const view = render(
      <UiProvider ageMode={reader ? 'g1-up' : 'k'} textLabels={reader} audio={a.manager}>
        <RequestPlay runner={runner} onLeave={() => {}} />
      </UiProvider>,
    );
    await waitFor(() => expect(a.keys()).toContain(first.prompt.narration));
    if (!reader) a.last(first.prompt.narration)?.end();
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    fireEvent.click(await view.findByRole('button', { name: '0' }));
    fireEvent.click(view.getByRole('button', { name: /check/i }));
    await waitFor(() => expect(a.keys()).toContain('fb.correct.1'));
    await waitFor(() => expect(phaseOf(view.container)).toBe('feedback'));
    return { ...a, view, prompt: first.prompt.narration, praise: a.last('fb.correct.1') };
  }

  const settle = () => new Promise((r) => setTimeout(r, 50));

  for (const reader of [true, false]) {
    it(`${reader ? 'a reader' : 'a kindergartner'}: Next moves on at once; the new prompt follows the praise`, async () => {
      const { view, count, last, prompt, praise } = await untilPraise(reader);
      const before = count(prompt);
      fireEvent.click(view.getByRole('button', { name: /next/i }));
      // The new item is on screen at once.
      await waitFor(() => expect(phaseOf(view.container)).not.toBe('feedback'));
      await settle();
      expect(praise?.cancelled).toBe(false);
      expect(count(prompt)).toBe(before);
      // A kindergartner's widget waits for the prompt, which waits for the praise.
      if (!reader) expect(phaseOf(view.container)).toBe('prompt');
      praise?.end();
      await waitFor(() => expect(count(prompt)).toBe(before + 1));
      if (!reader) {
        await settle();
        expect(phaseOf(view.container)).toBe('prompt');
        last(prompt)?.end();
        await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
      }
    });
  }

  it("leaving by the browser's Back during the praise: the praise ends, the next prompt never starts", async () => {
    const { view, count, prompt, praise } = await untilPraise(true);
    const before = count(prompt);
    fireEvent.click(view.getByRole('button', { name: /next/i }));
    await waitFor(() => expect(phaseOf(view.container)).not.toBe('feedback'));
    await settle();
    view.unmount();
    expect(praise?.cancelled).toBe(false);
    praise?.end();
    await settle();
    expect(count(prompt)).toBe(before);
  });

  for (const then of ['break', 'summary'] as const) {
    it(`the ${then === 'break' ? 'break offer' : 'summary line'} waits for the praise to end`, async () => {
      const { view, keys, praise } = await untilPraise(true, then);
      fireEvent.click(view.getByRole('button', { name: /next/i }));
      const line = then === 'break' ? 'ui.pier.break' : 'ui.pier.done';
      if (then === 'summary') await view.findByTestId('pier-summary');
      else await waitFor(() => expect(view.queryByTestId('pier')).toBeNull());
      await settle();
      expect(praise?.cancelled).toBe(false);
      expect(keys()).not.toContain(line);
      praise?.end();
      await waitFor(() => expect(keys()).toContain(line));
    });
  }

  it('a bubble tap during the praise says the prompt after it', async () => {
    const { view, spoken, count, prompt, praise } = await untilPraise(false);
    const before = count(prompt);
    const bubble = view.container.querySelector('button.ni-bubble');
    if (!bubble) throw new Error('no bubble');
    fireEvent.click(bubble);
    await settle();
    expect(praise?.cancelled).toBe(false);
    expect(count(prompt)).toBe(before);
    praise?.end();
    await waitFor(() => expect(spoken.at(-1)?.key).toBe(prompt));
  });

  /** A reader's wrong try with no rung: "look again" is said while the item is theirs again. */
  async function lookingAgain() {
    const a = await realAudio();
    const runner = runnerFor(anItem());
    runner.hint = vi.fn(() => ({ level: 2, say: 'h.add.join', actions: [] })) as never;
    vi.mocked(runner.submit).mockResolvedValue({
      correct: false,
      retry: true,
      say: { key: 'fb.tap-count.retry' },
      shown: () => {},
      onAiFeedback: () => {},
    } as unknown as Awaited<ReturnType<PierTaskRunner['submit']>>);
    const view = render(
      <UiProvider ageMode="g1-up" textLabels audio={a.manager}>
        <RequestPlay runner={runner} onLeave={() => {}} />
      </UiProvider>,
    );
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    fireEvent.click(await view.findByRole('button', { name: '0' }));
    fireEvent.click(view.getByRole('button', { name: /check/i }));
    await waitFor(() => expect(a.keys()).toContain('fb.tap-count.retry'));
    await waitFor(() => expect(phaseOf(view.container)).toBe('answer'));
    return { ...a, view, runner, again: a.last('fb.tap-count.retry') };
  }

  it('a lightbulb tap during "look again" says the hint after it', async () => {
    const { view, keys, again } = await lookingAgain();
    const bulb = view.container.querySelector('.ni-hint');
    if (!bulb) throw new Error('no lightbulb');
    fireEvent.click(bulb.closest('button') ?? bulb);
    await settle();
    expect(again?.cancelled).toBe(false);
    expect(keys()).not.toContain('h.add.join');
    again?.end();
    await waitFor(() => expect(keys()).toContain('h.add.join'));
  });

  it('a reader\'s new answer during "look again" still cuts it: the new feedback does not wait', async () => {
    const { view, runner, count, again } = await lookingAgain();
    fireEvent.click(view.getByRole('button', { name: '1' }));
    await new Promise((r) => setTimeout(r, 450)); // Check's own 400 ms debounce
    fireEvent.click(view.getByRole('button', { name: /check/i }));
    await waitFor(() => expect(runner.submit).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(again?.cancelled).toBe(true));
    await waitFor(() => expect(count('fb.tap-count.retry')).toBe(2));
  });
});
