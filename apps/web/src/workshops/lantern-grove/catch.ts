// What the grove's standing lantern shows for a question (05 §4 W2: count the fireflies, gather
// exactly N, lanterns light up). Framework-free.
//
// Only a question whose countable things are fireflies on screen has the lantern: a set to count
// (`tap-count`) or a set the child makes (`make-set`), dressed by the grove. Before an answer it is
// closed and always the same size: it gives nothing away. After a right answer it holds one light
// for each firefly the child counted or gathered. After a wrong one it stands open and empty, the
// same whatever the answer was, so it never says how far off a try is; it stays so while the
// solution is shown.

import type { ResponseValue, WidgetConfig } from '@number-island/shared';
import { dress } from '../play/dress';
import type { SceneMoment } from '../play/RequestPlay';
import { groveDressing } from './dressing';

/** The most lights the lantern has places for: two tens (the templates' largest set is 20). */
export const CATCH_MAX = 20;

export type CatchView =
  /** Nothing answered yet: the lantern is closed. */
  | { kind: 'closed' }
  /** A right answer: one light for each firefly counted or gathered. */
  | { kind: 'lit'; count: number }
  /** A wrong answer: the lantern is open and empty. */
  | { kind: 'empty' };

/** Whether the question's countable things are drawn as fireflies the lantern has room for. */
export function countsFireflies(templateId: string, widget: WidgetConfig): boolean {
  const w = dress(templateId, widget, groveDressing);
  if (w.format === 'tap-count') {
    return w.mode === 'how-many' && w.set.sprite === 'firefly' && w.set.count <= CATCH_MAX;
  }
  if (w.format !== 'make-set' || w.source.sprite !== 'firefly') return false;
  // Fingers raised on two hands: the widget draws hands, whatever its supply is called.
  if (w.container === 'hands') return false;
  // A set to split in two has two numbers, not one to gather: it keeps today's screen.
  const split = w.mode === 'take-away' && w.target === w.start;
  return !split && w.target <= CATCH_MAX;
}

/** The fireflies of an accepted answer: the set counted, or the set the child made. */
function caught({
  widget,
  response,
}: {
  widget: WidgetConfig;
  response: ResponseValue;
}): number | null {
  let n: unknown = null;
  if (widget.format === 'tap-count') n = widget.set.count;
  else if (response.kind === 'state' && typeof response.value === 'object' && response.value)
    n = (response.value as { count?: unknown }).count;
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= CATCH_MAX ? n : null;
}

/** What the lantern shows now; null where the question has no lantern (a lesson step has none). */
export function catchView(
  moment: Pick<SceneMoment, 'phase' | 'cue' | 'given' | 'question'>,
): CatchView | null {
  const { phase, cue, given, question } = moment;
  if (!question || !countsFireflies(question.templateId, question.widget)) return null;
  // While its prompt starts, a new question is on screen once with the last answer's cue: not its own.
  if (phase === 'prompt' || !cue || !given) return { kind: 'closed' };
  if (cue.kind !== 'right') return { kind: 'empty' };
  const count = caught(given);
  return count === null ? { kind: 'closed' } : { kind: 'lit', count };
}
