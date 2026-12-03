import type { GeneratorDef } from '../types';
export declare const RELATIONS: readonly ["above", "below", "beside", "next-to", "in-front-of", "behind", "left-of", "right-of"];
export type Relation = (typeof RELATIONS)[number];
/** The word that describes the anchor from the item's side ("the crab is above the crate" ⇒ below). */
export declare const INVERSE: Record<Relation, Relation>;
/** Anchor sprites (contexts.yaml nouns, so they have clips) and their size in scene units. */
export declare const ANCHOR_SIZE: Record<string, [number, number]>;
export declare const SCENE: {
    w: number;
    h: number;
};
export interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}
/**
 * A point that satisfies the relation around `box` (compose.relative regions; the widget's demo
 * drop point).
 */
export declare function pointFor(word: Relation, box: Box): {
    at: [number, number];
    layer?: 'front' | 'back';
};
export declare const geoPosition: GeneratorDef;
//# sourceMappingURL=position.d.ts.map