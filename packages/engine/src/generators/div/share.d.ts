import type { ParamValues } from '@number-island/shared';
import type { GeneratorDef } from '../types';
/** Things to share; each has noun clips (contexts.yaml). */
export declare const SHARE_SPRITES: readonly ["shell", "fish", "crab", "pebble"];
/**
 * The pre-dealt counts: `each` for everyone, then `shift` moved from one recipient to the next
 * (the first two in display order, so the bigger plate is `big` and the smaller `big + 1`).
 */
export declare function predealtShares(p: ParamValues, big: number): number[];
export declare const divShare: GeneratorDef;
//# sourceMappingURL=share.d.ts.map