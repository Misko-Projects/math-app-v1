import { z } from 'zod';
import { type Grade } from './basics';
import { type MisconceptionId, type SkillId, type TemplateId } from './ids';
import { type FeedbackKey, type GeneratorId, type InteractionEvent, type ItemFormat, type NarrationKey, type ParamSpec, type ParamValues, type Representation, type ResponseValue, type WidgetAction } from './items';
import { type StrandId } from './strands';
export interface LessonStep {
    actor: 'demo' | 'child';
    say: NarrationKey;
    vars?: Record<string, string | number>;
    action?: WidgetAction;
    expect?: {
        op: string;
        args?: Record<string, unknown>;
    } | {
        answer: true;
    };
}
export declare const lessonStepSchema: z.ZodObject<{
    actor: z.ZodEnum<{
        demo: "demo";
        child: "child";
    }>;
    say: z.ZodString;
    vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
    action: z.ZodOptional<z.ZodObject<{
        op: z.ZodString;
        args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        say: z.ZodOptional<z.ZodString>;
        vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
    }, z.core.$strip>>;
    expect: z.ZodOptional<z.ZodUnion<readonly [z.ZodObject<{
        op: z.ZodString;
        args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
        answer: z.ZodLiteral<true>;
    }, z.core.$strip>]>>;
}, z.core.$strip>;
export interface LessonExample {
    templateId?: TemplateId;
    params?: ParamValues;
    seed?: number;
    target?: 'easy' | 'typical';
    steps?: LessonStep[];
    childSteps?: number;
}
export declare const lessonExampleSchema: z.ZodObject<{
    templateId: z.ZodOptional<z.ZodString>;
    params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>;
    seed: z.ZodOptional<z.ZodNumber>;
    target: z.ZodOptional<z.ZodEnum<{
        easy: "easy";
        typical: "typical";
    }>>;
    steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
        actor: z.ZodEnum<{
            demo: "demo";
            child: "child";
        }>;
        say: z.ZodString;
        vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
        action: z.ZodOptional<z.ZodObject<{
            op: z.ZodString;
            args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
            say: z.ZodOptional<z.ZodString>;
            vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
        }, z.core.$strip>>;
        expect: z.ZodOptional<z.ZodUnion<readonly [z.ZodObject<{
            op: z.ZodString;
            args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        }, z.core.$strip>, z.ZodObject<{
            answer: z.ZodLiteral<true>;
        }, z.core.$strip>]>>;
    }, z.core.$strip>>>;
    childSteps: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>;
