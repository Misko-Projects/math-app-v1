import type { StimulusSpec } from '@number-island/shared';
import type { GeneratorDef } from '../types';
type FreeCut = {
    dir: 'v' | 'h';
    at: number;
    part?: number;
};
/**
 * The grids a FRA.16 cut draws (`den`, `cols`, `rows`), each with the free cuts of its worked
 * solution: one full cut, then each side cut a different way, so the parts are squares and bars
 * of one size. Parts are numbered in reading order, so the part cut first keeps its number.
 */
export declare const NONCONGRUENT_DEMOS: readonly {
    den: number;
    cols: number;
    rows: number;
    cuts: FreeCut[];
}[];
/** The denominators a grade 3 name item draws (03 §3.11: 2, 3, 4, 6 and 8). */
export declare const NAME_DENS: readonly [2, 3, 4, 6, 8];
/** The fraction stimulus has no square; pictures of a square are drawn as a rectangle. */
type PictureShape = 'circle' | 'rect' | 'bar';
/** The word a pick item asks for (word clips: halves, fourths, unequal-parts). */
export declare function pickWord(ask: string, den: number): string;
/** Guided cut lines a shape needs for `den` equal parts (solution steps cut each once). */
export declare function cutLines(shape: string, den: number): number;
export declare function fractionPicture(shape: PictureShape, parts: number, shaded: number, equalParts: boolean): StimulusSpec;
export declare const fracPartition: GeneratorDef;
export {};
//# sourceMappingURL=partition.d.ts.map