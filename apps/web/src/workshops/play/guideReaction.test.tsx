// The guide's reaction to an answer (#34): a cheer on a right one, `think` on a wrong try, never
// both at once, and nothing that reads as a penalty.
import { UiProvider } from '@number-island/ui';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { type Cue, GuideReaction } from './PlayScreen';

afterEach(cleanup);

const show = (cue: Cue) =>
  render(
    <UiProvider>
      <GuideReaction guide="shelly" cue={cue} />
    </UiProvider>,
  );

describe('GuideReaction', () => {
  it('cheers on a right answer, with no think', () => {
    const { queryByTestId } = show({ kind: 'right', say: 'fb.correct.1' });
    expect(queryByTestId('guide-cheer')).not.toBeNull();
    expect(queryByTestId('guide-think')).toBeNull();
  });

  it.each(['again', 'onward'] as const)('thinks on a wrong try (%s), with no cheer', (kind) => {
    const { queryByTestId } = show({ kind, say: undefined });
    const think = queryByTestId('guide-think');
    expect(think).not.toBeNull();
    expect(queryByTestId('guide-cheer')).toBeNull();
    // An overlay: hidden from screen readers (the cue speaks), and in the cheer's own corner.
    expect(think?.getAttribute('aria-hidden')).toBe('true');
    expect(think?.classList.contains('ni-guide-cheer')).toBe(true);
    expect(think?.classList.contains('ni-guide-think')).toBe(true);
  });

  it('a right second try replaces the think with the cheer, never both', () => {
    const view = show({ kind: 'again', say: undefined });
    view.rerender(
      <UiProvider>
        <GuideReaction guide="shelly" cue={{ kind: 'right', say: 'fb.correct.4' }} />
      </UiProvider>,
    );
    expect(view.queryByTestId('guide-think')).toBeNull();
    expect(view.queryByTestId('guide-cheer')).not.toBeNull();
  });
});
