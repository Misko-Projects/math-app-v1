// The invitation's lines never talk over the first box (review R1, Refs #26).
import type { AudioManager } from '@number-island/shared';
import type { AudioEvent } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { openProbe, remindAfterPrompt, tellStory } from './tellStory';

/** A manager that reports its lines as the real one does: a new line cuts the one being said. */
function reportingAudio() {
  const listeners = new Set<(e: AudioEvent) => void>();
  const said: string[] = [];
  let nextId = 1;
  let current: { id: number; resolve: () => void } | null = null;
  const emit = (e: AudioEvent) => {
    for (const l of [...listeners]) l(e);
  };
  const end = (reason: 'done' | 'cancelled') => {
    const line = current;
    if (!line) return;
    emit({ type: 'line-end', lineId: line.id, reason });
    current = null;
    line.resolve();
  };
  const audio = {
    get speaking() {
      return current !== null;
    },
    subscribe(listener: (e: AudioEvent) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    say(key: string) {
      end('cancelled');
      said.push(key);
      const id = nextId++;
      return new Promise<void>((resolve) => {
        current = { id, resolve };
        emit({
          type: 'line-start',
          lineId: id,
          key,
          text: key,
          voice: 'narrator',
          via: 'clips',
          clips: [],
        } as AudioEvent);
      });
    },
  };
  return {
    audio: audio as unknown as AudioManager,
    said,
    finish: () => end('done'),
    interrupt: (key: string) => void audio.say(key),
  };
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('the invitation lines', () => {
  it('says both lines in order when nothing interrupts', async () => {
    const a = reportingAudio();
    const told = tellStory(
      a.audio,
      ['ui.placement.invite', 'ui.placement.invite.skip'],
      () => false,
    );
    await settle();
    a.finish();
    await settle();
    a.finish();
    expect(await told).toBe('done');
    expect(a.said).toEqual(['ui.placement.invite', 'ui.placement.invite.skip']);
  });

  it('a probe prompt that cuts the first line is not cut in turn by the second', async () => {
    const a = reportingAudio();
    let gone = false;
    const told = tellStory(
      a.audio,
      ['ui.placement.invite', 'ui.placement.invite.skip'],
      () => gone,
    );
    await settle();
    // "Let's sort!": the screen goes and the first box's prompt starts.
    gone = true;
    a.interrupt('p.count.how-many');
    expect(await told).toBe('cut');
    await settle();
    expect(a.said).toEqual(['ui.placement.invite', 'p.count.how-many']);
  });

  it('a line cut by something else ends the telling even while the screen stays', async () => {
    const a = reportingAudio();
    const told = tellStory(
      a.audio,
      ['ui.placement.invite', 'ui.placement.invite.skip'],
      () => false,
    );
    await settle();
    a.interrupt('ui.btn.home');
    expect(await told).toBe('cut');
    expect(a.said).toEqual(['ui.placement.invite', 'ui.btn.home']);
  });
});

describe('the sprout line after the prompt (review rounds 1 and 2)', () => {
  it('follows the prompt said to its end, the first time and again from the bubble', async () => {
    const a = reportingAudio();
    const stop = remindAfterPrompt(a.audio, 'p.count.how-many', () => false);
    void a.audio.say('p.count.how-many');
    await settle();
    a.finish();
    await settle();
    expect(a.said).toEqual(['p.count.how-many', 'ui.placement.invite.skip']);
    a.finish();
    // The child taps the bubble: the prompt again, then the sprout line again.
    void a.audio.say('p.count.how-many');
    await settle();
    a.finish();
    await settle();
    expect(a.said.slice(2)).toEqual(['p.count.how-many', 'ui.placement.invite.skip']);
    stop();
  });

  it('says nothing more after a prompt that was cut off, or once the box has gone', async () => {
    const a = reportingAudio();
    let gone = false;
    const stop = remindAfterPrompt(a.audio, 'p.count.how-many', () => gone);
    void a.audio.say('p.count.how-many');
    await settle();
    a.interrupt('ui.btn.home');
    await settle();
    expect(a.said).toEqual(['p.count.how-many', 'ui.btn.home']);
    a.finish();
    gone = true;
    void a.audio.say('p.count.how-many');
    await settle();
    a.finish();
    await settle();
    expect(a.said).toEqual(['p.count.how-many', 'ui.btn.home', 'p.count.how-many']);
    stop();
  });
});

describe('the first box of a set (review round 3)', () => {
  it("says what the sprout is for after a story's whole telling, not after its first line", async () => {
    const a = reportingAudio();
    // A story problem: the intro, two story lines and the question, each said to its end.
    const tell = async () => {
      for (const key of ['p.story.listen', 'p.story.has', 'p.story.take', 'p.story.q.left']) {
        const line = a.audio.say(key);
        await settle();
        a.finish();
        await line;
      }
      return true;
    };
    const opening = openProbe(a.audio, tell, true, () => false);
    for (let i = 0; i < 50 && !a.said.includes('ui.placement.invite.skip'); i += 1) await settle();
    await settle();
    a.finish();
    expect(await opening).toBe(true);
    expect(a.said).toEqual([
      'p.story.listen',
      'p.story.has',
      'p.story.take',
      'p.story.q.left',
      'ui.placement.invite.skip',
    ]);
  });

  it('later boxes open after the telling alone; a box left during it never opens', async () => {
    const a = reportingAudio();
    const tell = async () => {
      const line = a.audio.say('p.count.how-many');
      await settle();
      a.finish();
      await line;
      return true;
    };
    expect(await openProbe(a.audio, tell, false, () => false)).toBe(true);
    expect(a.said).toEqual(['p.count.how-many']);
    expect(
      await openProbe(
        a.audio,
        async () => false,
        true,
        () => false,
      ),
    ).toBe(false);
    expect(a.said).toEqual(['p.count.how-many']);
  });
});
