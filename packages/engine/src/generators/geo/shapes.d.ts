import type { ShapeCard, ShapeKind, ShapeProps, StimulusSpec } from '@number-island/shared';
import type { Rng } from '../../rng';
/**
 * Attributes of each kind's typical card. Solids: `faces` counts flat faces, `curved` means the
 * solid has a curved surface (it can roll), `sides` and `corners` count edges and vertices.
 */
export declare const SHAPE_PROPS: Record<ShapeKind, ShapeProps>;
/** The flat kinds K items use, and the five pattern-block pieces (03 §3.2). */
export declare const K_FLAT: ShapeKind[];
export declare const PATTERN_BLOCKS: ShapeKind[];
export declare const POLYGONS: ShapeKind[];
export declare const QUADS: ShapeKind[];
export declare const K_SOLIDS: ShapeKind[];
export declare const SOLIDS: ShapeKind[];
export declare const COLORS: readonly ["red", "blue", "yellow", "green", "orange", "purple"];
/**
 * Pairs a child easily confuses with the target (03 §5.5 shape-sort `nearMiss`): an open figure
 * for a triangle, an oval for a circle. Inclusive pairs (a square among rectangles) are never used
 * as distractors, so K–1 items never hinge on shape families (GEO.14).
 */
export declare const NEAR_MISS: Partial<Record<ShapeKind, ShapeKind>>;
/** Whether `other` may be shown as a non-example of `kind`. */
export declare function distinctKinds(kind: ShapeKind, other: ShapeKind): boolean;
export interface CardStyle {
    /** Pattern-block colours (`pattern-blocks` representation). */
    blocks: boolean;
    nonPrototypical: boolean;
}
/** A shape card. Non-prototypical cards are turned and resized (03 §5.5 shape-sort). */
export declare function shapeCard(id: string, kind: ShapeKind, style: CardStyle, rng: Rng): ShapeCard;
export declare const shapeStimulus: (cards: ShapeCard[]) => StimulusSpec;
/** Flat props a sort rule reads (03 §5.5 SortRule): `shape` plus every ShapeProps field. */
export declare function cardProps(card: ShapeCard): Record<string, string | number | boolean>;
/** Island objects shaped like solids (GEO.07). Sprite ids are art-kit ids (05 §11). */
export declare const SOLID_OBJECTS: Partial<Record<ShapeKind, string[]>>;
export type Attribute = 'heavy' | 'long' | 'holds';
/**
 * Objects with clear measurable attributes (MEA.15). `undefined` means the attribute is not clear
 * enough for a K item (a jug is neither clearly long nor short), so the object is not used for it.
 * `big` is the size a child sees: a big, light kite against a small, heavy rock is a conflict item.
 */
export interface MeasureObject {
    sprite: string;
    heavy?: boolean;
    long?: boolean;
    holds?: boolean;
    big: boolean;
}
export declare const MEASURE_OBJECTS: MeasureObject[];
export declare const OBJECT_IDS: string[];
export declare function measureObject(sprite: string): MeasureObject | undefined;
/** The object's props on a shape-sort card: each clear attribute as a word value. */
export declare function objectProps(o: MeasureObject): Record<string, string | number | boolean>;
export declare const objectStimulus: (sprite: string, layoutSeed: number) => StimulusSpec;
//# sourceMappingURL=shapes.d.ts.map