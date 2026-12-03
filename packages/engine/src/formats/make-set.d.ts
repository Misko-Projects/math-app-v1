import { type FormatModel, type FormatState } from './types';
export interface MakeSetState extends FormatState<'make-set'> {
    count: number;
    /** Objects currently in the pile beside the container (taken out and not put back). */
    removed: number;
    /** Objects taken from the supply so far (net). */
    taken: number;
    /** `hands` container only: fingers raised on each hand. */
    hands: [number, number] | null;
    bundles: number;
    closed: boolean;
}
export declare const makeSet: FormatModel<'make-set', MakeSetState>;
//# sourceMappingURL=make-set.d.ts.map