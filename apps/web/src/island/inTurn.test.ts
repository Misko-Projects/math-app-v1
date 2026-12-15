// Turns on the island home (inTurn.ts; Refs #36), on the real audio manager with a voice whose
// lines end when the test's clock says.

import { createAudioManager } from '@number-island/ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { afterRead, CARD_MAX_MS, inTurn } from './inTurn';

afterEach(() => vi.useRealTimers());

const LINE_MS = 1000;

async function voice() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  const log: string[] = [];
  const keys = new Map<number, string>();
  const audio = createAudioManager({
    narration: { lines: {} } as never,
    manifest: null,
    createContext: () => null,
    warn: () => {},
    speech: {
      available: true,
      speak: () => {
        let end = () => {};
        const done = new Promise<void>((r) => {
          end = r;
        });
        const t = setTimeout(end, LINE_MS);
        return {
          done,
          cancel: () => {
            clearTimeout(t);
            end();
          },
        };
      },
      cancel: () => {},
      prime: () => {},
    },
  });
  audio.subscribe((e) => {
    if (e.type === 'line-start') keys.set(e.lineId, e.key ?? e.text);
    if (e.type === 'line-end') log.push(`${keys.get(e.lineId)}:${e.reason}`);
  });
  await audio.unlock();
  // Words of its own (no narration needed): the line's text names it in the log.
  const say = (words: string) => audio.sayText(words).catch(() => {});
  return { audio, log, say, run: (ms: number) => vi.advanceTimersByTimeAsync(ms) };
}

describe('inTurn: what the home starts by itself waits its turn and is said to its end', () => {
  it('turns wait for a line being said and for each other, then each is said to its end', async () => {
    const { audio, log, say, run } = await voice();
    void say('ui.a');
    await run(10);
    inTurn(audio, () => say('ui.b'));
    inTurn(audio, () => say('ui.c'));
    await run(5000);
    expect(log).toEqual(['ui.a:done', 'ui.b:done', 'ui.c:done']);
  });

  it('a line said while a turn waits is waited for too, never cut by it', async () => {
    const { audio, log, say, run } = await voice();
    void say('ui.a');
    await run(10);
    inTurn(audio, () => say('ui.b'));
    await run(500);
    void say('ui.tap');
    await run(5000);
    expect(log.at(-1)).toBe('ui.b:done');
    expect(log).toContain('ui.tap:done');
  });

  it('a card gone by its cap before its turn came never says its line, even later', async () => {
    const { audio, log, say, run } = await voice();
    // A reading ahead that lasts 12 s (longer than any card stays).
    inTurn(audio, async () => {
      await say('ui.a');
      await new Promise((r) => setTimeout(r, 11_000));
      await say('ui.a2');
    });
    const card = inTurn(audio, () => say('ui.card'));
    const gone = vi.fn();
    afterRead(card, 4000, gone);
    await run(CARD_MAX_MS + 10);
    expect(gone).toHaveBeenCalledTimes(1);
    await run(10_000);
    expect(log).toEqual(['ui.a:done', 'ui.a2:done']);
  });

  it('a turn dropped before it began is never said; the next one is', async () => {
    const { audio, log, say, run } = await voice();
    void say('ui.a');
    await run(10);
    const dropped = inTurn(audio, () => say('ui.b'));
    inTurn(audio, () => say('ui.c'));
    dropped.drop();
    await run(5000);
    expect(log).toEqual(['ui.a:done', 'ui.c:done']);
    expect(dropped.speaking()).toBe(false);
  });
});
