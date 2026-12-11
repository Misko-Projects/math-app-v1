import type { HintStep } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { handBack, opensAtOnce } from './itemOpening';

const replay: Pick<HintStep, 'actions'> = { actions: [{ op: 'replay-prompt' }] };
const dotFlash: Pick<HintStep, 'actions'> = { actions: [{ op: 'replay-prompt' }, { op: 'flash' }] };
const nudge = { actions: [{ op: 'highlight', target: 'obj-1' }] } as unknown as Pick<
  HintStep,
  'actions'
>;
const plain: Pick<HintStep, 'actions'> = {};

describe('opensAtOnce (#34)', () => {
  it('without text mode (K) the widget waits for the prompt, as before', () => {
    expect(opensAtOnce({ textLabels: false, scaffolded: false })).toBe(false);
    expect(opensAtOnce({ textLabels: false, scaffolded: true })).toBe(false);
  });
  it('a reader may start at once', () => {
    expect(opensAtOnce({ textLabels: true, scaffolded: false })).toBe(true);
  });
  it('a scaffolded lesson item plays its opening hint first, reader or not', () => {
    expect(opensAtOnce({ textLabels: true, scaffolded: true })).toBe(false);
  });
});

describe('handBack (#34)', () => {
  it('without text mode every rung plays in full first, as before', () => {
    for (const s of [replay, dotFlash, nudge, plain])
      expect(handBack(s, { textLabels: false, opening: false }).early).toBe(false);
  });

  it('in text mode a rung hands the widget back early, except one that opens a scaffold', () => {
    expect(handBack(plain, { textLabels: true, opening: false }).early).toBe(true);
    expect(handBack(nudge, { textLabels: true, opening: false }).early).toBe(true);
    expect(handBack(nudge, { textLabels: true, opening: true }).early).toBe(false);
  });

  it('a rung that drives the widget keeps its demonstration (it plays before the hand-back)', () => {
    expect(handBack(nudge, { textLabels: true, opening: false }).demo).toEqual(nudge.actions);
    expect(handBack(dotFlash, { textLabels: true, opening: false }).demo).toEqual([
      { op: 'flash' },
    ]);
  });

  it('only the replay rung says the prompt again; it is not a demonstration', () => {
    expect(handBack(replay, { textLabels: true, opening: false })).toEqual({
      early: true,
      demo: [],
      replayPrompt: true,
    });
    expect(handBack(nudge, { textLabels: false, opening: false }).replayPrompt).toBe(false);
  });
});
