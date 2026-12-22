// A placeholder is not an answer (02 §5.6), in placement too (#302): a box whose widget could not be
// loaded is never written as "I haven't learned this". The child goes home and the box waits.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlacementRunner } from '@/runner/PlacementRunner';
import { ProbeView } from './PlacementScreen';

vi.mock('./tellStory', () => ({
  openProbe: () => Promise.resolve(true),
  remindAfterPrompt: () => () => {},
  tellStory: () => Promise.resolve(),
}));

afterEach(cleanup);

const audio = {
  say: () => Promise.resolve(),
  sayPhrases: () => Promise.resolve(),
  stop: () => {},
  cancelSpeech: () => {},
} as never;

function probe() {
  const item = {
    templateId: 'CNT.03.t1',
    seed: 7,
    skillId: 'CNT.03',
    tier: 'concrete',
    // No widget draws it: the host shows the placeholder, as for a file that failed to load.
    format: 'not-a-format',
    prompt: { narration: 'p.count.how-many' },
    widget: { format: 'not-a-format' },
    hints: [],
  };
  const run = {
    placementId: 'adventure:x',
    items: 0,
    session: { items: 0 },
    budget: { perSession: 8 },
  };
  const answer = vi.fn(() => Promise.resolve(run));
  const runner = {
    run: () => run,
    current: () => ({ task: {}, item }),
    idle: () => {},
    answer,
  } as unknown as PlacementRunner;
  const onLeave = vi.fn();
  render(
    <ProbeView
      runner={runner}
      audio={audio}
      onLeave={onLeave}
      onAnswered={() => {}}
      onError={() => {}}
    />,
  );
  return { answer, onLeave };
}

/** The button, once the prompt is told and it can be pressed. */
const enabled = (selector: string) =>
  vi.waitFor(() => {
    const button = document.querySelector<HTMLButtonElement>(selector);
    if (!button || button.disabled) throw new Error(`${selector} is not ready`);
    return button;
  });

describe('<ProbeView>: a widget that is not there', () => {
  it('writes nothing for the placeholder and goes home', async () => {
    const { answer, onLeave } = probe();
    fireEvent.click(await enabled('.ni-placeholder .ni-btn'));
    await vi.waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1));
    expect(answer).not.toHaveBeenCalled();
  });

  it('the child’s own “I haven’t learned this” is still an answer', async () => {
    const { answer, onLeave } = probe();
    fireEvent.click(await enabled('[data-placement-skip]'));
    await vi.waitFor(() => expect(answer).toHaveBeenCalledTimes(1));
    expect(answer).toHaveBeenCalledWith({ kind: 'skip' }, expect.anything());
    expect(onLeave).not.toHaveBeenCalled();
  });
});
