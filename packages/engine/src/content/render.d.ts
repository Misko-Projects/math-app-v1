import type { NarrationJson } from '@number-island/shared';
/**
 * Display text of `key` with `vars` interpolated. Returns the key itself when the line is missing
 * (content validation, V16, prevents that in shipped content).
 */
export declare function render(key: string, vars?: Record<string, string | number>, narration?: NarrationJson): string;
/** Interpolates one line (a narration `text` or `say`) with 03 §8.4 display formatting. */
export declare function renderLine(line: string, vars?: Record<string, string | number>, narration?: NarrationJson): string;
/**
 * The display text and, when it differs, the spoken form of a line, each interpolated. Checks that
 * a line never gives something away read both: the child hears `say` (03 §8.4).
 */
export declare function renderForms(key: string, vars?: Record<string, string | number>, narration?: NarrationJson): string[];
/** Slot names a line uses, in its display text and its spoken form. */
export declare function lineSlots(key: string, narration?: NarrationJson): string[];
//# sourceMappingURL=render.d.ts.map