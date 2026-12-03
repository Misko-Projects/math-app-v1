// The invitation's lines never talk over the first box (review R1, Refs #26).
import type { AudioManager } from '@number-island/shared';
import type { AudioEvent } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { skipReminder, tellStory } from './tellStory';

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

describe('the sprout reminder (review R1 round 1)', () => {
  it('the first box of a set says what the sprout is for; later boxes do not', () => {
    expect(skipReminder(0)).toEqual(['ui.placement.invite.skip']);
    expect(skipReminder(1)).toEqual([]);
    expect(skipReminder(11)).toEqual([]);
  });
});