export interface LessonSpec {
    mode: 'auto' | 'authored' | 'none';
    templateId: TemplateId;
    intro: NarrationKey;
    worked: LessonExample[];
    faded: LessonExample[];
    scaffolded: {
        count: number;
        hintStart: 1 | 2 | 3;
    };
    testOut: {
        items: number;
        minCorrect: number;
        templateIds?: TemplateId[];
    };
    outro?: NarrationKey;
}
export declare const lessonSpecSchema: z.ZodObject<{
    mode: z.ZodEnum<{
        none: "none";
        auto: "auto";
        authored: "authored";
    }>;
    templateId: z.ZodString;
    intro: z.ZodString;
    worked: z.ZodArray<z.ZodObject<{
        templateId: z.ZodOptional<z.ZodString>;
        params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>;
        seed: z.ZodOptional<z.ZodNumber>;
        target: z.ZodOptional<z.ZodEnum<{
            easy: "easy";
            typical: "typical";
        }>>;
        steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
            actor: z.ZodEnum<{
                demo: "demo";
                child: "child";
            }>;
            say: z.ZodString;
            vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
            action: z.ZodOptional<z.ZodObject<{
                op: z.ZodString;
                args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
                say: z.ZodOptional<z.ZodString>;
                vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
            }, z.core.$strip>>;
            expect: z.ZodOptional<z.ZodUnion<readonly [z.ZodObject<{
                op: z.ZodString;
                args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
            }, z.core.$strip>, z.ZodObject<{
                answer: z.ZodLiteral<true>;
            }, z.core.$strip>]>>;
        }, z.core.$strip>>>;
        childSteps: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    faded: z.ZodArray<z.ZodObject<{
        templateId: z.ZodOptional<z.ZodString>;
        params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>;
        seed: z.ZodOptional<z.ZodNumber>;
        target: z.ZodOptional<z.ZodEnum<{
            easy: "easy";
            typical: "typical";
        }>>;
        steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
            actor: z.ZodEnum<{
                demo: "demo";
                child: "child";
            }>;
            say: z.ZodString;
            vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
            action: z.ZodOptional<z.ZodObject<{
                op: z.ZodString;
                args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
                say: z.ZodOptional<z.ZodString>;
                vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
            }, z.core.$strip>>;
            expect: z.ZodOptional<z.ZodUnion<readonly [z.ZodObject<{
                op: z.ZodString;
                args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
            }, z.core.$strip>, z.ZodObject<{
                answer: z.ZodLiteral<true>;
            }, z.core.$strip>]>>;
        }, z.core.$strip>>>;
        childSteps: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    scaffolded: z.ZodObject<{
        count: z.ZodNumber;
        hintStart: z.ZodLiteral<1 | 2 | 3>;
    }, z.core.$strip>;
    testOut: z.ZodObject<{
        items: z.ZodNumber;
        minCorrect: z.ZodNumber;
        templateIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
    }, z.core.$strip>;
    outro: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export interface Skill {
    id: SkillId;
    name: string;
    strand: StrandId;
    kind: 'concept' | 'procedure' | 'strategy' | 'fact-fluency' | 'problem-solving';
    grade: Grade;
    standards: {
        ccss: string[];
        wi?: string[];
        supports?: string[];
    };
    prerequisites: SkillId[];
    encompasses: Record<SkillId, number>;
    related: SkillId[];
    gateway: boolean;
    representations: Representation[];
    templates: TemplateId[];
    lesson: LessonSpec;
    fluency?: {
        medianLatencyMs: number;
    };
    misconceptions: MisconceptionId[];
    narration: {
        intro: NarrationKey;
    };
}
export type SkillKind = Skill['kind'];
export declare const SKILL_KINDS: readonly ["concept", "procedure", "strategy", "fact-fluency", "problem-solving"];
export declare const skillKindSchema: z.ZodEnum<{
    concept: "concept";
    procedure: "procedure";
    strategy: "strategy";
    "fact-fluency": "fact-fluency";
    "problem-solving": "problem-solving";
}>;
export declare const skillSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    strand: z.ZodEnum<{
        CNT: "CNT";
        SUB: "SUB";
        CMP: "CMP";
        CPS: "CPS";
        ADD: "ADD";
        PV: "PV";
        MDA: "MDA";
        MUL: "MUL";
        FRA: "FRA";
        DEC: "DEC";
        GEO: "GEO";
        MEA: "MEA";
        TIM: "TIM";
        MON: "MON";
        DAT: "DAT";
        ALG: "ALG";
        PUZ: "PUZ";
        DIV: "DIV";
        FAC: "FAC";
        CRD: "CRD";
        NSY: "NSY";
        RAT: "RAT";
        EXP: "EXP";
        FUN: "FUN";
        STA: "STA";
        PRB: "PRB";
        HSN: "HSN";
        HSA: "HSA";
        HSF: "HSF";
        HSG: "HSG";
        HSS: "HSS";
    }>;
    kind: z.ZodEnum<{
        concept: "concept";
        procedure: "procedure";
        strategy: "strategy";
        "fact-fluency": "fact-fluency";
        "problem-solving": "problem-solving";
    }>;
    grade: z.ZodEnum<{
        K: "K";
        1: "1";
        2: "2";
        3: "3";
        4: "4";
        5: "5";
        6: "6";
        7: "7";
        8: "8";
        HS: "HS";
    }>;
    standards: z.ZodObject<{
        ccss: z.ZodArray<z.ZodString>;
        wi: z.ZodOptional<z.ZodArray<z.ZodString>>;
        supports: z.ZodOptional<z.ZodArray<z.ZodString>>;
    }, z.core.$strip>;
    prerequisites: z.ZodArray<z.ZodString>;
    encompasses: z.ZodRecord<z.ZodString, z.ZodNumber>;
    related: z.ZodArray<z.ZodString>;
    gateway: z.ZodBoolean;
    representations: z.ZodArray<z.ZodEnum<{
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
    }>>;
    templates: z.ZodArray<z.ZodString>;
    lesson: z.ZodObject<{
        mode: z.ZodEnum<{
            none: "none";
            auto: "auto";
            authored: "authored";
        }>;
        templateId: z.ZodString;
        intro: z.ZodString;
        worked: z.ZodArray<z.ZodObject<{
            templateId: z.ZodOptional<z.ZodString>;
            params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>;
            seed: z.ZodOptional<z.ZodNumber>;
            target: z.ZodOptional<z.ZodEnum<{
                easy: "easy";
                typical: "typical";
            }>>;
            steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
                actor: z.ZodEnum<{
                    demo: "demo";
                    child: "child";
                }>;
                say: z.ZodString;
                vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
                action: z.ZodOptional<z.ZodObject<{
                    op: z.ZodString;
                    args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
                    say: z.ZodOptional<z.ZodString>;
                    vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
                }, z.core.$strip>>;
                expect: z.ZodOptional<z.ZodUnion<readonly [z.ZodObject<{
                    op: z.ZodString;
                    args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
                }, z.core.$strip>, z.ZodObject<{
                    answer: z.ZodLiteral<true>;
                }, z.core.$strip>]>>;
            }, z.core.$strip>>>;
            childSteps: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        faded: z.ZodArray<z.ZodObject<{
            templateId: z.ZodOptional<z.ZodString>;
            params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>>;
            seed: z.ZodOptional<z.ZodNumber>;
            target: z.ZodOptional<z.ZodEnum<{
                easy: "easy";
                typical: "typical";
            }>>;
            steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
                actor: z.ZodEnum<{
                    demo: "demo";
                    child: "child";
                }>;
                say: z.ZodString;
                vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
                action: z.ZodOptional<z.ZodObject<{
                    op: z.ZodString;
                    args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
                    say: z.ZodOptional<z.ZodString>;
                    vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
                }, z.core.$strip>>;
                expect: z.ZodOptional<z.ZodUnion<readonly [z.ZodObject<{
                    op: z.ZodString;
                    args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
                }, z.core.$strip>, z.ZodObject<{
                    answer: z.ZodLiteral<true>;
                }, z.core.$strip>]>>;
            }, z.core.$strip>>>;
            childSteps: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        scaffolded: z.ZodObject<{
            count: z.ZodNumber;
            hintStart: z.ZodLiteral<1 | 2 | 3>;
        }, z.core.$strip>;
        testOut: z.ZodObject<{
            items: z.ZodNumber;
            minCorrect: z.ZodNumber;
            templateIds: z.ZodOptional<z.ZodArray<z.ZodString>>;
        }, z.core.$strip>;
        outro: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    fluency: z.ZodOptional<z.ZodObject<{
        medianLatencyMs: z.ZodNumber;
    }, z.core.$strip>>;
    misconceptions: z.ZodArray<z.ZodString>;
    narration: z.ZodObject<{
        intro: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strip>;
export interface ItemTemplate {
    id: TemplateId;
    skillId: SkillId;
    format: ItemFormat;
    tier: 'concrete' | 'pictorial' | 'abstract';
    representation?: Representation;
    expectedLatencyMs?: number;
    generator: GeneratorId;
    params: Record<string, ParamSpec>;
    constraints?: string[];
    difficulty: {
        base: number;
        features: Record<string, number>;
    };
    narration: {
        prompt: NarrationKey;
        hints: NarrationKey[];
    };
    distractors?: {
        rule: MisconceptionId;
    }[];
}
export declare const itemTemplateSchema: z.ZodObject<{
    id: z.ZodString;
    skillId: z.ZodString;
    format: z.ZodEnum<{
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
    tier: z.ZodEnum<{
        concrete: "concrete";
        pictorial: "pictorial";
        abstract: "abstract";
    }>;
    representation: z.ZodOptional<z.ZodEnum<{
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
    }>>;
    expectedLatencyMs: z.ZodOptional<z.ZodNumber>;
    generator: z.ZodString;
    params: z.ZodRecord<z.ZodString, z.ZodDiscriminatedUnion<[z.ZodObject<{
        kind: z.ZodLiteral<"int">;
        min: z.ZodNumber;
        max: z.ZodNumber;
        step: z.ZodOptional<z.ZodNumber>;
        exclude: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"choice">;
        values: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>;
        weights: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"bool">;
        p: z.ZodNumber;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"const">;
        value: z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>;
    }, z.core.$strip>], "kind">>;
    constraints: z.ZodOptional<z.ZodArray<z.ZodString>>;
    difficulty: z.ZodObject<{
        base: z.ZodNumber;
        features: z.ZodRecord<z.ZodString, z.ZodNumber>;
    }, z.core.$strip>;
    narration: z.ZodObject<{
        prompt: z.ZodString;
        hints: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    distractors: z.ZodOptional<z.ZodArray<z.ZodObject<{
        rule: z.ZodString;
    }, z.core.$strip>>>;
}, z.core.$strip>;
export interface MisconceptionSpec {
    id: MisconceptionId;
    name: string;
    area: string;
    detect: {
        kind: 'answer' | 'state' | 'process';
        rule: string;
    };
    appliesTo: {
        generators: GeneratorId[];
    };
    skills: SkillId[];
    remediation: SkillId[];
    feedback: FeedbackKey;
    priority: number;
    parentTip: string;
    examples: {
        generator?: GeneratorId;
        params: ParamValues;
        response: ResponseValue;
        meta?: {
            latencyMs: number;
            trace?: InteractionEvent[];
        };
        match: boolean;
    }[];
}
export declare const misconceptionSpecSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    area: z.ZodString;
    detect: z.ZodObject<{
        kind: z.ZodEnum<{
            state: "state";
            answer: "answer";
            process: "process";
        }>;
        rule: z.ZodString;
    }, z.core.$strip>;
    appliesTo: z.ZodObject<{
        generators: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    skills: z.ZodArray<z.ZodString>;
    remediation: z.ZodArray<z.ZodString>;
    feedback: z.ZodString;
    priority: z.ZodNumber;
    parentTip: z.ZodString;
    examples: z.ZodArray<z.ZodObject<{
        generator: z.ZodOptional<z.ZodString>;
        params: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>;
        response: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        meta: z.ZodOptional<z.ZodObject<{
            latencyMs: z.ZodNumber;
            trace: z.ZodOptional<z.ZodArray<z.ZodObject<{
                t: z.ZodEnum<{
                    tap: "tap";
                    drag: "drag";
                    drop: "drop";
                    undo: "undo";
                    move: "move";
                }>;
                target: z.ZodString;
                ms: z.ZodNumber;
            }, z.core.$strip>>>;
        }, z.core.$strip>>;
        match: z.ZodBoolean;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type NarrationVoice = 'narrator' | 'guide' | 'glim';
export type NarrationStyle = 'warm' | 'excited' | 'calm' | 'playful';
export declare const narrationVoiceSchema: z.ZodEnum<{
    guide: "guide";
    narrator: "narrator";
    glim: "glim";
}>;
export declare const narrationStyleSchema: z.ZodEnum<{
    warm: "warm";
    excited: "excited";
    calm: "calm";
    playful: "playful";
}>;
/** One entry of `narration/<file>.yaml` (03 §8.2). */
export interface NarrationEntry {
    text: string;
    say?: string;
    voice?: NarrationVoice;
    style?: NarrationStyle;
    level?: Grade;
}
export declare const narrationEntrySchema: z.ZodObject<{
    text: z.ZodString;
    say: z.ZodOptional<z.ZodString>;
    voice: z.ZodOptional<z.ZodEnum<{
        guide: "guide";
        narrator: "narrator";
        glim: "glim";
    }>>;
    style: z.ZodOptional<z.ZodEnum<{
        warm: "warm";
        excited: "excited";
        calm: "calm";
        playful: "playful";
    }>>;
    level: z.ZodOptional<z.ZodEnum<{
        K: "K";
        1: "1";
        2: "2";
        3: "3";
        4: "4";
        5: "5";
        6: "6";
        7: "7";
        8: "8";
        HS: "HS";
    }>>;
}, z.core.$strip>;
/** One entry of `dist/narration.json` (02 §5.5); clips may contain `$var[|type[:countVar]]` slots. */
export interface CompiledNarrationEntry {
    text: string;
    say?: string;
    voice?: NarrationVoice;
    clips: string[];
}
export declare const compiledNarrationEntrySchema: z.ZodObject<{
    text: z.ZodString;
    say: z.ZodOptional<z.ZodString>;
    voice: z.ZodOptional<z.ZodEnum<{
        guide: "guide";
        narrator: "narrator";
        glim: "glim";
    }>>;
    clips: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type NarrationJson = Record<NarrationKey, CompiledNarrationEntry>;
export declare const narrationJsonSchema: z.ZodRecord<z.ZodString, z.ZodObject<{
    text: z.ZodString;
    say: z.ZodOptional<z.ZodString>;
    voice: z.ZodOptional<z.ZodEnum<{
        guide: "guide";
        narrator: "narrator";
        glim: "glim";
    }>>;
    clips: z.ZodArray<z.ZodString>;
}, z.core.$strip>>;
//# sourceMappingURL=content.d.ts.map