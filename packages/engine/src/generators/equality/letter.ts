// A letter for the unknown (ALG.08, #17 slice 6f), shared by equality.eq and mul.facts. No imports,
// so either generator can use it without an import cycle.

import type { ParamValues } from '@number-island/shared';

/** The letters that may stand for an unknown: never x (the times sign), l, o or i. */
export const EQ_LETTERS = ['n', 'm', 'k', 't', 'y'] as const;

/** The item's letter for the unknown, or null for a box. */
export const eqLetter = (p: ParamValues): string | null => {
  const l = p.letter;
  return typeof l === 'string' && (EQ_LETTERS as readonly string[]).includes(l) ? l : null;
};
