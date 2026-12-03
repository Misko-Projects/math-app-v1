import { type QuadForm, type ShapeCard, type SortRule, type WidgetAction } from '@number-island/shared';
import type { Rng } from '../../rng';
import { type PartialOutput } from '../common';
/** Turns a card can be drawn at (45 and 135: a square stands on a corner, the "diamond"). */
export declare const QUAD_TURNS: readonly [20, 45, 135, 160, 250, 300];
/** Find-all sizes for the size misconception (`sizes`). */
export declare const QUAD_SCALES: readonly [0.85, 1, 1.15];
/** The light felts that hold plain-ink marks at 4.3:1 or better (ShapeView COLOR). */
export declare const QUAD_COLORS: readonly ["yellow", "green", "orange", "tan"];
export declare const QUAD_RULES: readonly ["kind", "square-corners", "equal-sides", "family"];
export declare const QUAD_KINDS: readonly ["square", "rectangle", "rhombus"];
type QuadKind = (typeof QUAD_KINDS)[number];
/** Find-all: 6 cards (two rows of three at the smallest area); sorts: 4 big cards (bigCards). */
export declare const QUAD_PICK_CARDS = 6;
export declare const QUAD_SORT_CARDS = 4;
export declare const isRectangle: (f: QuadForm) => boolean;
export declare const isRhombus: (f: QuadForm) => boolean;
export declare const isSquareForm: (f: QuadForm) => boolean;
/** Whether a form is a hit for "Tap every <kind>" (a square is a rectangle and a rhombus). */
export declare function formIs(f: QuadForm, kind: QuadKind): boolean;
export declare function quadCard(id: string, form: QuadForm, rng: Rng, opts: {
    turned: boolean;
    sizes: boolean;
}): ShapeCard;
/** The three family bins (GEO.14.t3), in order. Exclusive: a square fits only "Both". */
export declare const FAMILY_BINS: readonly [{
    readonly id: "rect";
    readonly label: "gen.geo.quads.bin.rect-only";
    readonly rule: SortRule;
}, {
    readonly id: "rhombus";
    readonly label: "gen.geo.quads.bin.rhombus-only";
    readonly rule: SortRule;
}, {
    readonly id: "both";
    readonly label: "gen.geo.quads.bin.both";
    readonly rule: SortRule;
}];
/** The narration key that names a form by its marks (ShapeSortWidget cardSpeech, options). */
export declare function quadSpeechKey(form: QuadForm): string;
/** Options of a GEO.14.t4 pick: one square and three shapes that are not the kind. */
export declare const QUAD_PICK_OPTIONS = 4;
export declare function quadsAccepts(p: Record<string, unknown>, format: string): boolean;
export interface QuadsBuilt {
    widget: PartialOutput['widget'];
    answer: PartialOutput['answer'];
    vars: Record<string, string | number>;
    math: Record<string, number>;
    highlight: WidgetAction[];
}
export declare function buildQuads(p: Record<string, unknown>, rng: Rng, format: string): QuadsBuilt;
/** The worked line for a card: why it fits (find-all) or which bin it goes in (sorts). */
export declare function quadStepKey(form: QuadForm, rule: string, kind: string): string;
export declare const QUADS_NARRATION: string[];
export {};
//# sourceMappingURL=quads3.d.ts.map