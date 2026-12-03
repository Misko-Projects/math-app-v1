import type { GeneratorDef } from '../types';
import { type Outline } from './outlines';
/**
 * Whether the target card (kind and scale) draws exactly this outline: the same side lengths and
 * area as the kind's piece at `resultScale`. Numeral-pick only uses such outlines, so two outlines
 * with one card are the same shape and never ask for different pairs. A 3 × 1 rectangle is not the
 * card's 2 × 1 rectangle at any scale, so `long-rectangle` is shape-compose only.
 */
export declare function drawsAsCard(o: Outline): boolean;
export declare const geoCompose: GeneratorDef;
//# sourceMappingURL=compose.d.ts.map