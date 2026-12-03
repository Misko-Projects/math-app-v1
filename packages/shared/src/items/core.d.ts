import { z } from 'zod';
import { type MisconceptionId } from '../ids';
/** 02 §5.2. Each format has exactly one widget. */
export type ItemFormat = 'tap-count' | 'make-set' | 'dot-flash' | 'numeral-pick' | 'number-pad' | 'compare' | 'order' | 'tenframe-fill' | 'number-bond' | 'rekenrek' | 'number-line-place' | 'number-line-jump' | 'hundred-chart' | 'base-ten-build' | 'base-ten-trade' | 'expanded-form' | 'array-build' | 'equal-groups' | 'equal-share' | 'fraction-cut' | 'fraction-pick' | 'fraction-line' | 'clock-set' | 'clock-read' | 'coin-pay' | 'coin-count' | 'make-change' | 'measure-length' | 'compare-length' | 'area-tiles' | 'perimeter-walk' | 'shape-compose' | 'shape-sort' | 'pattern-extend' | 'balance' | 'bar-graph-read' | 'bar-graph-build' | 'story-problem' | 'puzzle-grid';
/** All 39 formats in 02 §5.2 order. */
export declare const ITEM_FORMATS: readonly ["tap-count", "make-set", "dot-flash", "numeral-pick", "number-pad", "compare", "order", "tenframe-fill", "number-bond", "rekenrek", "number-line-place", "number-line-jump", "hundred-chart", "base-ten-build", "base-ten-trade", "expanded-form", "array-build", "equal-groups", "equal-share", "fraction-cut", "fraction-pick", "fraction-line", "clock-set", "clock-read", "coin-pay", "coin-count", "make-change", "measure-length", "compare-length", "area-tiles", "perimeter-walk", "shape-compose", "shape-sort", "pattern-extend", "balance", "bar-graph-read", "bar-graph-build", "story-problem", "puzzle-grid"];
export declare const itemFormatSchema: z.ZodEnum<{
    "tap-count": "tap-count";
    "make-set": "make-set";
    "dot-flash": "dot-flash";
    "numeral-pick": "numeral-pick";
    "number-pad": "number-pad";
    compare: "compare";
    order: "order";
    "tenframe-fill": "tenframe-fill";
    "number-bond": "number-bond";
    rekenrek: "rekenrek";
    "number-line-place": "number-line-place";
    "number-line-jump": "number-line-jump";
    "hundred-chart": "hundred-chart";
    "base-ten-build": "base-ten-build";
    "base-ten-trade": "base-ten-trade";
    "expanded-form": "expanded-form";
    "array-build": "array-build";
    "equal-groups": "equal-groups";
    "equal-share": "equal-share";
    "fraction-cut": "fraction-cut";
    "fraction-pick": "fraction-pick";
    "fraction-line": "fraction-line";
    "clock-set": "clock-set";
    "clock-read": "clock-read";
    "coin-pay": "coin-pay";
    "coin-count": "coin-count";
    "make-change": "make-change";
    "measure-length": "measure-length";
    "compare-length": "compare-length";
    "area-tiles": "area-tiles";
    "perimeter-walk": "perimeter-walk";
    "shape-compose": "shape-compose";
    "shape-sort": "shape-sort";
    "pattern-extend": "pattern-extend";
    balance: "balance";
    "bar-graph-read": "bar-graph-read";
    "bar-graph-build": "bar-graph-build";
    "story-problem": "story-problem";
    "puzzle-grid": "puzzle-grid";
}>;
export type Tier = 'concrete' | 'pictorial' | 'abstract';
export declare const TIERS: readonly ["concrete", "pictorial", "abstract"];
export declare const tierSchema: z.ZodEnum<{
    concrete: "concrete";
    pictorial: "pictorial";
    abstract: "abstract";
}>;
/** 03 §3.2 closed list. */
export type RepresentationId = 'objects' | 'fingers' | 'dots' | 'five-frame' | 'ten-frame' | 'double-ten-frame' | 'rekenrek' | 'number-path' | 'number-line' | 'open-number-line' | 'hundred-chart' | 'bundles' | 'base-ten' | 'pv-chart' | 'expanded' | 'words' | 'number-bond' | 'bar-model' | 'balance' | 'groups' | 'array' | 'area-model' | 'area-grid' | 'tiles' | 'fraction-shape' | 'fraction-strip' | 'fraction-line' | 'shapes' | 'solids' | 'pattern-blocks' | 'dot-grid' | 'units' | 'ruler' | 'scale' | 'beaker' | 'thermometer' | 'clock' | 'digital-clock' | 'timeline' | 'coins' | 'bills' | 'picture-graph' | 'bar-graph' | 'line-plot' | 'tally' | 'table' | 'story' | 'symbols';
/** 02 §5.1 name; the ids are the 03 §3.2 list. */
export type Representation = RepresentationId;
export declare const REPRESENTATION_IDS: readonly ["objects", "fingers", "dots", "five-frame", "ten-frame", "double-ten-frame", "rekenrek", "number-path", "number-line", "open-number-line", "hundred-chart", "bundles", "base-ten", "pv-chart", "expanded", "words", "number-bond", "bar-model", "balance", "groups", "array", "area-model", "area-grid", "tiles", "fraction-shape", "fraction-strip", "fraction-line", "shapes", "solids", "pattern-blocks", "dot-grid", "units", "ruler", "scale", "beaker", "thermometer", "clock", "digital-clock", "timeline", "coins", "bills", "picture-graph", "bar-graph", "line-plot", "tally", "table", "story", "symbols"];
export declare const representationIdSchema: z.ZodEnum<{
    array: "array";
    "number-bond": "number-bond";
    rekenrek: "rekenrek";
    "hundred-chart": "hundred-chart";
    "fraction-line": "fraction-line";
    balance: "balance";
    objects: "objects";
    fingers: "fingers";
    dots: "dots";
    "five-frame": "five-frame";
    "ten-frame": "ten-frame";
    "double-ten-frame": "double-ten-frame";
    "number-path": "number-path";
    "number-line": "number-line";
    "open-number-line": "open-number-line";
    bundles: "bundles";
    "base-ten": "base-ten";
    "pv-chart": "pv-chart";
    expanded: "expanded";
    words: "words";
    "bar-model": "bar-model";
    groups: "groups";
    "area-model": "area-model";
    "area-grid": "area-grid";
    tiles: "tiles";
    "fraction-shape": "fraction-shape";
    "fraction-strip": "fraction-strip";
    shapes: "shapes";
    solids: "solids";
    "pattern-blocks": "pattern-blocks";
    "dot-grid": "dot-grid";
    units: "units";
    ruler: "ruler";
    scale: "scale";
    beaker: "beaker";
    thermometer: "thermometer";
    clock: "clock";
    "digital-clock": "digital-clock";
    timeline: "timeline";
    coins: "coins";
    bills: "bills";
    "picture-graph": "picture-graph";
    "bar-graph": "bar-graph";
    "line-plot": "line-plot";
    tally: "tally";
    table: "table";
    story: "story";
    symbols: "symbols";
}>;
export declare const representationSchema: z.ZodEnum<{
    array: "array";
    "number-bond": "number-bond";
    rekenrek: "rekenrek";
    "hundred-chart": "hundred-chart";
    "fraction-line": "fraction-line";
    balance: "balance";
    objects: "objects";
    fingers: "fingers";
    dots: "dots";
    "five-frame": "five-frame";
    "ten-frame": "ten-frame";
    "double-ten-frame": "double-ten-frame";
    "number-path": "number-path";
    "number-line": "number-line";
    "open-number-line": "open-number-line";
    bundles: "bundles";
    "base-ten": "base-ten";
    "pv-chart": "pv-chart";
    expanded: "expanded";
    words: "words";
    "bar-model": "bar-model";
    groups: "groups";
    "area-model": "area-model";
    "area-grid": "area-grid";
    tiles: "tiles";
    "fraction-shape": "fraction-shape";
    "fraction-strip": "fraction-strip";
    shapes: "shapes";
    solids: "solids";
    "pattern-blocks": "pattern-blocks";
    "dot-grid": "dot-grid";
    units: "units";
    ruler: "ruler";
    scale: "scale";
    beaker: "beaker";
    thermometer: "thermometer";
    clock: "clock";
    "digital-clock": "digital-clock";
    timeline: "timeline";
    coins: "coins";
    bills: "bills";
    "picture-graph": "picture-graph";
    "bar-graph": "bar-graph";
    "line-plot": "line-plot";
    tally: "tally";
    table: "table";
    story: "story";
    symbols: "symbols";
}>;
/** 03 §8.1: a lowercase namespace, then dot-separated segments (`tp.ADD.08.t1.prompt`). */
export declare const NARRATION_KEY_PATTERN: RegExp;
/** FeedbackKey: a NarrationKey under the `fb.*` namespace. */
export declare const FEEDBACK_KEY_PATTERN: RegExp;
/** `<family>.<name>`, e.g. `addsub.facts` (03 §5.6). */
export declare const GENERATOR_ID_PATTERN: RegExp;
/** 03 §8.1 grammar; checked by the schema (plain string at the type level, like the ids). */
export type NarrationKey = string;
/** Always under the fb.* namespace. */
export type FeedbackKey = NarrationKey;
/** `<family>.<name>`, e.g. `addsub.facts` (03 §5.6). */
export type GeneratorId = string;
/** Art-kit object sprite id, e.g. `fish`, `plank`, `shell` (05 §11). */
export type SpriteId = string;
/** contexts.yaml id (03 §4.6). */
export type ContextId = string;
export declare const narrationKeySchema: z.ZodString;
export declare const feedbackKeySchema: z.ZodString;
export declare const generatorIdSchema: z.ZodString;
export declare const spriteIdSchema: z.ZodString;
export declare const contextIdSchema: z.ZodString;
export type ParamValue = number | string | boolean;
export type ParamValues = Record<string, ParamValue>;
export declare const paramValueSchema: z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>;
export declare const paramValuesSchema: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>;
export interface ObjectSet {
    count: number;
    sprite: SpriteId;
    layout: 'line' | 'array' | 'circle' | 'scatter' | 'ten-frame' | 'double-ten-frame' | 'dice' | 'groups';
    rows?: number;
    groups?: number[];
    distractors?: {
        sprite: SpriteId;
        count: number;
    };
    sizeVaries?: boolean;
    layoutSeed: number;
}
export declare const objectSetSchema: z.ZodObject<{
    count: z.ZodNumber;
    sprite: z.ZodString;
    layout: z.ZodEnum<{
        array: "array";
        "ten-frame": "ten-frame";
        "double-ten-frame": "double-ten-frame";
        groups: "groups";
        line: "line";
        circle: "circle";
        scatter: "scatter";
        dice: "dice";
    }>;
    rows: z.ZodOptional<z.ZodNumber>;
    groups: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
    distractors: z.ZodOptional<z.ZodObject<{
        sprite: z.ZodString;
        count: z.ZodNumber;
    }, z.core.$strip>>;
    sizeVaries: z.ZodOptional<z.ZodBoolean>;
    layoutSeed: z.ZodNumber;
}, z.core.$strip>;
export type ExpressionToken = {
    t: 'num';
    v: number;
} | {
    t: 'op';
    v: '+' | '-' | '×' | '÷';
} | {
    t: 'rel';
    v: '=' | '<' | '>' | '?';
} | {
    t: 'blank';
    id: string;
} | {
    t: 'var';
    name: string;
} | {
    t: 'frac';
    a: number | 'blank';
    b: number | 'blank';
} | {
    t: 'money';
    cents: number;
    style: 'cents' | 'dollars';
} | {
    t: 'time';
    h: number;
    m: number;
} | {
    t: 'paren';
    v: '(' | ')';
}
/**
 * A number with one digit in a box the child fills (PUZ.10, K02 slice 6g): `d` its digits,
 * one of them 'blank', boxed as the number-pad blank `id` (one digit). A token of its own, so
 * a reader that does not know it cannot draw the number with its answer in it.
 */
 | {
    t: 'digits';
    d: (number | 'blank')[];
    id: string;
};
export declare const expressionTokenSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    t: z.ZodLiteral<"num">;
    v: z.ZodNumber;
}, z.core.$strip>, z.ZodObject<{
    t: z.ZodLiteral<"op">;
    v: z.ZodEnum<{
        "+": "+";
        "-": "-";
        "\u00D7": "×";
        "\u00F7": "÷";
    }>;
}, z.core.$strip>, z.ZodObject<{
    t: z.ZodLiteral<"rel">;
    v: z.ZodEnum<{
        "=": "=";
        "<": "<";
        ">": ">";
        "?": "?";
    }>;
}, z.core.$strip>, z.ZodObject<{
    t: z.ZodLiteral<"blank">;
    id: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    t: z.ZodLiteral<"var">;
    name: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    t: z.ZodLiteral<"frac">;
    a: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>;
    b: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>;
}, z.core.$strip>, z.ZodObject<{
    t: z.ZodLiteral<"money">;
    cents: z.ZodNumber;
    style: z.ZodEnum<{
        cents: "cents";
        dollars: "dollars";
    }>;
}, z.core.$strip>, z.ZodObject<{
    t: z.ZodLiteral<"time">;
    h: z.ZodNumber;
    m: z.ZodNumber;
}, z.core.$strip>, z.ZodObject<{
    t: z.ZodLiteral<"paren">;
    v: z.ZodEnum<{
        "(": "(";
        ")": ")";
    }>;
}, z.core.$strip>, z.ZodObject<{
    t: z.ZodLiteral<"digits">;
    d: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>>;
    id: z.ZodString;
}, z.core.$strip>], "t">;
export interface ExpressionSpec {
    tokens: ExpressionToken[];
}
export declare const expressionSpecSchema: z.ZodObject<{
    tokens: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        t: z.ZodLiteral<"num">;
        v: z.ZodNumber;
    }, z.core.$strip>, z.ZodObject<{
        t: z.ZodLiteral<"op">;
        v: z.ZodEnum<{
            "+": "+";
            "-": "-";
            "\u00D7": "×";
            "\u00F7": "÷";
        }>;
    }, z.core.$strip>, z.ZodObject<{
        t: z.ZodLiteral<"rel">;
        v: z.ZodEnum<{
            "=": "=";
            "<": "<";
            ">": ">";
            "?": "?";
        }>;
    }, z.core.$strip>, z.ZodObject<{
        t: z.ZodLiteral<"blank">;
        id: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        t: z.ZodLiteral<"var">;
        name: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        t: z.ZodLiteral<"frac">;
        a: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>;
        b: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>;
    }, z.core.$strip>, z.ZodObject<{
        t: z.ZodLiteral<"money">;
        cents: z.ZodNumber;
        style: z.ZodEnum<{
            cents: "cents";
            dollars: "dollars";
        }>;
    }, z.core.$strip>, z.ZodObject<{
        t: z.ZodLiteral<"time">;
        h: z.ZodNumber;
        m: z.ZodNumber;
    }, z.core.$strip>, z.ZodObject<{
        t: z.ZodLiteral<"paren">;
        v: z.ZodEnum<{
            "(": "(";
            ")": ")";
        }>;
    }, z.core.$strip>, z.ZodObject<{
        t: z.ZodLiteral<"digits">;
        d: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>>;
        id: z.ZodString;
    }, z.core.$strip>], "t">>;
}, z.core.$strip>;
export type CoinKind = 'penny' | 'nickel' | 'dime' | 'quarter';
export declare const COIN_KINDS: readonly ["penny", "nickel", "dime", "quarter"];
export declare const coinKindSchema: z.ZodEnum<{
    penny: "penny";
    nickel: "nickel";
    dime: "dime";
    quarter: "quarter";
}>;
/** The most pieces a purse or a coins picture shows, in coin slots; a bill takes `BILL_SLOTS`. */
export declare const COIN_SLOTS_MAX = 12;
export declare const BILL_SLOTS = 3;
/** The bills a purse or a picture can show, in dollars. */
export declare const BILL_DOLLARS: readonly number[];
export declare const billSchema: z.ZodNumber;
/** The coin slots a set of coins and bills takes. */
export declare const coinSlots: (side: {
    coins: readonly unknown[];
    bills?: readonly unknown[];
}) => number;
export type ShapeKind = 'circle' | 'triangle' | 'square' | 'rectangle' | 'rhombus' | 'trapezoid' | 'pentagon' | 'hexagon' | 'octagon' | 'oval' | 'kite' | 'quadrilateral' | 'open-figure' | 'cube' | 'cone' | 'cylinder' | 'sphere' | 'rect-prism' | 'pyramid';
export declare const SHAPE_KINDS: readonly ["circle", "triangle", "square", "rectangle", "rhombus", "trapezoid", "pentagon", "hexagon", "octagon", "oval", "kite", "quadrilateral", "open-figure", "cube", "cone", "cylinder", "sphere", "rect-prism", "pyramid"];
export declare const shapeKindSchema: z.ZodEnum<{
    circle: "circle";
    triangle: "triangle";
    square: "square";
    rectangle: "rectangle";
    rhombus: "rhombus";
    trapezoid: "trapezoid";
    pentagon: "pentagon";
    hexagon: "hexagon";
    octagon: "octagon";
    oval: "oval";
    kite: "kite";
    quadrilateral: "quadrilateral";
    "open-figure": "open-figure";
    cube: "cube";
    cone: "cone";
    cylinder: "cylinder";
    sphere: "sphere";
    "rect-prism": "rect-prism";
    pyramid: "pyramid";
}>;
export interface ShapeProps {
    sides: number;
    corners: number;
    rightAngles: number;
    equalSides: boolean;
    parallelPairs: number;
    curved: boolean;
    closed: boolean;
    solid: boolean;
    faces?: number;
}
export declare const shapePropsSchema: z.ZodObject<{
    sides: z.ZodNumber;
    corners: z.ZodNumber;
    rightAngles: z.ZodNumber;
    equalSides: z.ZodBoolean;
    parallelPairs: z.ZodNumber;
    curved: z.ZodBoolean;
    closed: z.ZodBoolean;
    solid: z.ZodBoolean;
    faces: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>;
/**
 * A grade 3 quadrilateral drawing (03 §5.6 geo.identify `quads3`): exact corners in `./quads`,
 * drawn with its equal-side ticks and square-corner boxes always on.
 */
export declare const QUAD_FORMS: readonly ["square", "rect-3-2", "rhombus-60", "rhombus-70", "trapezoid-iso", "kite", "quad"];
export type QuadForm = (typeof QUAD_FORMS)[number];
export declare const quadFormSchema: z.ZodEnum<{
    square: "square";
    kite: "kite";
    "rect-3-2": "rect-3-2";
    "rhombus-60": "rhombus-60";
    "rhombus-70": "rhombus-70";
    "trapezoid-iso": "trapezoid-iso";
    quad: "quad";
}>;
export interface ShapeCard {
    id: string;
    shape: ShapeKind;
    props: ShapeProps;
    rotationDeg: number;
    scale: number;
    color: string;
    /** A grade 3 quadrilateral drawing (its marks always drawn); absent on every other card. */
    form?: QuadForm;
}
export declare const shapeCardSchema: z.ZodObject<{
    id: z.ZodString;
    shape: z.ZodEnum<{
        circle: "circle";
        triangle: "triangle";
        square: "square";
        rectangle: "rectangle";
        rhombus: "rhombus";
        trapezoid: "trapezoid";
        pentagon: "pentagon";
        hexagon: "hexagon";
        octagon: "octagon";
        oval: "oval";
        kite: "kite";
        quadrilateral: "quadrilateral";
        "open-figure": "open-figure";
        cube: "cube";
        cone: "cone";
        cylinder: "cylinder";
        sphere: "sphere";
        "rect-prism": "rect-prism";
        pyramid: "pyramid";
    }>;
    props: z.ZodObject<{
        sides: z.ZodNumber;
        corners: z.ZodNumber;
        rightAngles: z.ZodNumber;
        equalSides: z.ZodBoolean;
        parallelPairs: z.ZodNumber;
        curved: z.ZodBoolean;
        closed: z.ZodBoolean;
        solid: z.ZodBoolean;
        faces: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>;
    rotationDeg: z.ZodNumber;
    scale: z.ZodNumber;
    color: z.ZodString;
    form: z.ZodOptional<z.ZodEnum<{
        square: "square";
        kite: "kite";
        "rect-3-2": "rect-3-2";
        "rhombus-60": "rhombus-60";
        "rhombus-70": "rhombus-70";
        "trapezoid-iso": "trapezoid-iso";
        quad: "quad";
    }>>;
}, z.core.$strip>;
export interface ChartSpec {
    kind: 'picture' | 'bar' | 'line-plot' | 'tally' | 'table';
    orientation: 'vertical' | 'horizontal';
    categories: {
        id: string;
        label: NarrationKey;
        value: number;
    }[];
    scale: 1 | 2 | 5 | 10;
    axisMax: number;
    lineScale?: {
        min: number;
        max: number;
        step: number;
    };
}
/**
 * The supported ranges of the pictures the widget kit draws from numbers (`chart` and `fraction`
 * stimuli, 03 §5.1). The schemas below enforce every one, so a picture that validates can be
 * drawn exactly: equal parts equal, bars on one scale, numerals readable.
 */
/** Categories of a picture graph, bar graph, tally chart or table: 1 to 6. */
export declare const CHART_CATEGORIES_MAX = 6;
/** Steps on the value axis (the axis top ÷ `scale`): at most 20, so 20 at scale 1, 200 at 10. */
export declare const CHART_AXIS_STEPS_MAX = 20;
/** Positions on a line plot's scale: at most 25. */
export declare const CHART_LINE_POSITIONS_MAX = 25;
/** The steps a line plot's scale may count in. */
export declare const CHART_LINE_STEPS: readonly number[];
/**
 * Categories of a `chart` stimulus: 1 or 2. A stimulus chart is a vertical bar graph (the picture
 * a compare side or a number-pad item shows); two columns with a three-digit axis are the widest
 * chart that keeps 32 px numerals in a compare side of the smallest widget area. The other kinds
 * and bigger graphs belong to the bar-graph formats, which give the chart the whole widget.
 */
export declare const CHART_STIMULUS_CATEGORIES_MAX = 2;
/** Parts a `fraction` picture is cut into: 1 to 12 (`shaded` is 0 to `parts`). */
export declare const FRACTION_PARTS_MAX = 12;
/** Rounds away binary noise (0.1 + 0.2), so chart positions and part symbols compare exactly. */
export declare const chartTidy: (x: number) => number;
/** The top of a chart's value axis: `axisMax` rounded up to a multiple of `scale` (≥ one step). */
export declare function chartAxisTop(chart: Pick<ChartSpec, 'axisMax' | 'scale'>): number;
/** The id of a line-plot position: the number as written ("2", "1.5", "0.25"). */
export declare const chartPositionId: (at: number) => string;
/**
 * The positions of a line plot's scale, min to max by step. Empty when the scale is not valid or
 * is longer than the schema allows (so an unchecked scale never builds a huge list).
 */
export declare function chartLinePositions(scale: NonNullable<ChartSpec['lineScale']>): number[];
/** Whether a value is a whole number of half symbols at this scale (picture graphs). */
export declare const chartHalvesOfScale: (value: number, scale: number) => boolean;
/**
 * The rules every chart meets so that it can be drawn exactly (`chartSpecSchema` applies them;
 * `path` is where the chart sits in the value being checked).
 */
export declare function chartIssues(chart: ChartSpec, ctx: z.RefinementCtx, path: (string | number)[]): void;
export declare const chartSpecSchema: z.ZodObject<{
    kind: z.ZodEnum<{
        "line-plot": "line-plot";
        tally: "tally";
        table: "table";
        picture: "picture";
        bar: "bar";
    }>;
    orientation: z.ZodEnum<{
        vertical: "vertical";
        horizontal: "horizontal";
    }>;
    categories: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
        value: z.ZodNumber;
    }, z.core.$strip>>;
    scale: z.ZodLiteral<1 | 2 | 10 | 5>;
    axisMax: z.ZodNumber;
    lineScale: z.ZodOptional<z.ZodObject<{
        min: z.ZodNumber;
        max: z.ZodNumber;
        step: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>;
/**
 * One whole cut into parts along its grid lines (FRA.16, K02 slice 4c-2): a `cols` × `rows` grid
 * of squares, each part the cell indices it covers (reading order, row by row). The picture colours
 * each part and draws thick lines between parts; it never writes a size on a part. Every part is a
 * rectangle of at least 2 squares, so its spoken name ("a bar 4 squares long") tells all of it.
 */
export interface GridPartsSpec {
    kind: 'grid-parts';
    cols: number;
    rows: number;
    parts: number[][];
}
/** Grid sizes a grid-parts picture draws: up to 8 squares across and 4 down, 2 to 6 parts. */
export declare const GRID_PARTS_COLS_MAX = 8;
export declare const GRID_PARTS_ROWS_MAX = 4;
export declare const GRID_PARTS_PARTS_MAX = 6;
/** The rectangle a set of cells fills in a `cols`-wide grid, or null when it is not one. */
export declare function gridPartRect(cells: readonly number[], cols: number): {
    col: number;
    row: number;
    w: number;
    h: number;
} | null;
/** Static pictures used by many formats (03 §5.1). */
export type StimulusSpec = {
    kind: 'none';
} | GridPartsSpec | {
    kind: 'objects';
    set: ObjectSet;
} | {
    kind: 'dots';
    arrangement: 'dice' | 'scatter' | 'five-frame' | 'ten-frame' | 'double-ten-frame' | 'fingers' | 'groups';
    groups: number[];
} | {
    kind: 'ten-frame';
    frames: 1 | 2;
    filled: number[];
    colors?: ('a' | 'b')[][];
} | {
    kind: 'rekenrek';
    rows: [number, number];
} | {
    kind: 'base-ten';
    thousands?: number;
    hundreds: number;
    tens: number;
    ones: number;
    wholeIs?: 'unit' | 'flat';
} | {
    kind: 'number-line';
    min: number;
    max: number;
    ticksEvery: number | null;
    labelsEvery: number | null;
    marks?: {
        at: number;
        label?: string;
        arrow?: boolean;
    }[];
    jumps?: {
        from: number;
        to: number;
    }[];
} | {
    kind: 'bar-model';
    /** null (only with `lower`): the first step's result, a blank piece both bars share. */
    parts: (number | '?' | null)[];
    whole: number | '?' | null;
    compare?: {
        bigger: number | '?';
        smaller: number | '?';
    };
    /** A two-step model's second bar (#17 slice 4d), drawn under the first. */
    lower?: {
        parts: (number | '?' | null)[];
        whole: number | '?' | null;
    };
    /** ALG.08 (#17 slice 6f): the unknown is drawn and named as this letter instead of "?". */
    letter?: string;
} | {
    kind: 'number-bond';
    whole: number | '?';
    parts: (number | '?')[];
} | {
    /**
     * A rectangle drawn to its sides' proportions (MUL.23, #17 slice 6f): w across, h down, each
     * side labelled with its length and unit, the area inside in square units; `unknown` is
     * the one drawn as "?". No grid: the picture is for structure, never for counting.
     */
    kind: 'area-model';
    w: number;
    h: number;
    unknown: 'w' | 'h' | 'area';
    unit: 'ft' | 'm';
} | {
    kind: 'groups';
    groups: number;
    perGroup: number;
    sprite: SpriteId;
} | {
    kind: 'array';
    rows: number;
    cols: number;
    sprite?: SpriteId;
    split?: {
        atCol: number;
    };
} | {
    kind: 'fraction';
    shape: 'circle' | 'rect' | 'bar' | 'loaf';
    parts: number;
    shaded: number;
    equalParts: boolean;
    /**
     * A second strip of the same whole under this one (K02 slice 5c, FRA.05; `bar` with equal
     * parts only): the same length, height and left edge, so equal shaded lengths line up.
     */
    below?: {
        parts: number;
        shaded: number;
    };
} | {
    kind: 'gauge';
    instrument: 'scale' | 'beaker' | 'thermometer';
    min: number;
    max: number;
    ticksEvery: number;
    labelsEvery: number;
    value: number;
    unit: 'g' | 'kg' | 'L' | 'degF' | 'degC';
} | {
    kind: 'clock';
    h: number;
    m: number;
    numerals: boolean;
    digital?: boolean;
} | {
    kind: 'coins';
    coins: CoinKind[];
    bills?: number[];
} | {
    kind: 'shape';
    shapes: ShapeCard[];
} | {
    kind: 'chart';
    chart: ChartSpec;
} | {
    kind: 'expression';
    expr: ExpressionSpec;
} | {
    kind: 'scene';
    context: ContextId;
    sprites: {
        sprite: SpriteId;
        count: number;
    }[];
};
/** An area-model rectangle's side is at most this long (MUL.23: factors to 10). */
export declare const AREA_MODEL_SIDE_MAX = 10;
export declare const stimulusSpecSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    kind: z.ZodLiteral<"none">;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"objects">;
    set: z.ZodObject<{
        count: z.ZodNumber;
        sprite: z.ZodString;
        layout: z.ZodEnum<{
            array: "array";
            "ten-frame": "ten-frame";
            "double-ten-frame": "double-ten-frame";
            groups: "groups";
            line: "line";
            circle: "circle";
            scatter: "scatter";
            dice: "dice";
        }>;
        rows: z.ZodOptional<z.ZodNumber>;
        groups: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        distractors: z.ZodOptional<z.ZodObject<{
            sprite: z.ZodString;
            count: z.ZodNumber;
        }, z.core.$strip>>;
        sizeVaries: z.ZodOptional<z.ZodBoolean>;
        layoutSeed: z.ZodNumber;
    }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"dots">;
    arrangement: z.ZodEnum<{
        fingers: "fingers";
        "five-frame": "five-frame";
        "ten-frame": "ten-frame";
        "double-ten-frame": "double-ten-frame";
        groups: "groups";
        scatter: "scatter";
        dice: "dice";
    }>;
    groups: z.ZodArray<z.ZodNumber>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"ten-frame">;
    frames: z.ZodLiteral<1 | 2>;
    filled: z.ZodArray<z.ZodNumber>;
    colors: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodEnum<{
        a: "a";
        b: "b";
    }>>>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"rekenrek">;
    rows: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"base-ten">;
    thousands: z.ZodOptional<z.ZodNumber>;
    hundreds: z.ZodNumber;
    tens: z.ZodNumber;
    ones: z.ZodNumber;
    wholeIs: z.ZodOptional<z.ZodEnum<{
        flat: "flat";
        unit: "unit";
    }>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"number-line">;
    min: z.ZodNumber;
    max: z.ZodNumber;
    ticksEvery: z.ZodNullable<z.ZodNumber>;
    labelsEvery: z.ZodNullable<z.ZodNumber>;
    marks: z.ZodOptional<z.ZodArray<z.ZodObject<{
        at: z.ZodNumber;
        label: z.ZodOptional<z.ZodString>;
        arrow: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>>>;
    jumps: z.ZodOptional<z.ZodArray<z.ZodObject<{
        from: z.ZodNumber;
        to: z.ZodNumber;
    }, z.core.$strip>>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"bar-model">;
    parts: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">, z.ZodNull]>>;
    whole: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">, z.ZodNull]>;
    compare: z.ZodOptional<z.ZodObject<{
        bigger: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">]>;
        smaller: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">]>;
    }, z.core.$strip>>;
    lower: z.ZodOptional<z.ZodObject<{
        parts: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">, z.ZodNull]>>;
        whole: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">, z.ZodNull]>;
    }, z.core.$strip>>;
    letter: z.ZodOptional<z.ZodString>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"number-bond">;
    whole: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">]>;
    parts: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">]>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"area-model">;
    w: z.ZodNumber;
    h: z.ZodNumber;
    unknown: z.ZodEnum<{
        h: "h";
        w: "w";
        area: "area";
    }>;
    unit: z.ZodEnum<{
        m: "m";
        ft: "ft";
    }>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"grid-parts">;
    cols: z.ZodNumber;
    rows: z.ZodNumber;
    parts: z.ZodArray<z.ZodArray<z.ZodNumber>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"groups">;
    groups: z.ZodNumber;
    perGroup: z.ZodNumber;
    sprite: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"array">;
    rows: z.ZodNumber;
    cols: z.ZodNumber;
    sprite: z.ZodOptional<z.ZodString>;
    split: z.ZodOptional<z.ZodObject<{
        atCol: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"fraction">;
    shape: z.ZodEnum<{
        circle: "circle";
        bar: "bar";
        rect: "rect";
        loaf: "loaf";
    }>;
    parts: z.ZodNumber;
    shaded: z.ZodNumber;
    equalParts: z.ZodBoolean;
    below: z.ZodOptional<z.ZodObject<{
        parts: z.ZodNumber;
        shaded: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"gauge">;
    instrument: z.ZodEnum<{
        scale: "scale";
        beaker: "beaker";
        thermometer: "thermometer";
    }>;
    min: z.ZodNumber;
    max: z.ZodNumber;
    ticksEvery: z.ZodNumber;
    labelsEvery: z.ZodNumber;
    value: z.ZodNumber;
    unit: z.ZodEnum<{
        g: "g";
        kg: "kg";
        L: "L";
        degF: "degF";
        degC: "degC";
    }>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"clock">;
    h: z.ZodNumber;
    m: z.ZodNumber;
    numerals: z.ZodBoolean;
    digital: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"coins">;
    coins: z.ZodArray<z.ZodEnum<{
        penny: "penny";
        nickel: "nickel";
        dime: "dime";
        quarter: "quarter";
    }>>;
    bills: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"shape">;
    shapes: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        shape: z.ZodEnum<{
            circle: "circle";
            triangle: "triangle";
            square: "square";
            rectangle: "rectangle";
            rhombus: "rhombus";
            trapezoid: "trapezoid";
            pentagon: "pentagon";
            hexagon: "hexagon";
            octagon: "octagon";
            oval: "oval";
            kite: "kite";
            quadrilateral: "quadrilateral";
            "open-figure": "open-figure";
            cube: "cube";
            cone: "cone";
            cylinder: "cylinder";
            sphere: "sphere";
            "rect-prism": "rect-prism";
            pyramid: "pyramid";
        }>;
        props: z.ZodObject<{
            sides: z.ZodNumber;
            corners: z.ZodNumber;
            rightAngles: z.ZodNumber;
            equalSides: z.ZodBoolean;
            parallelPairs: z.ZodNumber;
            curved: z.ZodBoolean;
            closed: z.ZodBoolean;
            solid: z.ZodBoolean;
            faces: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>;
        rotationDeg: z.ZodNumber;
        scale: z.ZodNumber;
        color: z.ZodString;
        form: z.ZodOptional<z.ZodEnum<{
            square: "square";
            kite: "kite";
            "rect-3-2": "rect-3-2";
            "rhombus-60": "rhombus-60";
            "rhombus-70": "rhombus-70";
            "trapezoid-iso": "trapezoid-iso";
            quad: "quad";
        }>>;
    }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"chart">;
    chart: z.ZodObject<{
        kind: z.ZodEnum<{
            "line-plot": "line-plot";
            tally: "tally";
            table: "table";
            picture: "picture";
            bar: "bar";
        }>;
        orientation: z.ZodEnum<{
            vertical: "vertical";
            horizontal: "horizontal";
        }>;
        categories: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            label: z.ZodString;
            value: z.ZodNumber;
        }, z.core.$strip>>;
        scale: z.ZodLiteral<1 | 2 | 10 | 5>;
        axisMax: z.ZodNumber;
        lineScale: z.ZodOptional<z.ZodObject<{
            min: z.ZodNumber;
            max: z.ZodNumber;
            step: z.ZodNumber;
        }, z.core.$strip>>;
    }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"expression">;
    expr: z.ZodObject<{
        tokens: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
            t: z.ZodLiteral<"num">;
            v: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            t: z.ZodLiteral<"op">;
            v: z.ZodEnum<{
                "+": "+";
                "-": "-";
                "\u00D7": "×";
                "\u00F7": "÷";
            }>;
        }, z.core.$strip>, z.ZodObject<{
            t: z.ZodLiteral<"rel">;
            v: z.ZodEnum<{
                "=": "=";
                "<": "<";
                ">": ">";
                "?": "?";
            }>;
        }, z.core.$strip>, z.ZodObject<{
            t: z.ZodLiteral<"blank">;
            id: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
            t: z.ZodLiteral<"var">;
            name: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
            t: z.ZodLiteral<"frac">;
            a: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>;
            b: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>;
        }, z.core.$strip>, z.ZodObject<{
            t: z.ZodLiteral<"money">;
            cents: z.ZodNumber;
            style: z.ZodEnum<{
                cents: "cents";
                dollars: "dollars";
            }>;
        }, z.core.$strip>, z.ZodObject<{
            t: z.ZodLiteral<"time">;
            h: z.ZodNumber;
            m: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            t: z.ZodLiteral<"paren">;
            v: z.ZodEnum<{
                "(": "(";
                ")": ")";
            }>;
        }, z.core.$strip>, z.ZodObject<{
            t: z.ZodLiteral<"digits">;
            d: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>>;
            id: z.ZodString;
        }, z.core.$strip>], "t">>;
    }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"scene">;
    context: z.ZodString;
    sprites: z.ZodArray<z.ZodObject<{
        sprite: z.ZodString;
        count: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>], "kind">;
/** Manipulative trace (03 §5.1); never part of ResponseValue. */
export interface InteractionEvent {
    t: 'tap' | 'drag' | 'drop' | 'undo' | 'move';
    target: string;
    ms: number;
}
export declare const interactionEventSchema: z.ZodObject<{
    t: z.ZodEnum<{
        tap: "tap";
        drag: "drag";
        drop: "drop";
        undo: "undo";
        move: "move";
    }>;
    target: z.ZodString;
    ms: z.ZodNumber;
}, z.core.$strip>;
/** Lessons, hints and demo mode; `op` is from the format's op list (03 §5.5). */
export interface WidgetAction {
    op: string;
    args?: Record<string, unknown>;
    say?: NarrationKey;
    vars?: Record<string, string | number>;
}
export declare const widgetActionSchema: z.ZodObject<{
    op: z.ZodString;
    args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    say: z.ZodOptional<z.ZodString>;
    vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
}, z.core.$strip>;
/** 03 §5.8 hint ladder level. */
export interface HintStep {
    level: 1 | 2 | 3 | 4 | 5;
    kind: 'replay' | 'nudge' | 'representation' | 'worked-step' | 'show-me';
    say: NarrationKey;
    vars?: Record<string, string | number>;
    actions?: WidgetAction[];
    overlay?: StimulusSpec;
}
export declare const hintStepSchema: z.ZodObject<{
    level: z.ZodLiteral<1 | 2 | 3 | 4 | 5>;
    kind: z.ZodEnum<{
        replay: "replay";
        nudge: "nudge";
        representation: "representation";
        "worked-step": "worked-step";
        "show-me": "show-me";
    }>;
    say: z.ZodString;
    vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
    actions: z.ZodOptional<z.ZodArray<z.ZodObject<{
        op: z.ZodString;
        args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        say: z.ZodOptional<z.ZodString>;
        vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
    }, z.core.$strip>>>;
    overlay: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
        kind: z.ZodLiteral<"none">;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"objects">;
        set: z.ZodObject<{
            count: z.ZodNumber;
            sprite: z.ZodString;
            layout: z.ZodEnum<{
                array: "array";
                "ten-frame": "ten-frame";
                "double-ten-frame": "double-ten-frame";
                groups: "groups";
                line: "line";
                circle: "circle";
                scatter: "scatter";
                dice: "dice";
            }>;
            rows: z.ZodOptional<z.ZodNumber>;
            groups: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
            distractors: z.ZodOptional<z.ZodObject<{
                sprite: z.ZodString;
                count: z.ZodNumber;
            }, z.core.$strip>>;
            sizeVaries: z.ZodOptional<z.ZodBoolean>;
            layoutSeed: z.ZodNumber;
        }, z.core.$strip>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"dots">;
        arrangement: z.ZodEnum<{
            fingers: "fingers";
            "five-frame": "five-frame";
            "ten-frame": "ten-frame";
            "double-ten-frame": "double-ten-frame";
            groups: "groups";
            scatter: "scatter";
            dice: "dice";
        }>;
        groups: z.ZodArray<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"ten-frame">;
        frames: z.ZodLiteral<1 | 2>;
        filled: z.ZodArray<z.ZodNumber>;
        colors: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodEnum<{
            a: "a";
            b: "b";
        }>>>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"rekenrek">;
        rows: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"base-ten">;
        thousands: z.ZodOptional<z.ZodNumber>;
        hundreds: z.ZodNumber;
        tens: z.ZodNumber;
        ones: z.ZodNumber;
        wholeIs: z.ZodOptional<z.ZodEnum<{
            flat: "flat";
            unit: "unit";
        }>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"number-line">;
        min: z.ZodNumber;
        max: z.ZodNumber;
        ticksEvery: z.ZodNullable<z.ZodNumber>;
        labelsEvery: z.ZodNullable<z.ZodNumber>;
        marks: z.ZodOptional<z.ZodArray<z.ZodObject<{
            at: z.ZodNumber;
            label: z.ZodOptional<z.ZodString>;
            arrow: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>>>;
        jumps: z.ZodOptional<z.ZodArray<z.ZodObject<{
            from: z.ZodNumber;
            to: z.ZodNumber;
        }, z.core.$strip>>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"bar-model">;
        parts: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">, z.ZodNull]>>;
        whole: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">, z.ZodNull]>;
        compare: z.ZodOptional<z.ZodObject<{
            bigger: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">]>;
            smaller: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">]>;
        }, z.core.$strip>>;
        lower: z.ZodOptional<z.ZodObject<{
            parts: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">, z.ZodNull]>>;
            whole: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">, z.ZodNull]>;
        }, z.core.$strip>>;
        letter: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"number-bond">;
        whole: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">]>;
        parts: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"?">]>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"area-model">;
        w: z.ZodNumber;
        h: z.ZodNumber;
        unknown: z.ZodEnum<{
            h: "h";
            w: "w";
            area: "area";
        }>;
        unit: z.ZodEnum<{
            m: "m";
            ft: "ft";
        }>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"grid-parts">;
        cols: z.ZodNumber;
        rows: z.ZodNumber;
        parts: z.ZodArray<z.ZodArray<z.ZodNumber>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"groups">;
        groups: z.ZodNumber;
        perGroup: z.ZodNumber;
        sprite: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"array">;
        rows: z.ZodNumber;
        cols: z.ZodNumber;
        sprite: z.ZodOptional<z.ZodString>;
        split: z.ZodOptional<z.ZodObject<{
            atCol: z.ZodNumber;
        }, z.core.$strip>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"fraction">;
        shape: z.ZodEnum<{
            circle: "circle";
            bar: "bar";
            rect: "rect";
            loaf: "loaf";
        }>;
        parts: z.ZodNumber;
        shaded: z.ZodNumber;
        equalParts: z.ZodBoolean;
        below: z.ZodOptional<z.ZodObject<{
            parts: z.ZodNumber;
            shaded: z.ZodNumber;
        }, z.core.$strip>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"gauge">;
        instrument: z.ZodEnum<{
            scale: "scale";
            beaker: "beaker";
            thermometer: "thermometer";
        }>;
        min: z.ZodNumber;
        max: z.ZodNumber;
        ticksEvery: z.ZodNumber;
        labelsEvery: z.ZodNumber;
        value: z.ZodNumber;
        unit: z.ZodEnum<{
            g: "g";
            kg: "kg";
            L: "L";
            degF: "degF";
            degC: "degC";
        }>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"clock">;
        h: z.ZodNumber;
        m: z.ZodNumber;
        numerals: z.ZodBoolean;
        digital: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"coins">;
        coins: z.ZodArray<z.ZodEnum<{
            penny: "penny";
            nickel: "nickel";
            dime: "dime";
            quarter: "quarter";
        }>>;
        bills: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"shape">;
        shapes: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            shape: z.ZodEnum<{
                circle: "circle";
                triangle: "triangle";
                square: "square";
                rectangle: "rectangle";
                rhombus: "rhombus";
                trapezoid: "trapezoid";
                pentagon: "pentagon";
                hexagon: "hexagon";
                octagon: "octagon";
                oval: "oval";
                kite: "kite";
                quadrilateral: "quadrilateral";
                "open-figure": "open-figure";
                cube: "cube";
                cone: "cone";
                cylinder: "cylinder";
                sphere: "sphere";
                "rect-prism": "rect-prism";
                pyramid: "pyramid";
            }>;
            props: z.ZodObject<{
                sides: z.ZodNumber;
                corners: z.ZodNumber;
                rightAngles: z.ZodNumber;
                equalSides: z.ZodBoolean;
                parallelPairs: z.ZodNumber;
                curved: z.ZodBoolean;
                closed: z.ZodBoolean;
                solid: z.ZodBoolean;
                faces: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>;
            rotationDeg: z.ZodNumber;
            scale: z.ZodNumber;
            color: z.ZodString;
            form: z.ZodOptional<z.ZodEnum<{
                square: "square";
                kite: "kite";
                "rect-3-2": "rect-3-2";
                "rhombus-60": "rhombus-60";
                "rhombus-70": "rhombus-70";
                "trapezoid-iso": "trapezoid-iso";
                quad: "quad";
            }>>;
        }, z.core.$strip>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"chart">;
        chart: z.ZodObject<{
            kind: z.ZodEnum<{
                "line-plot": "line-plot";
                tally: "tally";
                table: "table";
                picture: "picture";
                bar: "bar";
            }>;
            orientation: z.ZodEnum<{
                vertical: "vertical";
                horizontal: "horizontal";
            }>;
            categories: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                value: z.ZodNumber;
            }, z.core.$strip>>;
            scale: z.ZodLiteral<1 | 2 | 10 | 5>;
            axisMax: z.ZodNumber;
            lineScale: z.ZodOptional<z.ZodObject<{
                min: z.ZodNumber;
                max: z.ZodNumber;
                step: z.ZodNumber;
            }, z.core.$strip>>;
        }, z.core.$strip>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"expression">;
        expr: z.ZodObject<{
            tokens: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
                t: z.ZodLiteral<"num">;
                v: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                t: z.ZodLiteral<"op">;
                v: z.ZodEnum<{
                    "+": "+";
                    "-": "-";
                    "\u00D7": "×";
                    "\u00F7": "÷";
                }>;
            }, z.core.$strip>, z.ZodObject<{
                t: z.ZodLiteral<"rel">;
                v: z.ZodEnum<{
                    "=": "=";
                    "<": "<";
                    ">": ">";
                    "?": "?";
                }>;
            }, z.core.$strip>, z.ZodObject<{
                t: z.ZodLiteral<"blank">;
                id: z.ZodString;
            }, z.core.$strip>, z.ZodObject<{
                t: z.ZodLiteral<"var">;
                name: z.ZodString;
            }, z.core.$strip>, z.ZodObject<{
                t: z.ZodLiteral<"frac">;
                a: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>;
                b: z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>;
            }, z.core.$strip>, z.ZodObject<{
                t: z.ZodLiteral<"money">;
                cents: z.ZodNumber;
                style: z.ZodEnum<{
                    cents: "cents";
                    dollars: "dollars";
                }>;
            }, z.core.$strip>, z.ZodObject<{
                t: z.ZodLiteral<"time">;
                h: z.ZodNumber;
                m: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                t: z.ZodLiteral<"paren">;
                v: z.ZodEnum<{
                    "(": "(";
                    ")": ")";
                }>;
            }, z.core.$strip>, z.ZodObject<{
                t: z.ZodLiteral<"digits">;
                d: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"blank">]>>;
                id: z.ZodString;
            }, z.core.$strip>], "t">>;
        }, z.core.$strip>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"scene">;
        context: z.ZodString;
        sprites: z.ZodArray<z.ZodObject<{
            sprite: z.ZodString;
            count: z.ZodNumber;
        }, z.core.$strip>>;
    }, z.core.$strip>], "kind">>;
}, z.core.$strip>;
export type StateCheckerId = 'set.count' | 'tenframe.total' | 'tenframe.makeTen' | 'bond.split' | 'bond.newWay' | 'rekenrek.total' | 'jumps.reach' | 'baseten.value' | 'baseten.exact' | 'trade.result' | 'array.dims' | 'array.area' | 'groups.equal' | 'share.fair' | 'fraction.cut' | 'fraction.partition' | 'clock.time' | 'coins.total' | 'coins.fewest' | 'units.iterate' | 'tiles.cover' | 'rect.perimeterArea' | 'compose.fill' | 'compose.relative' | 'grid.polygon' | 'sort.byRule' | 'select.exactSet' | 'pattern.tokens' | 'pattern.isomorphic' | 'balance.equal' | 'chart.values' | 'puzzle.satisfies';
export declare const STATE_CHECKER_IDS: readonly ["set.count", "tenframe.total", "tenframe.makeTen", "bond.split", "bond.newWay", "rekenrek.total", "jumps.reach", "baseten.value", "baseten.exact", "trade.result", "array.dims", "array.area", "groups.equal", "share.fair", "fraction.cut", "fraction.partition", "clock.time", "coins.total", "coins.fewest", "units.iterate", "tiles.cover", "rect.perimeterArea", "compose.fill", "compose.relative", "grid.polygon", "sort.byRule", "select.exactSet", "pattern.tokens", "pattern.isomorphic", "balance.equal", "chart.values", "puzzle.satisfies"];
export declare const stateCheckerIdSchema: z.ZodEnum<{
    "set.count": "set.count";
    "tenframe.total": "tenframe.total";
    "tenframe.makeTen": "tenframe.makeTen";
    "bond.split": "bond.split";
    "bond.newWay": "bond.newWay";
    "rekenrek.total": "rekenrek.total";
    "jumps.reach": "jumps.reach";
    "baseten.value": "baseten.value";
    "baseten.exact": "baseten.exact";
    "trade.result": "trade.result";
    "array.dims": "array.dims";
    "array.area": "array.area";
    "groups.equal": "groups.equal";
    "share.fair": "share.fair";
    "fraction.cut": "fraction.cut";
    "fraction.partition": "fraction.partition";
    "clock.time": "clock.time";
    "coins.total": "coins.total";
    "coins.fewest": "coins.fewest";
    "units.iterate": "units.iterate";
    "tiles.cover": "tiles.cover";
    "rect.perimeterArea": "rect.perimeterArea";
    "compose.fill": "compose.fill";
    "compose.relative": "compose.relative";
    "grid.polygon": "grid.polygon";
    "sort.byRule": "sort.byRule";
    "select.exactSet": "select.exactSet";
    "pattern.tokens": "pattern.tokens";
    "pattern.isomorphic": "pattern.isomorphic";
    "balance.equal": "balance.equal";
    "chart.values": "chart.values";
    "puzzle.satisfies": "puzzle.satisfies";
}>;
export type AnswerSpec = {
    kind: 'number';
    value: number;
    tolerance?: number;
} | {
    kind: 'numbers';
    values: number[];
    ordered: boolean;
    fraction?: {
        equivalentOk: boolean;
    };
} | {
    kind: 'choice';
    id: string;
} | {
    kind: 'placement';
    value: number;
    min: number;
    max: number;
    tolerance: number;
} | {
    kind: 'state';
    checker: StateCheckerId;
    target: Record<string, unknown>;
};
export declare const answerSpecSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    kind: z.ZodLiteral<"number">;
    value: z.ZodNumber;
    tolerance: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"numbers">;
    values: z.ZodArray<z.ZodNumber>;
    ordered: z.ZodBoolean;
    fraction: z.ZodOptional<z.ZodObject<{
        equivalentOk: z.ZodBoolean;
    }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"choice">;
    id: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"placement">;
    value: z.ZodNumber;
    min: z.ZodNumber;
    max: z.ZodNumber;
    tolerance: z.ZodNumber;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"state">;
    checker: z.ZodEnum<{
        "set.count": "set.count";
        "tenframe.total": "tenframe.total";
        "tenframe.makeTen": "tenframe.makeTen";
        "bond.split": "bond.split";
        "bond.newWay": "bond.newWay";
        "rekenrek.total": "rekenrek.total";
        "jumps.reach": "jumps.reach";
        "baseten.value": "baseten.value";
        "baseten.exact": "baseten.exact";
        "trade.result": "trade.result";
        "array.dims": "array.dims";
        "array.area": "array.area";
        "groups.equal": "groups.equal";
        "share.fair": "share.fair";
        "fraction.cut": "fraction.cut";
        "fraction.partition": "fraction.partition";
        "clock.time": "clock.time";
        "coins.total": "coins.total";
        "coins.fewest": "coins.fewest";
        "units.iterate": "units.iterate";
        "tiles.cover": "tiles.cover";
        "rect.perimeterArea": "rect.perimeterArea";
        "compose.fill": "compose.fill";
        "compose.relative": "compose.relative";
        "grid.polygon": "grid.polygon";
        "sort.byRule": "sort.byRule";
        "select.exactSet": "select.exactSet";
        "pattern.tokens": "pattern.tokens";
        "pattern.isomorphic": "pattern.isomorphic";
        "balance.equal": "balance.equal";
        "chart.values": "chart.values";
        "puzzle.satisfies": "puzzle.satisfies";
    }>;
    target: z.ZodRecord<z.ZodString, z.ZodUnknown>;
}, z.core.$strip>], "kind">;
/** 02 §5.2. `skip` is accepted by every item. */
export type ResponseValue = {
    kind: 'number';
    value: number;
} | {
    kind: 'numbers';
    values: number[];
} | {
    kind: 'choice';
    id: string;
} | {
    kind: 'placement';
    value: number;
} | {
    kind: 'state';
    value: Record<string, unknown>;
} | {
    kind: 'skip';
};
export declare const responseValueSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    kind: z.ZodLiteral<"number">;
    value: z.ZodNumber;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"numbers">;
    values: z.ZodArray<z.ZodNumber>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"choice">;
    id: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"placement">;
    value: z.ZodNumber;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"state">;
    value: z.ZodRecord<z.ZodString, z.ZodUnknown>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"skip">;
}, z.core.$strip>], "kind">;
export interface CheckResult {
    correct: boolean;
    partialCredit: number;
    misconceptionIds: MisconceptionId[];
    feedback: FeedbackKey;
    closeness?: number;
}
export declare const checkResultSchema: z.ZodObject<{
    correct: z.ZodBoolean;
    partialCredit: z.ZodNumber;
    misconceptionIds: z.ZodArray<z.ZodString>;
    feedback: z.ZodString;
    closeness: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>;
//# sourceMappingURL=core.d.ts.map