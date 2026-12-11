// When an item's widget takes input (#34, 02 §5.6 "Latency", 06 §5). Framework-free.
//
// | moment                     | no text mode (K)                          | text mode (grade 1+)                                   |
// |----------------------------|-------------------------------------------|--------------------------------------------------------|
// | an item opens              | after the prompt (and a story) is said    | at once; the prompt plays on; a story stops at the     |
// |                            |                                           | child's first input                                    |
// | a scaffolded lesson item   | its opening hint first                    | the same (the hint opens the try)                      |
// | a wrong try, plain rung    | feedback line, hint line (level 1: the    | feedback line, then at once; the hint's words are in   |
// |                            | prompt again), then open                  | the bubble and its line plays on until the next input  |
// | a wrong try, rung that     | feedback line, hint line, its             | feedback line, its demonstration (with its line), then |
// | drives the widget          | demonstration, then open                  | open; the line plays on                                |
// | the lightbulb              | the rung, then open                       | as a wrong try, without the feedback line              |
// | the worked solution        | it plays, then Next                       | the same                                               |
//
// The latency clock (`answerTime`): K starts it when the widget opens. Text mode arms it there and
// runs it from the first input or the end of the line said, whichever comes first.

import type { HintStep, WidgetAction } from '@number-island/shared';

/** Whether the widget takes input as soon as the item is shown (text mode, not a scaffold). */
export function opensAtOnce(o: { textLabels: boolean; scaffolded: boolean }): boolean {
  return o.textLabels && !o.scaffolded;
}

export interface HandBack {
  /** The widget is the child's again before the rung's line has been said. */
  early: boolean;
  /** What the rung does on the widget (played on a fresh widget, before the child has it). */
  demo: WidgetAction[];
  /** The rung says the item's prompt again after its line (level 1, "Let's hear it again"). */
  replayPrompt: boolean;
}

/**
 * How a hint rung hands the item back. In text mode the child may act once the feedback line has
 * been said (and the rung's demonstration, if it drives the widget, has played); without text
 * mode the rung plays in full first, as before. A rung that opens a scaffolded try always plays in
 * full.
 */
export function handBack(
  step: Pick<HintStep, 'actions'>,
  o: { textLabels: boolean; opening: boolean },
): HandBack {
  const all = step.actions ?? [];
  return {
    early: o.textLabels && !o.opening,
    demo: all.filter((a) => a.op !== 'replay-prompt'),
    replayPrompt: all.some((a) => a.op === 'replay-prompt'),
  };
}
