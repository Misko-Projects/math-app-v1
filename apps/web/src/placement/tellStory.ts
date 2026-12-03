// The story screens' lines (the invitation, the ends of a mini-session), said in order. A line cut
// off (the child tapped "Let's sort!" and the first box's prompt took over) ends the telling, and
// nothing more is said once the screen has gone: the invitation must never talk over a probe.

import type { AudioManager, NarrationKey } from '@number-island/shared';
import { type AudioEvent, sayLines } from '@number-island/ui';

export function tellStory(
  audio: AudioManager,
  keys: readonly NarrationKey[],
  gone: () => boolean,
): Promise<'done' | 'cut'> {
  return sayLines(
    audio,
    keys.map((key) => ({ key })),
    { stopped: gone },
  );
}

/**
 * After the probe's prompt has been said to its end (the first time, or again from the bubble),
 * the sprout line follows: a child can hear what the "not yet" key is for from any box without
 * tapping it. A prompt cut off says nothing more. Returns the unsubscribe.
 */
export function remindAfterPrompt(
  audio: AudioManager,
  promptKey: NarrationKey,
  gone: () => boolean,
): () => void {
  const reporting = audio as unknown as {
    subscribe?(listener: (e: AudioEvent) => void): () => void;
  };
  if (!reporting.subscribe) return () => {};
  const prompts = new Set<number>();
  return reporting.subscribe((e) => {
    if (e.type === 'line-start') {
      if (e.key === promptKey) prompts.add(e.lineId);
      return;
    }
    if (e.type !== 'line-end' || !prompts.has(e.lineId)) return;
    prompts.delete(e.lineId);
    if (e.reason === 'done' && !gone()) void tellStory(audio, ['ui.placement.invite.skip'], gone);
  });
}

/**
 * A probe's opening: `tell` says the prompt and a story's lines (the app's `tellItem`); then the
 * first box of a set says what the sprout key is for, after the whole telling (a story's lines
 * would otherwise cut it off). Resolves whether the box may open for answers.
 */
export async function openProbe(
  audio: AudioManager,
  tell: () => Promise<boolean>,
  firstOfSet: boolean,
  gone: () => boolean,
): Promise<boolean> {
  const told = await tell().catch(() => true);
  if (!told || gone()) return false;
  if (firstOfSet) await tellStory(audio, ['ui.placement.invite.skip'], gone);
  return !gone();
}
