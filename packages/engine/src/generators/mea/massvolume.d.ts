import type { StimulusSpec } from '@number-island/shared';
import type { GeneratorDef } from '../types';
/**
 * Island objects by weight step (index + 1): a feather is the lightest, a pumpkin the heaviest.
 * The order matches everyday experience, so compare items can be answered without a balance.
 */
export declare const WEIGHABLES: readonly ["feather", "leaf", "shell", "apple", "coconut", "melon", "brick", "rock", "pumpkin"];
/**
 * The unit sorts (K02 slice 6c, MEA.17 and MEA.18, shape-sort with instrument scale or beaker):
 * things weighed in grams or in kilograms, and things that hold less or more than a liter. Only
 * things true beyond argument and far from the line: no apple or melon (about a tenth of, or a
 * few, kilograms), no jug (often about a liter, and the measuring picture of MEA.18).
 */
export declare const UNIT_SORTS: {
    readonly scale: {
        readonly first: {
            readonly label: "word.grams";
            readonly value: "g";
            readonly sprites: readonly ["feather", "leaf", "button", "shell"];
        };
        readonly second: {
            readonly label: "word.kilograms";
            readonly value: "kg";
            readonly sprites: readonly ["pumpkin", "log", "crate", "barrel"];
        };
    };
    readonly beaker: {
        readonly first: {
            readonly label: "word.less-than-liter";
            readonly value: "less";
            readonly sprites: readonly ["spoon", "thimble", "cup"];
        };
        readonly second: {
            readonly label: "word.more-than-liter";
            readonly value: "more";
            readonly sprites: readonly ["bucket", "tub", "barrel"];
        };
    };
};
/**
 * The comparisons everyday knowledge settles without a balance, by weight step: each key is
 * clearly heavier than every step listed for it. The order and shape-sort pictures carry no
 * numeral, so they only ask about these pairs; neighbours on the step scale (a rock and a melon, a
 * pumpkin and a brick, a leaf and a shell) are not in it. Feather and leaf are the light things;
 * melon, brick, rock and pumpkin the heavy ones; the shell sits above the feather only, the apple
 * above both light things, the coconut above the shell.
 */
export declare const CLEARLY_LIGHTER: Readonly<Record<number, readonly number[]>>;
/** Whether everyday knowledge settles that step `light` weighs less than step `heavy`. */
export declare function clearlyLighter(light: number, heavy: number): boolean;
/**
 * The gauge a reading is shown on: labels every second tick, room above the value, at least four
 * labels (K02 s6c: eight marks, so the felt scale and jug keep 32 px numerals and 22 px marks in
 * number-pad's picture at 960 × 600).
 */
export declare function gaugeFor(instrument: 'scale' | 'beaker', value: number, ticksEvery: number, unit: 'g' | 'kg' | 'L'): Extract<StimulusSpec, {
    kind: 'gauge';
}>;
export declare const meaMassVolume: GeneratorDef;
//# sourceMappingURL=massvolume.d.ts.map