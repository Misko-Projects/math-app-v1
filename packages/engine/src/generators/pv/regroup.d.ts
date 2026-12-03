import type { ParamValues } from '@number-island/shared';
import type { Hto } from '../../formats/place-value';
import type { GeneratorDef } from '../types';
export declare const DECOMPOSITIONS: readonly ["canonical", "regrouped", "ones", "tens"];
export type Decomposition = (typeof DECOMPOSITIONS)[number];
/**
 * The hundreds, tens and ones of n shown one way, or null when n cannot be shown that way (no
 * place above the ones to break for `regrouped`, more than 99 ones for `ones`, no hundred to break
 * for `tens`, n ≥ 1000).
 */
export declare function decompose(n: number, how: Decomposition): Hto | null;
/**
 * The single trades from one decomposition to another, in the order a solution makes them:
 * hundreds split first, then the tens ↔ ones trades, then tens fused into hundreds. Each trade is
 * `down` (one piece becomes ten of the next smaller kind) or `up` (ten become one).
 */
export declare function tradesBetween(from: Hto, to: Hto): {
    kind: 'hundreds' | 'tens' | 'ones';
    dir: 'down' | 'up';
}[];
/**
 * The tray limits of a build-exact regroup item (PR #83 review, rounds 1–3). The mat starts at
 * `from`, already worth n, and must end with the `to` counts:
 * - a kind the trades use up (fewer in `to` than in `from`) holds any number, so a learner who
 *   puts pieces back can always take them again and finish (the model does not return prebuilt
 *   pieces to the tray), and any other kind can be rebuilt by trading it;
 * - every other shown kind holds none, so the tray never stands in for any one of the trades
 *   (no putting ten ones back for a rod).
 */
export declare function tradeLimits(from: Hto, to: Hto, withHundreds: boolean): Partial<Record<'hundreds' | 'tens' | 'ones', number>>;
/** The math features of an item: a function of its params and the template's format only. */
export declare function regroupFeatures(p: ParamValues, format: string): Record<string, number>;
export declare const pvRegroup: GeneratorDef;
//# sourceMappingURL=regroup.d.ts.map