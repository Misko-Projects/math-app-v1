// When an item's widget takes input (#34, 02 §5.6 "Latency", 06 §5). Framework-free.
//
// | moment                     | no text mode (K)                          | text mode (grade 1+)                                   |
// |----------------------------|-------------------------------------------|--------------------------------------------------------|
// | an item opens              | after the prompt (and a story) is said    | at once; the prompt plays on; a story stops at the     |
// |                            |                                           | child's first input                                    |
// | a scaffolded lesson item   | its opening hint first                    | the same (the hint opens the try)                      |
//
// The latency clock (`answerTime`): K starts it when the widget opens. Text mode arms it there and
// runs it from the first input or the end of the line said, whichever comes first.

/** Whether the widget takes input as soon as the item is shown (text mode, not a scaffold). */
export function opensAtOnce(o: { textLabels: boolean; scaffolded: boolean }): boolean {
  return o.textLabels && !o.scaffolded;
}
