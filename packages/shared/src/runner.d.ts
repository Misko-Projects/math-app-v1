import { z } from 'zod';
import type { LessonPhase } from './basics';
import type { SkillId, TemplateId } from './ids';
import type { CheckResult, GeneratedItem, HintStep, InteractionEvent, NarrationKey, ResponseValue, Tier, WidgetAction, WidgetConfig } from './items';
import type { PlannedTask } from './planner';
/** The UI never sees the answer. */
export type PresentedItem = Omit<GeneratedItem, 'answer'>;
export declare const presentedItemSchema: z.ZodObject<{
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
    params: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>;
    prompt: z.ZodObject<{
        narration: z.ZodString;
        vars: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>;
        text: z.ZodString;
    }, z.core.$strip>;
    templateId: z.ZodString;
    skillId: z.ZodString;
    tier: z.ZodEnum<{
        concrete: "concrete";
        pictorial: "pictorial";
        abstract: "abstract";
    }>;
    widget: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        mode: z.ZodEnum<{
            "how-many": "how-many";
            ordinal: "ordinal";
        }>;
        ordinal: z.ZodOptional<z.ZodObject<{
            k: z.ZodNumber;
            from: z.ZodEnum<{
                left: "left";
                right: "right";
            }>;
        }, z.core.$strip>>;
        input: z.ZodEnum<{
            auto: "auto";
            pad: "pad";
            pick: "pick";
        }>;
        pickOptions: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        marks: z.ZodBoolean;
        countAloud: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"tap-count">;
    }, z.core.$strip>, z.ZodObject<{
        target: z.ZodNumber;
        mode: z.ZodEnum<{
            make: "make";
            "take-away": "take-away";
            "add-more": "add-more";
        }>;
        start: z.ZodOptional<z.ZodNumber>;
        source: z.ZodObject<{
            sprite: z.ZodString;
            supply: z.ZodNumber;
        }, z.core.$strip>;
        container: z.ZodEnum<{
            boat: "boat";
            basket: "basket";
            jar: "jar";
            hands: "hands";
            raft: "raft";
            shell: "shell";
        }>;
        capacity: z.ZodNumber;
        showRunningCount: z.ZodBoolean;
        groupsOf: z.ZodOptional<z.ZodLiteral<10>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"make-set">;
    }, z.core.$strip>, z.ZodObject<{
        stimulus: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        flashMs: z.ZodNumber;
        reflashes: z.ZodNumber;
        input: z.ZodEnum<{
            pad: "pad";
            pick: "pick";
        }>;
        pickOptions: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        estimate: z.ZodOptional<z.ZodObject<{
            tolerancePct: z.ZodNumber;
        }, z.core.$strip>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"dot-flash">;
    }, z.core.$strip>, z.ZodObject<{
        stimulus: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        options: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            label: z.ZodOptional<z.ZodString>;
            stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            speak: z.ZodOptional<z.ZodString>;
            vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
        }, z.core.$strip>>;
        layout: z.ZodEnum<{
            row: "row";
            grid: "grid";
        }>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"numeral-pick">;
    }, z.core.$strip>, z.ZodObject<{
        stimulus: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        expression: z.ZodOptional<z.ZodObject<{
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
        }, z.core.$strip>>;
        blanks: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            maxDigits: z.ZodNumber;
            allowDecimal: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>>;
        unit: z.ZodOptional<z.ZodNullable<z.ZodEnum<{
            cents: "cents";
            dollars: "dollars";
            m: "m";
            min: "min";
            ft: "ft";
            in: "in";
            g: "g";
            kg: "kg";
            L: "L";
            cm: "cm";
            "sq-units": "sq-units";
        }>>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"number-pad">;
    }, z.core.$strip>, z.ZodObject<{
        left: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        right: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        ask: z.ZodEnum<{
            symbol: "symbol";
            more: "more";
            fewer: "fewer";
            "same-or-not": "same-or-not";
            longer: "longer";
            heavier: "heavier";
            "true-false": "true-false";
        }>;
        allowMatchLines: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"compare">;
    }, z.core.$strip>, z.ZodObject<{
        items: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            value: z.ZodNumber;
            stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        direction: z.ZodEnum<{
            asc: "asc";
            desc: "desc";
        }>;
        fixed: z.ZodOptional<z.ZodRecord<z.ZodNumber, z.ZodString>>;
        cue: z.ZodOptional<z.ZodEnum<{
            size: "size";
            places: "places";
        }>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"order">;
    }, z.core.$strip>, z.ZodObject<{
        frames: z.ZodLiteral<1 | 2>;
        size: z.ZodLiteral<10 | 5>;
        prefilled: z.ZodArray<z.ZodObject<{
            frame: z.ZodNumber;
            color: z.ZodEnum<{
                a: "a";
                b: "b";
            }>;
            count: z.ZodNumber;
        }, z.core.$strip>>;
        goal: z.ZodEnum<{
            "show-n": "show-n";
            "make-ten": "make-ten";
            add: "add";
            subtract: "subtract";
            "one-more": "one-more";
            "one-less": "one-less";
        }>;
        n: z.ZodOptional<z.ZodNumber>;
        a: z.ZodOptional<z.ZodNumber>;
        b: z.ZodOptional<z.ZodNumber>;
        requireStandardFill: z.ZodBoolean;
        thenAsk: z.ZodNullable<z.ZodEnum<{
            total: "total";
            missing: "missing";
        }>>;
        skin: z.ZodEnum<{
            shell: "shell";
            frame: "frame";
        }>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"tenframe-fill">;
    }, z.core.$strip>, z.ZodObject<{
        whole: z.ZodNullable<z.ZodNumber>;
        parts: z.ZodArray<z.ZodNullable<z.ZodNumber>>;
        mode: z.ZodEnum<{
            split: "split";
            "missing-part": "missing-part";
            "missing-whole": "missing-whole";
            "new-way": "new-way";
        }>;
        found: z.ZodOptional<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>;
        counters: z.ZodBoolean;
        nonZero: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"number-bond">;
    }, z.core.$strip>, z.ZodObject<{
        rows: z.ZodLiteral<1 | 2>;
        preset: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
        mode: z.ZodEnum<{
            show: "show";
            "make-ten": "make-ten";
            add: "add";
            read: "read";
        }>;
        target: z.ZodOptional<z.ZodNumber>;
        a: z.ZodOptional<z.ZodNumber>;
        b: z.ZodOptional<z.ZodNumber>;
        rowRule: z.ZodEnum<{
            any: "any";
            "fill-top-first": "fill-top-first";
        }>;
        thenAsk: z.ZodNullable<z.ZodLiteral<"total">>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"rekenrek">;
    }, z.core.$strip>, z.ZodObject<{
        min: z.ZodNumber;
        max: z.ZodNumber;
        ticksEvery: z.ZodNullable<z.ZodNumber>;
        labelsEvery: z.ZodNullable<z.ZodNumber>;
        target: z.ZodNumber;
        mode: z.ZodEnum<{
            place: "place";
            read: "read";
            closer: "closer";
        }>;
        snap: z.ZodEnum<{
            none: "none";
            tick: "tick";
        }>;
        benchmarks: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
        vertical: z.ZodBoolean;
        valueScale: z.ZodLiteral<1 | 100>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"number-line-place">;
    }, z.core.$strip>, z.ZodObject<{
        min: z.ZodNumber;
        max: z.ZodNumber;
        ticksEvery: z.ZodNullable<z.ZodNumber>;
        labelsEvery: z.ZodNullable<z.ZodNumber>;
        start: z.ZodNumber;
        goal: z.ZodEnum<{
            add: "add";
            subtract: "subtract";
            next: "next";
            "land-on": "land-on";
            difference: "difference";
        }>;
        target: z.ZodOptional<z.ZodNumber>;
        allowedJumps: z.ZodArray<z.ZodNumber>;
        path: z.ZodEnum<{
            timeline: "timeline";
            line: "line";
            stones: "stones";
            open: "open";
        }>;
        thenAsk: z.ZodNullable<z.ZodEnum<{
            landing: "landing";
            "total-jump": "total-jump";
        }>>;
        unit: z.ZodOptional<z.ZodLiteral<"min">>;
        clockHour: z.ZodOptional<z.ZodNumber>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"number-line-jump">;
    }, z.core.$strip>, z.ZodObject<{
        first: z.ZodNumber;
        rows: z.ZodNumber;
        hidden: z.ZodArray<z.ZodNumber>;
        mode: z.ZodEnum<{
            pattern: "pattern";
            find: "find";
            fill: "fill";
            move: "move";
            next: "next";
        }>;
        from: z.ZodOptional<z.ZodNumber>;
        moves: z.ZodOptional<z.ZodArray<z.ZodEnum<{
            left: "left";
            right: "right";
            up: "up";
            down: "down";
        }>>>;
        patternStep: z.ZodOptional<z.ZodNumber>;
        patternStart: z.ZodOptional<z.ZodNumber>;
        patternShown: z.ZodOptional<z.ZodNumber>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"hundred-chart">;
    }, z.core.$strip>, z.ZodObject<{
        target: z.ZodNumber;
        mode: z.ZodEnum<{
            read: "read";
            build: "build";
            "build-exact": "build-exact";
        }>;
        pieces: z.ZodObject<{
            thousands: z.ZodBoolean;
            hundreds: z.ZodBoolean;
            tens: z.ZodBoolean;
            ones: z.ZodBoolean;
        }, z.core.$strip>;
        limits: z.ZodOptional<z.ZodObject<{
            hundreds: z.ZodOptional<z.ZodNumber>;
            tens: z.ZodOptional<z.ZodNumber>;
            ones: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        exact: z.ZodOptional<z.ZodObject<{
            hundreds: z.ZodOptional<z.ZodNumber>;
            tens: z.ZodOptional<z.ZodNumber>;
            ones: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        wholeIs: z.ZodEnum<{
            flat: "flat";
            unit: "unit";
        }>;
        prebuilt: z.ZodOptional<z.ZodObject<{
            thousands: z.ZodOptional<z.ZodNumber>;
            hundreds: z.ZodNumber;
            tens: z.ZodNumber;
            ones: z.ZodNumber;
        }, z.core.$strip>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"base-ten-build">;
    }, z.core.$strip>, z.ZodObject<{
        start: z.ZodObject<{
            hundreds: z.ZodNumber;
            tens: z.ZodNumber;
            ones: z.ZodNumber;
        }, z.core.$strip>;
        operation: z.ZodOptional<z.ZodObject<{
            op: z.ZodEnum<{
                "+": "+";
                "-": "-";
            }>;
            operand: z.ZodObject<{
                hundreds: z.ZodNumber;
                tens: z.ZodNumber;
                ones: z.ZodNumber;
            }, z.core.$strip>;
        }, z.core.$strip>>;
        goal: z.ZodEnum<{
            "regroup-to": "regroup-to";
            compute: "compute";
        }>;
        regroupTarget: z.ZodOptional<z.ZodObject<{
            hundreds: z.ZodNumber;
            tens: z.ZodNumber;
            ones: z.ZodNumber;
        }, z.core.$strip>>;
        showAlgorithm: z.ZodBoolean;
        thenAsk: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"base-ten-trade">;
    }, z.core.$strip>, z.ZodObject<{
        target: z.ZodNumber;
        mode: z.ZodEnum<{
            fill: "fill";
            words: "words";
            build: "build";
            "to-standard": "to-standard";
            "digit-value": "digit-value";
        }>;
        cards: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        expression: z.ZodOptional<z.ZodObject<{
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
        }, z.core.$strip>>;
        unusualOrder: z.ZodBoolean;
        digitIndex: z.ZodOptional<z.ZodNumber>;
        wordOptions: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            words: z.ZodString;
        }, z.core.$strip>>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"expanded-form">;
    }, z.core.$strip>, z.ZodObject<{
        maxRows: z.ZodNumber;
        maxCols: z.ZodNumber;
        mode: z.ZodEnum<{
            split: "split";
            "new-way": "new-way";
            read: "read";
            "build-dims": "build-dims";
            "build-total": "build-total";
        }>;
        rows: z.ZodOptional<z.ZodNumber>;
        cols: z.ZodOptional<z.ZodNumber>;
        total: z.ZodOptional<z.ZodNumber>;
        orientationMatters: z.ZodBoolean;
        found: z.ZodOptional<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>;
        sprite: z.ZodString;
        gridShown: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"array-build">;
    }, z.core.$strip>, z.ZodObject<{
        groups: z.ZodNumber;
        perGroup: z.ZodNumber;
        unknown: z.ZodEnum<{
            groups: "groups";
            size: "size";
            total: "total";
        }>;
        mode: z.ZodEnum<{
            read: "read";
            build: "build";
        }>;
        container: z.ZodEnum<{
            basket: "basket";
            raft: "raft";
            plate: "plate";
            nest: "nest";
        }>;
        sprite: z.ZodString;
        maxGroups: z.ZodNumber;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"equal-groups">;
    }, z.core.$strip>, z.ZodObject<{
        items: z.ZodNumber;
        recipients: z.ZodNumber;
        sprite: z.ZodString;
        recipientsKind: z.ZodEnum<{
            plate: "plate";
            pebbling: "pebbling";
        }>;
        allowLeftover: z.ZodBoolean;
        ask: z.ZodEnum<{
            each: "each";
            leftover: "leftover";
            "fair-or-not": "fair-or-not";
            "even-odd": "even-odd";
        }>;
        predealt: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"equal-share">;
    }, z.core.$strip>, z.ZodObject<{
        shape: z.ZodEnum<{
            circle: "circle";
            square: "square";
            bar: "bar";
            rect: "rect";
            loaf: "loaf";
            grid: "grid";
        }>;
        parts: z.ZodNumber;
        shade: z.ZodOptional<z.ZodNumber>;
        cutMode: z.ZodEnum<{
            guided: "guided";
            free: "free";
        }>;
        acceptNonCongruent: z.ZodBoolean;
        gridSize: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
        thenName: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"fraction-cut">;
    }, z.core.$strip>, z.ZodObject<{
        mode: z.ZodEnum<{
            name: "name";
            compare: "compare";
            "fair-or-not": "fair-or-not";
            "pick-picture": "pick-picture";
            equivalent: "equivalent";
        }>;
        stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        options: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            label: z.ZodOptional<z.ZodString>;
            speak: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
        nameInput: z.ZodOptional<z.ZodEnum<{
            words: "words";
            pads: "pads";
        }>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"fraction-pick">;
    }, z.core.$strip>, z.ZodObject<{
        max: z.ZodLiteral<1 | 2 | 3>;
        denominator: z.ZodNumber;
        ticksShown: z.ZodBoolean;
        labels: z.ZodEnum<{
            none: "none";
            ends: "ends";
            wholes: "wholes";
            all: "all";
        }>;
        mode: z.ZodEnum<{
            place: "place";
            partition: "partition";
            read: "read";
            equivalent: "equivalent";
        }>;
        target: z.ZodOptional<z.ZodObject<{
            a: z.ZodNumber;
            b: z.ZodNumber;
        }, z.core.$strip>>;
        skin: z.ZodEnum<{
            ruler: "ruler";
            line: "line";
            strip: "strip";
        }>;
        decimalLabels: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"fraction-line">;
    }, z.core.$strip>, z.ZodObject<{
        target: z.ZodObject<{
            h: z.ZodNumber;
            m: z.ZodNumber;
        }, z.core.$strip>;
        start: z.ZodObject<{
            h: z.ZodNumber;
            m: z.ZodNumber;
        }, z.core.$strip>;
        precision: z.ZodLiteral<1 | 5 | 15 | 60 | 30>;
        showDigital: z.ZodBoolean;
        prompt: z.ZodEnum<{
            digital: "digital";
            spoken: "spoken";
            elapsed: "elapsed";
        }>;
        elapsed: z.ZodOptional<z.ZodObject<{
            from: z.ZodObject<{
                h: z.ZodNumber;
                m: z.ZodNumber;
            }, z.core.$strip>;
            minutes: z.ZodNumber;
            before: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"clock-set">;
    }, z.core.$strip>, z.ZodObject<{
        time: z.ZodObject<{
            h: z.ZodNumber;
            m: z.ZodNumber;
        }, z.core.$strip>;
        numerals: z.ZodBoolean;
        input: z.ZodEnum<{
            pick: "pick";
            "digital-pad": "digital-pad";
        }>;
        options: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            label: z.ZodString;
            speak: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
        ampm: z.ZodOptional<z.ZodObject<{
            scene: z.ZodString;
            isPm: z.ZodBoolean;
        }, z.core.$strip>>;
        lens: z.ZodOptional<z.ZodBoolean>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"clock-read">;
    }, z.core.$strip>, z.ZodObject<{
        target: z.ZodNumber;
        purse: z.ZodRecord<z.ZodEnum<{
            penny: "penny";
            nickel: "nickel";
            dime: "dime";
            quarter: "quarter";
            dollar: "dollar";
        }> & z.core.$partial, z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"unlimited">]>>;
        requireFewest: z.ZodBoolean;
        mode: z.ZodEnum<{
            "new-way": "new-way";
            pay: "pay";
        }>;
        found: z.ZodOptional<z.ZodArray<z.ZodString>>;
        showRunningTotal: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"coin-pay">;
    }, z.core.$strip>, z.ZodObject<{
        coins: z.ZodArray<z.ZodEnum<{
            penny: "penny";
            nickel: "nickel";
            dime: "dime";
            quarter: "quarter";
        }>>;
        bills: z.ZodArray<z.ZodNumber>;
        arrangement: z.ZodEnum<{
            sorted: "sorted";
            mixed: "mixed";
        }>;
        answerUnit: z.ZodEnum<{
            cents: "cents";
            "dollars-cents": "dollars-cents";
        }>;
        compareWith: z.ZodOptional<z.ZodObject<{
            coins: z.ZodArray<z.ZodEnum<{
                penny: "penny";
                nickel: "nickel";
                dime: "dime";
                quarter: "quarter";
            }>>;
            bills: z.ZodArray<z.ZodNumber>;
        }, z.core.$strip>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"coin-count">;
    }, z.core.$strip>, z.ZodObject<{
        price: z.ZodNumber;
        paid: z.ZodNumber;
        purse: z.ZodRecord<z.ZodEnum<{
            penny: "penny";
            nickel: "nickel";
            dime: "dime";
            quarter: "quarter";
            dollar: "dollar";
        }> & z.core.$partial, z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"unlimited">]>>;
        countUpLine: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"make-change">;
    }, z.core.$strip>, z.ZodObject<{
        object: z.ZodObject<{
            sprite: z.ZodString;
            length: z.ZodNumber;
        }, z.core.$strip>;
        tool: z.ZodEnum<{
            units: "units";
            ruler: "ruler";
        }>;
        unit: z.ZodEnum<{
            m: "m";
            cube: "cube";
            ft: "ft";
            in: "in";
            shell: "shell";
            cm: "cm";
            stick: "stick";
        }>;
        altUnit: z.ZodOptional<z.ZodEnum<{
            m: "m";
            cube: "cube";
            ft: "ft";
            in: "in";
            shell: "shell";
            cm: "cm";
            stick: "stick";
        }>>;
        startOffset: z.ZodNumber;
        precision: z.ZodLiteral<1 | 0.5 | 0.25>;
        mode: z.ZodEnum<{
            estimate: "estimate";
            read: "read";
            iterate: "iterate";
            "two-units": "two-units";
        }>;
        input: z.ZodEnum<{
            pad: "pad";
            pick: "pick";
            "tap-tick": "tap-tick";
        }>;
        options: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        objectHidden: z.ZodOptional<z.ZodBoolean>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"measure-length">;
    }, z.core.$strip>, z.ZodObject<{
        objects: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            sprite: z.ZodString;
            length: z.ZodNumber;
            offset: z.ZodNumber;
        }, z.core.$strip>>;
        ask: z.ZodEnum<{
            order: "order";
            longer: "longer";
            shorter: "shorter";
            "how-much-longer": "how-much-longer";
            indirect: "indirect";
        }>;
        aligned: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"compare-length">;
    }, z.core.$strip>, z.ZodObject<{
        region: z.ZodObject<{
            w: z.ZodNumber;
            h: z.ZodNumber;
            mask: z.ZodString;
        }, z.core.$strip>;
        mode: z.ZodEnum<{
            count: "count";
            partition: "partition";
            tile: "tile";
            multiply: "multiply";
            decompose: "decompose";
        }>;
        gridShown: z.ZodBoolean;
        sideLabels: z.ZodBoolean;
        unit: z.ZodEnum<{
            "sq-units": "sq-units";
            "sq-cm": "sq-cm";
            "sq-m": "sq-m";
            "sq-in": "sq-in";
            "sq-ft": "sq-ft";
        }>;
        decimalGrid: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"area-tiles">;
    }, z.core.$strip>, z.ZodObject<{
        polygon: z.ZodObject<{
            sides: z.ZodArray<z.ZodNullable<z.ZodNumber>>;
            grid: z.ZodBoolean;
            shape: z.ZodEnum<{
                rect: "rect";
                L: "L";
                poly: "poly";
            }>;
        }, z.core.$strip>;
        mode: z.ZodEnum<{
            total: "total";
            "missing-side": "missing-side";
            design: "design";
        }>;
        perimeter: z.ZodOptional<z.ZodNumber>;
        area: z.ZodOptional<z.ZodNumber>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"perimeter-walk">;
    }, z.core.$strip>, z.ZodObject<{
        mode: z.ZodEnum<{
            "fill-outline": "fill-outline";
            "place-relative": "place-relative";
            "draw-on-grid": "draw-on-grid";
            "build-sticks": "build-sticks";
        }>;
        pieces: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            kind: z.ZodUnion<readonly [z.ZodEnum<{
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
            }>, z.ZodLiteral<"stick">, z.ZodLiteral<"corner">]>;
            count: z.ZodNumber;
        }, z.core.$strip>>>;
        outline: z.ZodOptional<z.ZodObject<{
            points: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
        }, z.core.$strip>>;
        showOutlineLines: z.ZodBoolean;
        scene: z.ZodOptional<z.ZodObject<{
            anchors: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                sprite: z.ZodString;
                at: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
        relation: z.ZodOptional<z.ZodObject<{
            word: z.ZodEnum<{
                below: "below";
                above: "above";
                beside: "beside";
                "next-to": "next-to";
                "in-front-of": "in-front-of";
                behind: "behind";
                "left-of": "left-of";
                "right-of": "right-of";
            }>;
            anchor: z.ZodString;
            item: z.ZodString;
        }, z.core.$strip>>;
        grid: z.ZodOptional<z.ZodObject<{
            cols: z.ZodNumber;
            rows: z.ZodNumber;
        }, z.core.$strip>>;
        require: z.ZodOptional<z.ZodObject<{
            sides: z.ZodOptional<z.ZodNumber>;
            rightAngles: z.ZodOptional<z.ZodNumber>;
            equalSides: z.ZodOptional<z.ZodBoolean>;
            kind: z.ZodOptional<z.ZodEnum<{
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
            }>>;
        }, z.core.$strip>>;
        rotationStep: z.ZodLiteral<60 | 30 | 45 | 90>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"shape-compose">;
    }, z.core.$strip>, z.ZodObject<{
        cards: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            card: z.ZodUnion<readonly [z.ZodObject<{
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
            }, z.core.$strip>, z.ZodDiscriminatedUnion<[z.ZodObject<{
                kind: z.ZodLiteral<"number">;
                value: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"object">;
                sprite: z.ZodString;
                props: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"coin">;
                coin: z.ZodEnum<{
                    penny: "penny";
                    nickel: "nickel";
                    dime: "dime";
                    quarter: "quarter";
                }>;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"event">;
                event: z.ZodString;
                isPm: z.ZodOptional<z.ZodBoolean>;
            }, z.core.$strip>], "kind">]>;
        }, z.core.$strip>>;
        bins: z.ZodNullable<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            label: z.ZodString;
            rule: z.ZodType<import("./items").SortRule, unknown, z.core.$ZodTypeInternals<import("./items").SortRule, unknown>>;
        }, z.core.$strip>>>;
        mode: z.ZodEnum<{
            sort: "sort";
            "find-all": "find-all";
            "odd-one-out": "odd-one-out";
        }>;
        namesGiven: z.ZodOptional<z.ZodBoolean>;
        binPicturesGiven: z.ZodOptional<z.ZodBoolean>;
        bigCards: z.ZodOptional<z.ZodBoolean>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"shape-sort">;
    }, z.core.$strip>, z.ZodObject<{
        sequence: z.ZodArray<z.ZodNullable<z.ZodUnion<readonly [z.ZodObject<{
            sprite: z.ZodString;
            color: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>, z.ZodObject<{
            n: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            tiles: z.ZodNumber;
        }, z.core.$strip>]>>>;
        palette: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
            sprite: z.ZodString;
            color: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>, z.ZodObject<{
            n: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            tiles: z.ZodNumber;
        }, z.core.$strip>]>>;
        mode: z.ZodEnum<{
            fill: "fill";
            table: "table";
            rule: "rule";
            extend: "extend";
            core: "core";
            translate: "translate";
        }>;
        kind: z.ZodEnum<{
            number: "number";
            function: "function";
            repeat: "repeat";
            grow: "grow";
        }>;
        table: z.ZodOptional<z.ZodObject<{
            inputs: z.ZodArray<z.ZodNumber>;
            outputs: z.ZodArray<z.ZodNullable<z.ZodNumber>>;
        }, z.core.$strip>>;
        translateTo: z.ZodOptional<z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
            sprite: z.ZodString;
            color: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>, z.ZodObject<{
            n: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            tiles: z.ZodNumber;
        }, z.core.$strip>]>>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"pattern-extend">;
    }, z.core.$strip>, z.ZodObject<{
        left: z.ZodObject<{
            terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                n: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                blank: z.ZodString;
                of: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>, z.ZodObject<{
                letter: z.ZodString;
            }, z.core.$strip>, z.ZodObject<{
                object: z.ZodString;
                count: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                op: z.ZodEnum<{
                    "+": "+";
                    "-": "-";
                    "\u00D7": "×";
                }>;
            }, z.core.$strip>]>>;
        }, z.core.$strip>;
        right: z.ZodObject<{
            terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                n: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                blank: z.ZodString;
                of: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>, z.ZodObject<{
                letter: z.ZodString;
            }, z.core.$strip>, z.ZodObject<{
                object: z.ZodString;
                count: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                op: z.ZodEnum<{
                    "+": "+";
                    "-": "-";
                    "\u00D7": "×";
                }>;
            }, z.core.$strip>]>>;
        }, z.core.$strip>;
        mode: z.ZodEnum<{
            judge: "judge";
            "fill-blank": "fill-blank";
            "make-equal": "make-equal";
            "which-heavier": "which-heavier";
        }>;
        objectWeights: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
        showTilt: z.ZodBoolean;
        clue: z.ZodOptional<z.ZodObject<{
            left: z.ZodObject<{
                terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                    n: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    blank: z.ZodString;
                    of: z.ZodOptional<z.ZodString>;
                }, z.core.$strip>, z.ZodObject<{
                    letter: z.ZodString;
                }, z.core.$strip>, z.ZodObject<{
                    object: z.ZodString;
                    count: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    op: z.ZodEnum<{
                        "+": "+";
                        "-": "-";
                        "\u00D7": "×";
                    }>;
                }, z.core.$strip>]>>;
            }, z.core.$strip>;
            right: z.ZodObject<{
                terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                    n: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    blank: z.ZodString;
                    of: z.ZodOptional<z.ZodString>;
                }, z.core.$strip>, z.ZodObject<{
                    letter: z.ZodString;
                }, z.core.$strip>, z.ZodObject<{
                    object: z.ZodString;
                    count: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    op: z.ZodEnum<{
                        "+": "+";
                        "-": "-";
                        "\u00D7": "×";
                    }>;
                }, z.core.$strip>]>>;
            }, z.core.$strip>;
        }, z.core.$strip>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"balance">;
    }, z.core.$strip>, z.ZodObject<{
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
        question: z.ZodObject<{
            type: z.ZodEnum<{
                "how-many": "how-many";
                total: "total";
                difference: "difference";
                most: "most";
                least: "least";
                "how-many-more-to": "how-many-more-to";
                "two-step": "two-step";
            }>;
            categories: z.ZodArray<z.ZodString>;
            extra: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"bar-graph-read">;
    }, z.core.$strip>, z.ZodObject<{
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
        data: z.ZodObject<{
            kind: z.ZodEnum<{
                objects: "objects";
                tally: "tally";
                table: "table";
                measurements: "measurements";
            }>;
            values: z.ZodArray<z.ZodNumber>;
        }, z.core.$strip>;
        mode: z.ZodEnum<{
            tally: "tally";
            bars: "bars";
            pictures: "pictures";
            xs: "xs";
        }>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"bar-graph-build">;
    }, z.core.$strip>, z.ZodObject<{
        context: z.ZodString;
        scene: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        lines: z.ZodArray<z.ZodObject<{
            key: z.ZodString;
            vars: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>;
        }, z.core.$strip>>;
        situation: z.ZodEnum<{
            money: "money";
            "two-step": "two-step";
            "add-to/result": "add-to/result";
            "add-to/change": "add-to/change";
            "add-to/start": "add-to/start";
            "take-from/result": "take-from/result";
            "take-from/change": "take-from/change";
            "take-from/start": "take-from/start";
            "put-together/total": "put-together/total";
            "put-together/addend": "put-together/addend";
            "put-together/both": "put-together/both";
            "compare/difference-more": "compare/difference-more";
            "compare/difference-fewer": "compare/difference-fewer";
            "compare/bigger-more": "compare/bigger-more";
            "compare/bigger-fewer": "compare/bigger-fewer";
            "compare/smaller-fewer": "compare/smaller-fewer";
            "compare/smaller-more": "compare/smaller-more";
            "equal-groups/product": "equal-groups/product";
            "equal-groups/size": "equal-groups/size";
            "equal-groups/groups": "equal-groups/groups";
            "array/product": "array/product";
            "array/side": "array/side";
            "measure/product": "measure/product";
            "measure/size": "measure/size";
            "area/product": "area/product";
            "area/side": "area/side";
            "time/elapsed": "time/elapsed";
        }>;
        steps: z.ZodLiteral<1 | 2>;
        workspace: z.ZodEnum<{
            "ten-frame": "ten-frame";
            "number-line": "number-line";
            "base-ten": "base-ten";
            "bar-model": "bar-model";
            none: "none";
            counters: "counters";
        }>;
        blanks: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            maxDigits: z.ZodNumber;
        }, z.core.$strip>>;
        unit: z.ZodOptional<z.ZodNullable<z.ZodEnum<{
            cents: "cents";
            dollars: "dollars";
            m: "m";
            min: "min";
            ft: "ft";
            in: "in";
            g: "g";
            kg: "kg";
            L: "L";
            cm: "cm";
            "sq-units": "sq-units";
        }>>>;
        showText: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"story-problem">;
    }, z.core.$strip>, z.ZodObject<{
        variant: z.ZodEnum<{
            "number-path": "number-path";
            "cage-sum": "cage-sum";
            "sum-triangle": "sum-triangle";
            "magic-square": "magic-square";
            "digit-cards": "digit-cards";
            clues: "clues";
            "missing-digit": "missing-digit";
            "coin-ways": "coin-ways";
            "shape-fill": "shape-fill";
            "rect-ways": "rect-ways";
            "all-ways": "all-ways";
        }>;
        rows: z.ZodNumber;
        cols: z.ZodNumber;
        cells: z.ZodArray<z.ZodObject<{
            r: z.ZodNumber;
            c: z.ZodNumber;
            given: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
            blank: z.ZodOptional<z.ZodBoolean>;
            cage: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        constraints: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
            kind: z.ZodLiteral<"cage-sum">;
            cage: z.ZodString;
            sum: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"row-unique">;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"col-unique">;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"line-sum">;
            cells: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            sum: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"line-product">;
            cells: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            product: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"column-arith">;
            op: z.ZodEnum<{
                "+": "+";
                "-": "-";
            }>;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"adjacent-step">;
            step: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"equation">;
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
            kind: z.ZodLiteral<"clue">;
            say: z.ZodString;
            test: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"use-each">;
            values: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        }, z.core.$strip>], "kind">>;
        palette: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        uniqueSolution: z.ZodBoolean;
        places: z.ZodOptional<z.ZodBoolean>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"puzzle-grid">;
    }, z.core.$strip>], "format">;
    seed: z.ZodNumber;
    hints: z.ZodArray<z.ZodObject<{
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
    }, z.core.$strip>>;
    difficulty: z.ZodNumber;
}, z.core.$strip>;
export type RunnerTask = {
    kind: 'lesson-step';
    skillId: SkillId;
    templateId: TemplateId;
    phase: LessonPhase;
    example: number;
    step: number;
    narration: NarrationKey;
    vars: Record<string, string | number>;
    widget: WidgetConfig;
    demo: WidgetAction | null;
    childStep: boolean;
} | {
    kind: 'item';
    task: PlannedTask;
    item: PresentedItem;
    attemptNo: number;
    hintLevel: number;
    tier: Tier;
};
export declare const runnerTaskSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    kind: z.ZodLiteral<"lesson-step">;
    skillId: z.ZodString;
    templateId: z.ZodString;
    phase: z.ZodEnum<{
        intro: "intro";
        worked: "worked";
        faded: "faded";
        scaffolded: "scaffolded";
        outro: "outro";
    }>;
    example: z.ZodNumber;
    step: z.ZodNumber;
    narration: z.ZodString;
    vars: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>;
    widget: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        mode: z.ZodEnum<{
            "how-many": "how-many";
            ordinal: "ordinal";
        }>;
        ordinal: z.ZodOptional<z.ZodObject<{
            k: z.ZodNumber;
            from: z.ZodEnum<{
                left: "left";
                right: "right";
            }>;
        }, z.core.$strip>>;
        input: z.ZodEnum<{
            auto: "auto";
            pad: "pad";
            pick: "pick";
        }>;
        pickOptions: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        marks: z.ZodBoolean;
        countAloud: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"tap-count">;
    }, z.core.$strip>, z.ZodObject<{
        target: z.ZodNumber;
        mode: z.ZodEnum<{
            make: "make";
            "take-away": "take-away";
            "add-more": "add-more";
        }>;
        start: z.ZodOptional<z.ZodNumber>;
        source: z.ZodObject<{
            sprite: z.ZodString;
            supply: z.ZodNumber;
        }, z.core.$strip>;
        container: z.ZodEnum<{
            boat: "boat";
            basket: "basket";
            jar: "jar";
            hands: "hands";
            raft: "raft";
            shell: "shell";
        }>;
        capacity: z.ZodNumber;
        showRunningCount: z.ZodBoolean;
        groupsOf: z.ZodOptional<z.ZodLiteral<10>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"make-set">;
    }, z.core.$strip>, z.ZodObject<{
        stimulus: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        flashMs: z.ZodNumber;
        reflashes: z.ZodNumber;
        input: z.ZodEnum<{
            pad: "pad";
            pick: "pick";
        }>;
        pickOptions: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        estimate: z.ZodOptional<z.ZodObject<{
            tolerancePct: z.ZodNumber;
        }, z.core.$strip>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"dot-flash">;
    }, z.core.$strip>, z.ZodObject<{
        stimulus: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        options: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            label: z.ZodOptional<z.ZodString>;
            stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            speak: z.ZodOptional<z.ZodString>;
            vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
        }, z.core.$strip>>;
        layout: z.ZodEnum<{
            row: "row";
            grid: "grid";
        }>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"numeral-pick">;
    }, z.core.$strip>, z.ZodObject<{
        stimulus: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        expression: z.ZodOptional<z.ZodObject<{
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
        }, z.core.$strip>>;
        blanks: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            maxDigits: z.ZodNumber;
            allowDecimal: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>>;
        unit: z.ZodOptional<z.ZodNullable<z.ZodEnum<{
            cents: "cents";
            dollars: "dollars";
            m: "m";
            min: "min";
            ft: "ft";
            in: "in";
            g: "g";
            kg: "kg";
            L: "L";
            cm: "cm";
            "sq-units": "sq-units";
        }>>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"number-pad">;
    }, z.core.$strip>, z.ZodObject<{
        left: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        right: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        ask: z.ZodEnum<{
            symbol: "symbol";
            more: "more";
            fewer: "fewer";
            "same-or-not": "same-or-not";
            longer: "longer";
            heavier: "heavier";
            "true-false": "true-false";
        }>;
        allowMatchLines: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"compare">;
    }, z.core.$strip>, z.ZodObject<{
        items: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            value: z.ZodNumber;
            stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        direction: z.ZodEnum<{
            asc: "asc";
            desc: "desc";
        }>;
        fixed: z.ZodOptional<z.ZodRecord<z.ZodNumber, z.ZodString>>;
        cue: z.ZodOptional<z.ZodEnum<{
            size: "size";
            places: "places";
        }>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"order">;
    }, z.core.$strip>, z.ZodObject<{
        frames: z.ZodLiteral<1 | 2>;
        size: z.ZodLiteral<10 | 5>;
        prefilled: z.ZodArray<z.ZodObject<{
            frame: z.ZodNumber;
            color: z.ZodEnum<{
                a: "a";
                b: "b";
            }>;
            count: z.ZodNumber;
        }, z.core.$strip>>;
        goal: z.ZodEnum<{
            "show-n": "show-n";
            "make-ten": "make-ten";
            add: "add";
            subtract: "subtract";
            "one-more": "one-more";
            "one-less": "one-less";
        }>;
        n: z.ZodOptional<z.ZodNumber>;
        a: z.ZodOptional<z.ZodNumber>;
        b: z.ZodOptional<z.ZodNumber>;
        requireStandardFill: z.ZodBoolean;
        thenAsk: z.ZodNullable<z.ZodEnum<{
            total: "total";
            missing: "missing";
        }>>;
        skin: z.ZodEnum<{
            shell: "shell";
            frame: "frame";
        }>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"tenframe-fill">;
    }, z.core.$strip>, z.ZodObject<{
        whole: z.ZodNullable<z.ZodNumber>;
        parts: z.ZodArray<z.ZodNullable<z.ZodNumber>>;
        mode: z.ZodEnum<{
            split: "split";
            "missing-part": "missing-part";
            "missing-whole": "missing-whole";
            "new-way": "new-way";
        }>;
        found: z.ZodOptional<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>;
        counters: z.ZodBoolean;
        nonZero: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"number-bond">;
    }, z.core.$strip>, z.ZodObject<{
        rows: z.ZodLiteral<1 | 2>;
        preset: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
        mode: z.ZodEnum<{
            show: "show";
            "make-ten": "make-ten";
            add: "add";
            read: "read";
        }>;
        target: z.ZodOptional<z.ZodNumber>;
        a: z.ZodOptional<z.ZodNumber>;
        b: z.ZodOptional<z.ZodNumber>;
        rowRule: z.ZodEnum<{
            any: "any";
            "fill-top-first": "fill-top-first";
        }>;
        thenAsk: z.ZodNullable<z.ZodLiteral<"total">>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"rekenrek">;
    }, z.core.$strip>, z.ZodObject<{
        min: z.ZodNumber;
        max: z.ZodNumber;
        ticksEvery: z.ZodNullable<z.ZodNumber>;
        labelsEvery: z.ZodNullable<z.ZodNumber>;
        target: z.ZodNumber;
        mode: z.ZodEnum<{
            place: "place";
            read: "read";
            closer: "closer";
        }>;
        snap: z.ZodEnum<{
            none: "none";
            tick: "tick";
        }>;
        benchmarks: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
        vertical: z.ZodBoolean;
        valueScale: z.ZodLiteral<1 | 100>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"number-line-place">;
    }, z.core.$strip>, z.ZodObject<{
        min: z.ZodNumber;
        max: z.ZodNumber;
        ticksEvery: z.ZodNullable<z.ZodNumber>;
        labelsEvery: z.ZodNullable<z.ZodNumber>;
        start: z.ZodNumber;
        goal: z.ZodEnum<{
            add: "add";
            subtract: "subtract";
            next: "next";
            "land-on": "land-on";
            difference: "difference";
        }>;
        target: z.ZodOptional<z.ZodNumber>;
        allowedJumps: z.ZodArray<z.ZodNumber>;
        path: z.ZodEnum<{
            timeline: "timeline";
            line: "line";
            stones: "stones";
            open: "open";
        }>;
        thenAsk: z.ZodNullable<z.ZodEnum<{
            landing: "landing";
            "total-jump": "total-jump";
        }>>;
        unit: z.ZodOptional<z.ZodLiteral<"min">>;
        clockHour: z.ZodOptional<z.ZodNumber>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"number-line-jump">;
    }, z.core.$strip>, z.ZodObject<{
        first: z.ZodNumber;
        rows: z.ZodNumber;
        hidden: z.ZodArray<z.ZodNumber>;
        mode: z.ZodEnum<{
            pattern: "pattern";
            find: "find";
            fill: "fill";
            move: "move";
            next: "next";
        }>;
        from: z.ZodOptional<z.ZodNumber>;
        moves: z.ZodOptional<z.ZodArray<z.ZodEnum<{
            left: "left";
            right: "right";
            up: "up";
            down: "down";
        }>>>;
        patternStep: z.ZodOptional<z.ZodNumber>;
        patternStart: z.ZodOptional<z.ZodNumber>;
        patternShown: z.ZodOptional<z.ZodNumber>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"hundred-chart">;
    }, z.core.$strip>, z.ZodObject<{
        target: z.ZodNumber;
        mode: z.ZodEnum<{
            read: "read";
            build: "build";
            "build-exact": "build-exact";
        }>;
        pieces: z.ZodObject<{
            thousands: z.ZodBoolean;
            hundreds: z.ZodBoolean;
            tens: z.ZodBoolean;
            ones: z.ZodBoolean;
        }, z.core.$strip>;
        limits: z.ZodOptional<z.ZodObject<{
            hundreds: z.ZodOptional<z.ZodNumber>;
            tens: z.ZodOptional<z.ZodNumber>;
            ones: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        exact: z.ZodOptional<z.ZodObject<{
            hundreds: z.ZodOptional<z.ZodNumber>;
            tens: z.ZodOptional<z.ZodNumber>;
            ones: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        wholeIs: z.ZodEnum<{
            flat: "flat";
            unit: "unit";
        }>;
        prebuilt: z.ZodOptional<z.ZodObject<{
            thousands: z.ZodOptional<z.ZodNumber>;
            hundreds: z.ZodNumber;
            tens: z.ZodNumber;
            ones: z.ZodNumber;
        }, z.core.$strip>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"base-ten-build">;
    }, z.core.$strip>, z.ZodObject<{
        start: z.ZodObject<{
            hundreds: z.ZodNumber;
            tens: z.ZodNumber;
            ones: z.ZodNumber;
        }, z.core.$strip>;
        operation: z.ZodOptional<z.ZodObject<{
            op: z.ZodEnum<{
                "+": "+";
                "-": "-";
            }>;
            operand: z.ZodObject<{
                hundreds: z.ZodNumber;
                tens: z.ZodNumber;
                ones: z.ZodNumber;
            }, z.core.$strip>;
        }, z.core.$strip>>;
        goal: z.ZodEnum<{
            "regroup-to": "regroup-to";
            compute: "compute";
        }>;
        regroupTarget: z.ZodOptional<z.ZodObject<{
            hundreds: z.ZodNumber;
            tens: z.ZodNumber;
            ones: z.ZodNumber;
        }, z.core.$strip>>;
        showAlgorithm: z.ZodBoolean;
        thenAsk: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"base-ten-trade">;
    }, z.core.$strip>, z.ZodObject<{
        target: z.ZodNumber;
        mode: z.ZodEnum<{
            fill: "fill";
            words: "words";
            build: "build";
            "to-standard": "to-standard";
            "digit-value": "digit-value";
        }>;
        cards: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        expression: z.ZodOptional<z.ZodObject<{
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
        }, z.core.$strip>>;
        unusualOrder: z.ZodBoolean;
        digitIndex: z.ZodOptional<z.ZodNumber>;
        wordOptions: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            words: z.ZodString;
        }, z.core.$strip>>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"expanded-form">;
    }, z.core.$strip>, z.ZodObject<{
        maxRows: z.ZodNumber;
        maxCols: z.ZodNumber;
        mode: z.ZodEnum<{
            split: "split";
            "new-way": "new-way";
            read: "read";
            "build-dims": "build-dims";
            "build-total": "build-total";
        }>;
        rows: z.ZodOptional<z.ZodNumber>;
        cols: z.ZodOptional<z.ZodNumber>;
        total: z.ZodOptional<z.ZodNumber>;
        orientationMatters: z.ZodBoolean;
        found: z.ZodOptional<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>;
        sprite: z.ZodString;
        gridShown: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"array-build">;
    }, z.core.$strip>, z.ZodObject<{
        groups: z.ZodNumber;
        perGroup: z.ZodNumber;
        unknown: z.ZodEnum<{
            groups: "groups";
            size: "size";
            total: "total";
        }>;
        mode: z.ZodEnum<{
            read: "read";
            build: "build";
        }>;
        container: z.ZodEnum<{
            basket: "basket";
            raft: "raft";
            plate: "plate";
            nest: "nest";
        }>;
        sprite: z.ZodString;
        maxGroups: z.ZodNumber;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"equal-groups">;
    }, z.core.$strip>, z.ZodObject<{
        items: z.ZodNumber;
        recipients: z.ZodNumber;
        sprite: z.ZodString;
        recipientsKind: z.ZodEnum<{
            plate: "plate";
            pebbling: "pebbling";
        }>;
        allowLeftover: z.ZodBoolean;
        ask: z.ZodEnum<{
            each: "each";
            leftover: "leftover";
            "fair-or-not": "fair-or-not";
            "even-odd": "even-odd";
        }>;
        predealt: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"equal-share">;
    }, z.core.$strip>, z.ZodObject<{
        shape: z.ZodEnum<{
            circle: "circle";
            square: "square";
            bar: "bar";
            rect: "rect";
            loaf: "loaf";
            grid: "grid";
        }>;
        parts: z.ZodNumber;
        shade: z.ZodOptional<z.ZodNumber>;
        cutMode: z.ZodEnum<{
            guided: "guided";
            free: "free";
        }>;
        acceptNonCongruent: z.ZodBoolean;
        gridSize: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
        thenName: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"fraction-cut">;
    }, z.core.$strip>, z.ZodObject<{
        mode: z.ZodEnum<{
            name: "name";
            compare: "compare";
            "fair-or-not": "fair-or-not";
            "pick-picture": "pick-picture";
            equivalent: "equivalent";
        }>;
        stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        options: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            label: z.ZodOptional<z.ZodString>;
            speak: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
        nameInput: z.ZodOptional<z.ZodEnum<{
            words: "words";
            pads: "pads";
        }>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"fraction-pick">;
    }, z.core.$strip>, z.ZodObject<{
        max: z.ZodLiteral<1 | 2 | 3>;
        denominator: z.ZodNumber;
        ticksShown: z.ZodBoolean;
        labels: z.ZodEnum<{
            none: "none";
            ends: "ends";
            wholes: "wholes";
            all: "all";
        }>;
        mode: z.ZodEnum<{
            place: "place";
            partition: "partition";
            read: "read";
            equivalent: "equivalent";
        }>;
        target: z.ZodOptional<z.ZodObject<{
            a: z.ZodNumber;
            b: z.ZodNumber;
        }, z.core.$strip>>;
        skin: z.ZodEnum<{
            ruler: "ruler";
            line: "line";
            strip: "strip";
        }>;
        decimalLabels: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"fraction-line">;
    }, z.core.$strip>, z.ZodObject<{
        target: z.ZodObject<{
            h: z.ZodNumber;
            m: z.ZodNumber;
        }, z.core.$strip>;
        start: z.ZodObject<{
            h: z.ZodNumber;
            m: z.ZodNumber;
        }, z.core.$strip>;
        precision: z.ZodLiteral<1 | 5 | 15 | 60 | 30>;
        showDigital: z.ZodBoolean;
        prompt: z.ZodEnum<{
            digital: "digital";
            spoken: "spoken";
            elapsed: "elapsed";
        }>;
        elapsed: z.ZodOptional<z.ZodObject<{
            from: z.ZodObject<{
                h: z.ZodNumber;
                m: z.ZodNumber;
            }, z.core.$strip>;
            minutes: z.ZodNumber;
            before: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"clock-set">;
    }, z.core.$strip>, z.ZodObject<{
        time: z.ZodObject<{
            h: z.ZodNumber;
            m: z.ZodNumber;
        }, z.core.$strip>;
        numerals: z.ZodBoolean;
        input: z.ZodEnum<{
            pick: "pick";
            "digital-pad": "digital-pad";
        }>;
        options: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            label: z.ZodString;
            speak: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
        ampm: z.ZodOptional<z.ZodObject<{
            scene: z.ZodString;
            isPm: z.ZodBoolean;
        }, z.core.$strip>>;
        lens: z.ZodOptional<z.ZodBoolean>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"clock-read">;
    }, z.core.$strip>, z.ZodObject<{
        target: z.ZodNumber;
        purse: z.ZodRecord<z.ZodEnum<{
            penny: "penny";
            nickel: "nickel";
            dime: "dime";
            quarter: "quarter";
            dollar: "dollar";
        }> & z.core.$partial, z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"unlimited">]>>;
        requireFewest: z.ZodBoolean;
        mode: z.ZodEnum<{
            "new-way": "new-way";
            pay: "pay";
        }>;
        found: z.ZodOptional<z.ZodArray<z.ZodString>>;
        showRunningTotal: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"coin-pay">;
    }, z.core.$strip>, z.ZodObject<{
        coins: z.ZodArray<z.ZodEnum<{
            penny: "penny";
            nickel: "nickel";
            dime: "dime";
            quarter: "quarter";
        }>>;
        bills: z.ZodArray<z.ZodNumber>;
        arrangement: z.ZodEnum<{
            sorted: "sorted";
            mixed: "mixed";
        }>;
        answerUnit: z.ZodEnum<{
            cents: "cents";
            "dollars-cents": "dollars-cents";
        }>;
        compareWith: z.ZodOptional<z.ZodObject<{
            coins: z.ZodArray<z.ZodEnum<{
                penny: "penny";
                nickel: "nickel";
                dime: "dime";
                quarter: "quarter";
            }>>;
            bills: z.ZodArray<z.ZodNumber>;
        }, z.core.$strip>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"coin-count">;
    }, z.core.$strip>, z.ZodObject<{
        price: z.ZodNumber;
        paid: z.ZodNumber;
        purse: z.ZodRecord<z.ZodEnum<{
            penny: "penny";
            nickel: "nickel";
            dime: "dime";
            quarter: "quarter";
            dollar: "dollar";
        }> & z.core.$partial, z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"unlimited">]>>;
        countUpLine: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"make-change">;
    }, z.core.$strip>, z.ZodObject<{
        object: z.ZodObject<{
            sprite: z.ZodString;
            length: z.ZodNumber;
        }, z.core.$strip>;
        tool: z.ZodEnum<{
            units: "units";
            ruler: "ruler";
        }>;
        unit: z.ZodEnum<{
            m: "m";
            cube: "cube";
            ft: "ft";
            in: "in";
            shell: "shell";
            cm: "cm";
            stick: "stick";
        }>;
        altUnit: z.ZodOptional<z.ZodEnum<{
            m: "m";
            cube: "cube";
            ft: "ft";
            in: "in";
            shell: "shell";
            cm: "cm";
            stick: "stick";
        }>>;
        startOffset: z.ZodNumber;
        precision: z.ZodLiteral<1 | 0.5 | 0.25>;
        mode: z.ZodEnum<{
            estimate: "estimate";
            read: "read";
            iterate: "iterate";
            "two-units": "two-units";
        }>;
        input: z.ZodEnum<{
            pad: "pad";
            pick: "pick";
            "tap-tick": "tap-tick";
        }>;
        options: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        objectHidden: z.ZodOptional<z.ZodBoolean>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"measure-length">;
    }, z.core.$strip>, z.ZodObject<{
        objects: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            sprite: z.ZodString;
            length: z.ZodNumber;
            offset: z.ZodNumber;
        }, z.core.$strip>>;
        ask: z.ZodEnum<{
            order: "order";
            longer: "longer";
            shorter: "shorter";
            "how-much-longer": "how-much-longer";
            indirect: "indirect";
        }>;
        aligned: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"compare-length">;
    }, z.core.$strip>, z.ZodObject<{
        region: z.ZodObject<{
            w: z.ZodNumber;
            h: z.ZodNumber;
            mask: z.ZodString;
        }, z.core.$strip>;
        mode: z.ZodEnum<{
            count: "count";
            partition: "partition";
            tile: "tile";
            multiply: "multiply";
            decompose: "decompose";
        }>;
        gridShown: z.ZodBoolean;
        sideLabels: z.ZodBoolean;
        unit: z.ZodEnum<{
            "sq-units": "sq-units";
            "sq-cm": "sq-cm";
            "sq-m": "sq-m";
            "sq-in": "sq-in";
            "sq-ft": "sq-ft";
        }>;
        decimalGrid: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"area-tiles">;
    }, z.core.$strip>, z.ZodObject<{
        polygon: z.ZodObject<{
            sides: z.ZodArray<z.ZodNullable<z.ZodNumber>>;
            grid: z.ZodBoolean;
            shape: z.ZodEnum<{
                rect: "rect";
                L: "L";
                poly: "poly";
            }>;
        }, z.core.$strip>;
        mode: z.ZodEnum<{
            total: "total";
            "missing-side": "missing-side";
            design: "design";
        }>;
        perimeter: z.ZodOptional<z.ZodNumber>;
        area: z.ZodOptional<z.ZodNumber>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"perimeter-walk">;
    }, z.core.$strip>, z.ZodObject<{
        mode: z.ZodEnum<{
            "fill-outline": "fill-outline";
            "place-relative": "place-relative";
            "draw-on-grid": "draw-on-grid";
            "build-sticks": "build-sticks";
        }>;
        pieces: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            kind: z.ZodUnion<readonly [z.ZodEnum<{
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
            }>, z.ZodLiteral<"stick">, z.ZodLiteral<"corner">]>;
            count: z.ZodNumber;
        }, z.core.$strip>>>;
        outline: z.ZodOptional<z.ZodObject<{
            points: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
        }, z.core.$strip>>;
        showOutlineLines: z.ZodBoolean;
        scene: z.ZodOptional<z.ZodObject<{
            anchors: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                sprite: z.ZodString;
                at: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
        relation: z.ZodOptional<z.ZodObject<{
            word: z.ZodEnum<{
                below: "below";
                above: "above";
                beside: "beside";
                "next-to": "next-to";
                "in-front-of": "in-front-of";
                behind: "behind";
                "left-of": "left-of";
                "right-of": "right-of";
            }>;
            anchor: z.ZodString;
            item: z.ZodString;
        }, z.core.$strip>>;
        grid: z.ZodOptional<z.ZodObject<{
            cols: z.ZodNumber;
            rows: z.ZodNumber;
        }, z.core.$strip>>;
        require: z.ZodOptional<z.ZodObject<{
            sides: z.ZodOptional<z.ZodNumber>;
            rightAngles: z.ZodOptional<z.ZodNumber>;
            equalSides: z.ZodOptional<z.ZodBoolean>;
            kind: z.ZodOptional<z.ZodEnum<{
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
            }>>;
        }, z.core.$strip>>;
        rotationStep: z.ZodLiteral<60 | 30 | 45 | 90>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"shape-compose">;
    }, z.core.$strip>, z.ZodObject<{
        cards: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            card: z.ZodUnion<readonly [z.ZodObject<{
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
            }, z.core.$strip>, z.ZodDiscriminatedUnion<[z.ZodObject<{
                kind: z.ZodLiteral<"number">;
                value: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"object">;
                sprite: z.ZodString;
                props: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"coin">;
                coin: z.ZodEnum<{
                    penny: "penny";
                    nickel: "nickel";
                    dime: "dime";
                    quarter: "quarter";
                }>;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"event">;
                event: z.ZodString;
                isPm: z.ZodOptional<z.ZodBoolean>;
            }, z.core.$strip>], "kind">]>;
        }, z.core.$strip>>;
        bins: z.ZodNullable<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            label: z.ZodString;
            rule: z.ZodType<import("./items").SortRule, unknown, z.core.$ZodTypeInternals<import("./items").SortRule, unknown>>;
        }, z.core.$strip>>>;
        mode: z.ZodEnum<{
            sort: "sort";
            "find-all": "find-all";
            "odd-one-out": "odd-one-out";
        }>;
        namesGiven: z.ZodOptional<z.ZodBoolean>;
        binPicturesGiven: z.ZodOptional<z.ZodBoolean>;
        bigCards: z.ZodOptional<z.ZodBoolean>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"shape-sort">;
    }, z.core.$strip>, z.ZodObject<{
        sequence: z.ZodArray<z.ZodNullable<z.ZodUnion<readonly [z.ZodObject<{
            sprite: z.ZodString;
            color: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>, z.ZodObject<{
            n: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            tiles: z.ZodNumber;
        }, z.core.$strip>]>>>;
        palette: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
            sprite: z.ZodString;
            color: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>, z.ZodObject<{
            n: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            tiles: z.ZodNumber;
        }, z.core.$strip>]>>;
        mode: z.ZodEnum<{
            fill: "fill";
            table: "table";
            rule: "rule";
            extend: "extend";
            core: "core";
            translate: "translate";
        }>;
        kind: z.ZodEnum<{
            number: "number";
            function: "function";
            repeat: "repeat";
            grow: "grow";
        }>;
        table: z.ZodOptional<z.ZodObject<{
            inputs: z.ZodArray<z.ZodNumber>;
            outputs: z.ZodArray<z.ZodNullable<z.ZodNumber>>;
        }, z.core.$strip>>;
        translateTo: z.ZodOptional<z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
            sprite: z.ZodString;
            color: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>, z.ZodObject<{
            n: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            tiles: z.ZodNumber;
        }, z.core.$strip>]>>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"pattern-extend">;
    }, z.core.$strip>, z.ZodObject<{
        left: z.ZodObject<{
            terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                n: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                blank: z.ZodString;
                of: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>, z.ZodObject<{
                letter: z.ZodString;
            }, z.core.$strip>, z.ZodObject<{
                object: z.ZodString;
                count: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                op: z.ZodEnum<{
                    "+": "+";
                    "-": "-";
                    "\u00D7": "×";
                }>;
            }, z.core.$strip>]>>;
        }, z.core.$strip>;
        right: z.ZodObject<{
            terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                n: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                blank: z.ZodString;
                of: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>, z.ZodObject<{
                letter: z.ZodString;
            }, z.core.$strip>, z.ZodObject<{
                object: z.ZodString;
                count: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                op: z.ZodEnum<{
                    "+": "+";
                    "-": "-";
                    "\u00D7": "×";
                }>;
            }, z.core.$strip>]>>;
        }, z.core.$strip>;
        mode: z.ZodEnum<{
            judge: "judge";
            "fill-blank": "fill-blank";
            "make-equal": "make-equal";
            "which-heavier": "which-heavier";
        }>;
        objectWeights: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
        showTilt: z.ZodBoolean;
        clue: z.ZodOptional<z.ZodObject<{
            left: z.ZodObject<{
                terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                    n: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    blank: z.ZodString;
                    of: z.ZodOptional<z.ZodString>;
                }, z.core.$strip>, z.ZodObject<{
                    letter: z.ZodString;
                }, z.core.$strip>, z.ZodObject<{
                    object: z.ZodString;
                    count: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    op: z.ZodEnum<{
                        "+": "+";
                        "-": "-";
                        "\u00D7": "×";
                    }>;
                }, z.core.$strip>]>>;
            }, z.core.$strip>;
            right: z.ZodObject<{
                terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                    n: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    blank: z.ZodString;
                    of: z.ZodOptional<z.ZodString>;
                }, z.core.$strip>, z.ZodObject<{
                    letter: z.ZodString;
                }, z.core.$strip>, z.ZodObject<{
                    object: z.ZodString;
                    count: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    op: z.ZodEnum<{
                        "+": "+";
                        "-": "-";
                        "\u00D7": "×";
                    }>;
                }, z.core.$strip>]>>;
            }, z.core.$strip>;
        }, z.core.$strip>>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"balance">;
    }, z.core.$strip>, z.ZodObject<{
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
        question: z.ZodObject<{
            type: z.ZodEnum<{
                "how-many": "how-many";
                total: "total";
                difference: "difference";
                most: "most";
                least: "least";
                "how-many-more-to": "how-many-more-to";
                "two-step": "two-step";
            }>;
            categories: z.ZodArray<z.ZodString>;
            extra: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"bar-graph-read">;
    }, z.core.$strip>, z.ZodObject<{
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
        data: z.ZodObject<{
            kind: z.ZodEnum<{
                objects: "objects";
                tally: "tally";
                table: "table";
                measurements: "measurements";
            }>;
            values: z.ZodArray<z.ZodNumber>;
        }, z.core.$strip>;
        mode: z.ZodEnum<{
            tally: "tally";
            bars: "bars";
            pictures: "pictures";
            xs: "xs";
        }>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"bar-graph-build">;
    }, z.core.$strip>, z.ZodObject<{
        context: z.ZodString;
        scene: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        lines: z.ZodArray<z.ZodObject<{
            key: z.ZodString;
            vars: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>;
        }, z.core.$strip>>;
        situation: z.ZodEnum<{
            money: "money";
            "two-step": "two-step";
            "add-to/result": "add-to/result";
            "add-to/change": "add-to/change";
            "add-to/start": "add-to/start";
            "take-from/result": "take-from/result";
            "take-from/change": "take-from/change";
            "take-from/start": "take-from/start";
            "put-together/total": "put-together/total";
            "put-together/addend": "put-together/addend";
            "put-together/both": "put-together/both";
            "compare/difference-more": "compare/difference-more";
            "compare/difference-fewer": "compare/difference-fewer";
            "compare/bigger-more": "compare/bigger-more";
            "compare/bigger-fewer": "compare/bigger-fewer";
            "compare/smaller-fewer": "compare/smaller-fewer";
            "compare/smaller-more": "compare/smaller-more";
            "equal-groups/product": "equal-groups/product";
            "equal-groups/size": "equal-groups/size";
            "equal-groups/groups": "equal-groups/groups";
            "array/product": "array/product";
            "array/side": "array/side";
            "measure/product": "measure/product";
            "measure/size": "measure/size";
            "area/product": "area/product";
            "area/side": "area/side";
            "time/elapsed": "time/elapsed";
        }>;
        steps: z.ZodLiteral<1 | 2>;
        workspace: z.ZodEnum<{
            "ten-frame": "ten-frame";
            "number-line": "number-line";
            "base-ten": "base-ten";
            "bar-model": "bar-model";
            none: "none";
            counters: "counters";
        }>;
        blanks: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            maxDigits: z.ZodNumber;
        }, z.core.$strip>>;
        unit: z.ZodOptional<z.ZodNullable<z.ZodEnum<{
            cents: "cents";
            dollars: "dollars";
            m: "m";
            min: "min";
            ft: "ft";
            in: "in";
            g: "g";
            kg: "kg";
            L: "L";
            cm: "cm";
            "sq-units": "sq-units";
        }>>>;
        showText: z.ZodBoolean;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"story-problem">;
    }, z.core.$strip>, z.ZodObject<{
        variant: z.ZodEnum<{
            "number-path": "number-path";
            "cage-sum": "cage-sum";
            "sum-triangle": "sum-triangle";
            "magic-square": "magic-square";
            "digit-cards": "digit-cards";
            clues: "clues";
            "missing-digit": "missing-digit";
            "coin-ways": "coin-ways";
            "shape-fill": "shape-fill";
            "rect-ways": "rect-ways";
            "all-ways": "all-ways";
        }>;
        rows: z.ZodNumber;
        cols: z.ZodNumber;
        cells: z.ZodArray<z.ZodObject<{
            r: z.ZodNumber;
            c: z.ZodNumber;
            given: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
            blank: z.ZodOptional<z.ZodBoolean>;
            cage: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        constraints: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
            kind: z.ZodLiteral<"cage-sum">;
            cage: z.ZodString;
            sum: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"row-unique">;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"col-unique">;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"line-sum">;
            cells: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            sum: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"line-product">;
            cells: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            product: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"column-arith">;
            op: z.ZodEnum<{
                "+": "+";
                "-": "-";
            }>;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"adjacent-step">;
            step: z.ZodNumber;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"equation">;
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
            kind: z.ZodLiteral<"clue">;
            say: z.ZodString;
            test: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"use-each">;
            values: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        }, z.core.$strip>], "kind">>;
        palette: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        uniqueSolution: z.ZodBoolean;
        places: z.ZodOptional<z.ZodBoolean>;
        theme: z.ZodOptional<z.ZodString>;
        format: z.ZodLiteral<"puzzle-grid">;
    }, z.core.$strip>], "format">;
    demo: z.ZodNullable<z.ZodObject<{
        op: z.ZodString;
        args: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        say: z.ZodOptional<z.ZodString>;
        vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
    }, z.core.$strip>>;
    childStep: z.ZodBoolean;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"item">;
    task: z.ZodObject<{
        skillId: z.ZodString;
        templateId: z.ZodString;
        seed: z.ZodNumber;
        context: z.ZodEnum<{
            placement: "placement";
            lesson: "lesson";
            practice: "practice";
            review: "review";
            warmup: "warmup";
            challenge: "challenge";
            "transfer-probe": "transfer-probe";
        }>;
        mode: z.ZodEnum<{
            item: "item";
            lesson: "lesson";
        }>;
    }, z.core.$strip>;
    item: z.ZodObject<{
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
        params: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>;
        prompt: z.ZodObject<{
            narration: z.ZodString;
            vars: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>;
            text: z.ZodString;
        }, z.core.$strip>;
        templateId: z.ZodString;
        skillId: z.ZodString;
        tier: z.ZodEnum<{
            concrete: "concrete";
            pictorial: "pictorial";
            abstract: "abstract";
        }>;
        widget: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            mode: z.ZodEnum<{
                "how-many": "how-many";
                ordinal: "ordinal";
            }>;
            ordinal: z.ZodOptional<z.ZodObject<{
                k: z.ZodNumber;
                from: z.ZodEnum<{
                    left: "left";
                    right: "right";
                }>;
            }, z.core.$strip>>;
            input: z.ZodEnum<{
                auto: "auto";
                pad: "pad";
                pick: "pick";
            }>;
            pickOptions: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
            marks: z.ZodBoolean;
            countAloud: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"tap-count">;
        }, z.core.$strip>, z.ZodObject<{
            target: z.ZodNumber;
            mode: z.ZodEnum<{
                make: "make";
                "take-away": "take-away";
                "add-more": "add-more";
            }>;
            start: z.ZodOptional<z.ZodNumber>;
            source: z.ZodObject<{
                sprite: z.ZodString;
                supply: z.ZodNumber;
            }, z.core.$strip>;
            container: z.ZodEnum<{
                boat: "boat";
                basket: "basket";
                jar: "jar";
                hands: "hands";
                raft: "raft";
                shell: "shell";
            }>;
            capacity: z.ZodNumber;
            showRunningCount: z.ZodBoolean;
            groupsOf: z.ZodOptional<z.ZodLiteral<10>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"make-set">;
        }, z.core.$strip>, z.ZodObject<{
            stimulus: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            flashMs: z.ZodNumber;
            reflashes: z.ZodNumber;
            input: z.ZodEnum<{
                pad: "pad";
                pick: "pick";
            }>;
            pickOptions: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
            estimate: z.ZodOptional<z.ZodObject<{
                tolerancePct: z.ZodNumber;
            }, z.core.$strip>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"dot-flash">;
        }, z.core.$strip>, z.ZodObject<{
            stimulus: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            options: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodOptional<z.ZodString>;
                stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
                speak: z.ZodOptional<z.ZodString>;
                vars: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
            }, z.core.$strip>>;
            layout: z.ZodEnum<{
                row: "row";
                grid: "grid";
            }>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"numeral-pick">;
        }, z.core.$strip>, z.ZodObject<{
            stimulus: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            expression: z.ZodOptional<z.ZodObject<{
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
            }, z.core.$strip>>;
            blanks: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                maxDigits: z.ZodNumber;
                allowDecimal: z.ZodOptional<z.ZodBoolean>;
            }, z.core.$strip>>;
            unit: z.ZodOptional<z.ZodNullable<z.ZodEnum<{
                cents: "cents";
                dollars: "dollars";
                m: "m";
                min: "min";
                ft: "ft";
                in: "in";
                g: "g";
                kg: "kg";
                L: "L";
                cm: "cm";
                "sq-units": "sq-units";
            }>>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"number-pad">;
        }, z.core.$strip>, z.ZodObject<{
            left: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            right: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            ask: z.ZodEnum<{
                symbol: "symbol";
                more: "more";
                fewer: "fewer";
                "same-or-not": "same-or-not";
                longer: "longer";
                heavier: "heavier";
                "true-false": "true-false";
            }>;
            allowMatchLines: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"compare">;
        }, z.core.$strip>, z.ZodObject<{
            items: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                value: z.ZodNumber;
                stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
                label: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>>;
            direction: z.ZodEnum<{
                asc: "asc";
                desc: "desc";
            }>;
            fixed: z.ZodOptional<z.ZodRecord<z.ZodNumber, z.ZodString>>;
            cue: z.ZodOptional<z.ZodEnum<{
                size: "size";
                places: "places";
            }>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"order">;
        }, z.core.$strip>, z.ZodObject<{
            frames: z.ZodLiteral<1 | 2>;
            size: z.ZodLiteral<10 | 5>;
            prefilled: z.ZodArray<z.ZodObject<{
                frame: z.ZodNumber;
                color: z.ZodEnum<{
                    a: "a";
                    b: "b";
                }>;
                count: z.ZodNumber;
            }, z.core.$strip>>;
            goal: z.ZodEnum<{
                "show-n": "show-n";
                "make-ten": "make-ten";
                add: "add";
                subtract: "subtract";
                "one-more": "one-more";
                "one-less": "one-less";
            }>;
            n: z.ZodOptional<z.ZodNumber>;
            a: z.ZodOptional<z.ZodNumber>;
            b: z.ZodOptional<z.ZodNumber>;
            requireStandardFill: z.ZodBoolean;
            thenAsk: z.ZodNullable<z.ZodEnum<{
                total: "total";
                missing: "missing";
            }>>;
            skin: z.ZodEnum<{
                shell: "shell";
                frame: "frame";
            }>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"tenframe-fill">;
        }, z.core.$strip>, z.ZodObject<{
            whole: z.ZodNullable<z.ZodNumber>;
            parts: z.ZodArray<z.ZodNullable<z.ZodNumber>>;
            mode: z.ZodEnum<{
                split: "split";
                "missing-part": "missing-part";
                "missing-whole": "missing-whole";
                "new-way": "new-way";
            }>;
            found: z.ZodOptional<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>;
            counters: z.ZodBoolean;
            nonZero: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"number-bond">;
        }, z.core.$strip>, z.ZodObject<{
            rows: z.ZodLiteral<1 | 2>;
            preset: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            mode: z.ZodEnum<{
                show: "show";
                "make-ten": "make-ten";
                add: "add";
                read: "read";
            }>;
            target: z.ZodOptional<z.ZodNumber>;
            a: z.ZodOptional<z.ZodNumber>;
            b: z.ZodOptional<z.ZodNumber>;
            rowRule: z.ZodEnum<{
                any: "any";
                "fill-top-first": "fill-top-first";
            }>;
            thenAsk: z.ZodNullable<z.ZodLiteral<"total">>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"rekenrek">;
        }, z.core.$strip>, z.ZodObject<{
            min: z.ZodNumber;
            max: z.ZodNumber;
            ticksEvery: z.ZodNullable<z.ZodNumber>;
            labelsEvery: z.ZodNullable<z.ZodNumber>;
            target: z.ZodNumber;
            mode: z.ZodEnum<{
                place: "place";
                read: "read";
                closer: "closer";
            }>;
            snap: z.ZodEnum<{
                none: "none";
                tick: "tick";
            }>;
            benchmarks: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            vertical: z.ZodBoolean;
            valueScale: z.ZodLiteral<1 | 100>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"number-line-place">;
        }, z.core.$strip>, z.ZodObject<{
            min: z.ZodNumber;
            max: z.ZodNumber;
            ticksEvery: z.ZodNullable<z.ZodNumber>;
            labelsEvery: z.ZodNullable<z.ZodNumber>;
            start: z.ZodNumber;
            goal: z.ZodEnum<{
                add: "add";
                subtract: "subtract";
                next: "next";
                "land-on": "land-on";
                difference: "difference";
            }>;
            target: z.ZodOptional<z.ZodNumber>;
            allowedJumps: z.ZodArray<z.ZodNumber>;
            path: z.ZodEnum<{
                timeline: "timeline";
                line: "line";
                stones: "stones";
                open: "open";
            }>;
            thenAsk: z.ZodNullable<z.ZodEnum<{
                landing: "landing";
                "total-jump": "total-jump";
            }>>;
            unit: z.ZodOptional<z.ZodLiteral<"min">>;
            clockHour: z.ZodOptional<z.ZodNumber>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"number-line-jump">;
        }, z.core.$strip>, z.ZodObject<{
            first: z.ZodNumber;
            rows: z.ZodNumber;
            hidden: z.ZodArray<z.ZodNumber>;
            mode: z.ZodEnum<{
                pattern: "pattern";
                find: "find";
                fill: "fill";
                move: "move";
                next: "next";
            }>;
            from: z.ZodOptional<z.ZodNumber>;
            moves: z.ZodOptional<z.ZodArray<z.ZodEnum<{
                left: "left";
                right: "right";
                up: "up";
                down: "down";
            }>>>;
            patternStep: z.ZodOptional<z.ZodNumber>;
            patternStart: z.ZodOptional<z.ZodNumber>;
            patternShown: z.ZodOptional<z.ZodNumber>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"hundred-chart">;
        }, z.core.$strip>, z.ZodObject<{
            target: z.ZodNumber;
            mode: z.ZodEnum<{
                read: "read";
                build: "build";
                "build-exact": "build-exact";
            }>;
            pieces: z.ZodObject<{
                thousands: z.ZodBoolean;
                hundreds: z.ZodBoolean;
                tens: z.ZodBoolean;
                ones: z.ZodBoolean;
            }, z.core.$strip>;
            limits: z.ZodOptional<z.ZodObject<{
                hundreds: z.ZodOptional<z.ZodNumber>;
                tens: z.ZodOptional<z.ZodNumber>;
                ones: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>>;
            exact: z.ZodOptional<z.ZodObject<{
                hundreds: z.ZodOptional<z.ZodNumber>;
                tens: z.ZodOptional<z.ZodNumber>;
                ones: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>>;
            wholeIs: z.ZodEnum<{
                flat: "flat";
                unit: "unit";
            }>;
            prebuilt: z.ZodOptional<z.ZodObject<{
                thousands: z.ZodOptional<z.ZodNumber>;
                hundreds: z.ZodNumber;
                tens: z.ZodNumber;
                ones: z.ZodNumber;
            }, z.core.$strip>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"base-ten-build">;
        }, z.core.$strip>, z.ZodObject<{
            start: z.ZodObject<{
                hundreds: z.ZodNumber;
                tens: z.ZodNumber;
                ones: z.ZodNumber;
            }, z.core.$strip>;
            operation: z.ZodOptional<z.ZodObject<{
                op: z.ZodEnum<{
                    "+": "+";
                    "-": "-";
                }>;
                operand: z.ZodObject<{
                    hundreds: z.ZodNumber;
                    tens: z.ZodNumber;
                    ones: z.ZodNumber;
                }, z.core.$strip>;
            }, z.core.$strip>>;
            goal: z.ZodEnum<{
                "regroup-to": "regroup-to";
                compute: "compute";
            }>;
            regroupTarget: z.ZodOptional<z.ZodObject<{
                hundreds: z.ZodNumber;
                tens: z.ZodNumber;
                ones: z.ZodNumber;
            }, z.core.$strip>>;
            showAlgorithm: z.ZodBoolean;
            thenAsk: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"base-ten-trade">;
        }, z.core.$strip>, z.ZodObject<{
            target: z.ZodNumber;
            mode: z.ZodEnum<{
                fill: "fill";
                words: "words";
                build: "build";
                "to-standard": "to-standard";
                "digit-value": "digit-value";
            }>;
            cards: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
            expression: z.ZodOptional<z.ZodObject<{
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
            }, z.core.$strip>>;
            unusualOrder: z.ZodBoolean;
            digitIndex: z.ZodOptional<z.ZodNumber>;
            wordOptions: z.ZodOptional<z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                words: z.ZodString;
            }, z.core.$strip>>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"expanded-form">;
        }, z.core.$strip>, z.ZodObject<{
            maxRows: z.ZodNumber;
            maxCols: z.ZodNumber;
            mode: z.ZodEnum<{
                split: "split";
                "new-way": "new-way";
                read: "read";
                "build-dims": "build-dims";
                "build-total": "build-total";
            }>;
            rows: z.ZodOptional<z.ZodNumber>;
            cols: z.ZodOptional<z.ZodNumber>;
            total: z.ZodOptional<z.ZodNumber>;
            orientationMatters: z.ZodBoolean;
            found: z.ZodOptional<z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>>;
            sprite: z.ZodString;
            gridShown: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"array-build">;
        }, z.core.$strip>, z.ZodObject<{
            groups: z.ZodNumber;
            perGroup: z.ZodNumber;
            unknown: z.ZodEnum<{
                groups: "groups";
                size: "size";
                total: "total";
            }>;
            mode: z.ZodEnum<{
                read: "read";
                build: "build";
            }>;
            container: z.ZodEnum<{
                basket: "basket";
                raft: "raft";
                plate: "plate";
                nest: "nest";
            }>;
            sprite: z.ZodString;
            maxGroups: z.ZodNumber;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"equal-groups">;
        }, z.core.$strip>, z.ZodObject<{
            items: z.ZodNumber;
            recipients: z.ZodNumber;
            sprite: z.ZodString;
            recipientsKind: z.ZodEnum<{
                plate: "plate";
                pebbling: "pebbling";
            }>;
            allowLeftover: z.ZodBoolean;
            ask: z.ZodEnum<{
                each: "each";
                leftover: "leftover";
                "fair-or-not": "fair-or-not";
                "even-odd": "even-odd";
            }>;
            predealt: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"equal-share">;
        }, z.core.$strip>, z.ZodObject<{
            shape: z.ZodEnum<{
                circle: "circle";
                square: "square";
                bar: "bar";
                rect: "rect";
                loaf: "loaf";
                grid: "grid";
            }>;
            parts: z.ZodNumber;
            shade: z.ZodOptional<z.ZodNumber>;
            cutMode: z.ZodEnum<{
                guided: "guided";
                free: "free";
            }>;
            acceptNonCongruent: z.ZodBoolean;
            gridSize: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            thenName: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"fraction-cut">;
        }, z.core.$strip>, z.ZodObject<{
            mode: z.ZodEnum<{
                name: "name";
                compare: "compare";
                "fair-or-not": "fair-or-not";
                "pick-picture": "pick-picture";
                equivalent: "equivalent";
            }>;
            stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            options: z.ZodOptional<z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                stimulus: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
                label: z.ZodOptional<z.ZodString>;
                speak: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>>>;
            nameInput: z.ZodOptional<z.ZodEnum<{
                words: "words";
                pads: "pads";
            }>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"fraction-pick">;
        }, z.core.$strip>, z.ZodObject<{
            max: z.ZodLiteral<1 | 2 | 3>;
            denominator: z.ZodNumber;
            ticksShown: z.ZodBoolean;
            labels: z.ZodEnum<{
                none: "none";
                ends: "ends";
                wholes: "wholes";
                all: "all";
            }>;
            mode: z.ZodEnum<{
                place: "place";
                partition: "partition";
                read: "read";
                equivalent: "equivalent";
            }>;
            target: z.ZodOptional<z.ZodObject<{
                a: z.ZodNumber;
                b: z.ZodNumber;
            }, z.core.$strip>>;
            skin: z.ZodEnum<{
                ruler: "ruler";
                line: "line";
                strip: "strip";
            }>;
            decimalLabels: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"fraction-line">;
        }, z.core.$strip>, z.ZodObject<{
            target: z.ZodObject<{
                h: z.ZodNumber;
                m: z.ZodNumber;
            }, z.core.$strip>;
            start: z.ZodObject<{
                h: z.ZodNumber;
                m: z.ZodNumber;
            }, z.core.$strip>;
            precision: z.ZodLiteral<1 | 5 | 15 | 60 | 30>;
            showDigital: z.ZodBoolean;
            prompt: z.ZodEnum<{
                digital: "digital";
                spoken: "spoken";
                elapsed: "elapsed";
            }>;
            elapsed: z.ZodOptional<z.ZodObject<{
                from: z.ZodObject<{
                    h: z.ZodNumber;
                    m: z.ZodNumber;
                }, z.core.$strip>;
                minutes: z.ZodNumber;
                before: z.ZodOptional<z.ZodBoolean>;
            }, z.core.$strip>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"clock-set">;
        }, z.core.$strip>, z.ZodObject<{
            time: z.ZodObject<{
                h: z.ZodNumber;
                m: z.ZodNumber;
            }, z.core.$strip>;
            numerals: z.ZodBoolean;
            input: z.ZodEnum<{
                pick: "pick";
                "digital-pad": "digital-pad";
            }>;
            options: z.ZodOptional<z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                speak: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>>>;
            ampm: z.ZodOptional<z.ZodObject<{
                scene: z.ZodString;
                isPm: z.ZodBoolean;
            }, z.core.$strip>>;
            lens: z.ZodOptional<z.ZodBoolean>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"clock-read">;
        }, z.core.$strip>, z.ZodObject<{
            target: z.ZodNumber;
            purse: z.ZodRecord<z.ZodEnum<{
                penny: "penny";
                nickel: "nickel";
                dime: "dime";
                quarter: "quarter";
                dollar: "dollar";
            }> & z.core.$partial, z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"unlimited">]>>;
            requireFewest: z.ZodBoolean;
            mode: z.ZodEnum<{
                "new-way": "new-way";
                pay: "pay";
            }>;
            found: z.ZodOptional<z.ZodArray<z.ZodString>>;
            showRunningTotal: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"coin-pay">;
        }, z.core.$strip>, z.ZodObject<{
            coins: z.ZodArray<z.ZodEnum<{
                penny: "penny";
                nickel: "nickel";
                dime: "dime";
                quarter: "quarter";
            }>>;
            bills: z.ZodArray<z.ZodNumber>;
            arrangement: z.ZodEnum<{
                sorted: "sorted";
                mixed: "mixed";
            }>;
            answerUnit: z.ZodEnum<{
                cents: "cents";
                "dollars-cents": "dollars-cents";
            }>;
            compareWith: z.ZodOptional<z.ZodObject<{
                coins: z.ZodArray<z.ZodEnum<{
                    penny: "penny";
                    nickel: "nickel";
                    dime: "dime";
                    quarter: "quarter";
                }>>;
                bills: z.ZodArray<z.ZodNumber>;
            }, z.core.$strip>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"coin-count">;
        }, z.core.$strip>, z.ZodObject<{
            price: z.ZodNumber;
            paid: z.ZodNumber;
            purse: z.ZodRecord<z.ZodEnum<{
                penny: "penny";
                nickel: "nickel";
                dime: "dime";
                quarter: "quarter";
                dollar: "dollar";
            }> & z.core.$partial, z.ZodUnion<readonly [z.ZodNumber, z.ZodLiteral<"unlimited">]>>;
            countUpLine: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"make-change">;
        }, z.core.$strip>, z.ZodObject<{
            object: z.ZodObject<{
                sprite: z.ZodString;
                length: z.ZodNumber;
            }, z.core.$strip>;
            tool: z.ZodEnum<{
                units: "units";
                ruler: "ruler";
            }>;
            unit: z.ZodEnum<{
                m: "m";
                cube: "cube";
                ft: "ft";
                in: "in";
                shell: "shell";
                cm: "cm";
                stick: "stick";
            }>;
            altUnit: z.ZodOptional<z.ZodEnum<{
                m: "m";
                cube: "cube";
                ft: "ft";
                in: "in";
                shell: "shell";
                cm: "cm";
                stick: "stick";
            }>>;
            startOffset: z.ZodNumber;
            precision: z.ZodLiteral<1 | 0.5 | 0.25>;
            mode: z.ZodEnum<{
                estimate: "estimate";
                read: "read";
                iterate: "iterate";
                "two-units": "two-units";
            }>;
            input: z.ZodEnum<{
                pad: "pad";
                pick: "pick";
                "tap-tick": "tap-tick";
            }>;
            options: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
            objectHidden: z.ZodOptional<z.ZodBoolean>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"measure-length">;
        }, z.core.$strip>, z.ZodObject<{
            objects: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                sprite: z.ZodString;
                length: z.ZodNumber;
                offset: z.ZodNumber;
            }, z.core.$strip>>;
            ask: z.ZodEnum<{
                order: "order";
                longer: "longer";
                shorter: "shorter";
                "how-much-longer": "how-much-longer";
                indirect: "indirect";
            }>;
            aligned: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"compare-length">;
        }, z.core.$strip>, z.ZodObject<{
            region: z.ZodObject<{
                w: z.ZodNumber;
                h: z.ZodNumber;
                mask: z.ZodString;
            }, z.core.$strip>;
            mode: z.ZodEnum<{
                count: "count";
                partition: "partition";
                tile: "tile";
                multiply: "multiply";
                decompose: "decompose";
            }>;
            gridShown: z.ZodBoolean;
            sideLabels: z.ZodBoolean;
            unit: z.ZodEnum<{
                "sq-units": "sq-units";
                "sq-cm": "sq-cm";
                "sq-m": "sq-m";
                "sq-in": "sq-in";
                "sq-ft": "sq-ft";
            }>;
            decimalGrid: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"area-tiles">;
        }, z.core.$strip>, z.ZodObject<{
            polygon: z.ZodObject<{
                sides: z.ZodArray<z.ZodNullable<z.ZodNumber>>;
                grid: z.ZodBoolean;
                shape: z.ZodEnum<{
                    rect: "rect";
                    L: "L";
                    poly: "poly";
                }>;
            }, z.core.$strip>;
            mode: z.ZodEnum<{
                total: "total";
                "missing-side": "missing-side";
                design: "design";
            }>;
            perimeter: z.ZodOptional<z.ZodNumber>;
            area: z.ZodOptional<z.ZodNumber>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"perimeter-walk">;
        }, z.core.$strip>, z.ZodObject<{
            mode: z.ZodEnum<{
                "fill-outline": "fill-outline";
                "place-relative": "place-relative";
                "draw-on-grid": "draw-on-grid";
                "build-sticks": "build-sticks";
            }>;
            pieces: z.ZodOptional<z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                kind: z.ZodUnion<readonly [z.ZodEnum<{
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
                }>, z.ZodLiteral<"stick">, z.ZodLiteral<"corner">]>;
                count: z.ZodNumber;
            }, z.core.$strip>>>;
            outline: z.ZodOptional<z.ZodObject<{
                points: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            }, z.core.$strip>>;
            showOutlineLines: z.ZodBoolean;
            scene: z.ZodOptional<z.ZodObject<{
                anchors: z.ZodArray<z.ZodObject<{
                    id: z.ZodString;
                    sprite: z.ZodString;
                    at: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
                }, z.core.$strip>>;
            }, z.core.$strip>>;
            relation: z.ZodOptional<z.ZodObject<{
                word: z.ZodEnum<{
                    below: "below";
                    above: "above";
                    beside: "beside";
                    "next-to": "next-to";
                    "in-front-of": "in-front-of";
                    behind: "behind";
                    "left-of": "left-of";
                    "right-of": "right-of";
                }>;
                anchor: z.ZodString;
                item: z.ZodString;
            }, z.core.$strip>>;
            grid: z.ZodOptional<z.ZodObject<{
                cols: z.ZodNumber;
                rows: z.ZodNumber;
            }, z.core.$strip>>;
            require: z.ZodOptional<z.ZodObject<{
                sides: z.ZodOptional<z.ZodNumber>;
                rightAngles: z.ZodOptional<z.ZodNumber>;
                equalSides: z.ZodOptional<z.ZodBoolean>;
                kind: z.ZodOptional<z.ZodEnum<{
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
                }>>;
            }, z.core.$strip>>;
            rotationStep: z.ZodLiteral<60 | 30 | 45 | 90>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"shape-compose">;
        }, z.core.$strip>, z.ZodObject<{
            cards: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                card: z.ZodUnion<readonly [z.ZodObject<{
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
                }, z.core.$strip>, z.ZodDiscriminatedUnion<[z.ZodObject<{
                    kind: z.ZodLiteral<"number">;
                    value: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    kind: z.ZodLiteral<"object">;
                    sprite: z.ZodString;
                    props: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>;
                }, z.core.$strip>, z.ZodObject<{
                    kind: z.ZodLiteral<"coin">;
                    coin: z.ZodEnum<{
                        penny: "penny";
                        nickel: "nickel";
                        dime: "dime";
                        quarter: "quarter";
                    }>;
                }, z.core.$strip>, z.ZodObject<{
                    kind: z.ZodLiteral<"event">;
                    event: z.ZodString;
                    isPm: z.ZodOptional<z.ZodBoolean>;
                }, z.core.$strip>], "kind">]>;
            }, z.core.$strip>>;
            bins: z.ZodNullable<z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                rule: z.ZodType<import("./items").SortRule, unknown, z.core.$ZodTypeInternals<import("./items").SortRule, unknown>>;
            }, z.core.$strip>>>;
            mode: z.ZodEnum<{
                sort: "sort";
                "find-all": "find-all";
                "odd-one-out": "odd-one-out";
            }>;
            namesGiven: z.ZodOptional<z.ZodBoolean>;
            binPicturesGiven: z.ZodOptional<z.ZodBoolean>;
            bigCards: z.ZodOptional<z.ZodBoolean>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"shape-sort">;
        }, z.core.$strip>, z.ZodObject<{
            sequence: z.ZodArray<z.ZodNullable<z.ZodUnion<readonly [z.ZodObject<{
                sprite: z.ZodString;
                color: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>, z.ZodObject<{
                n: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                tiles: z.ZodNumber;
            }, z.core.$strip>]>>>;
            palette: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                sprite: z.ZodString;
                color: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>, z.ZodObject<{
                n: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                tiles: z.ZodNumber;
            }, z.core.$strip>]>>;
            mode: z.ZodEnum<{
                fill: "fill";
                table: "table";
                rule: "rule";
                extend: "extend";
                core: "core";
                translate: "translate";
            }>;
            kind: z.ZodEnum<{
                number: "number";
                function: "function";
                repeat: "repeat";
                grow: "grow";
            }>;
            table: z.ZodOptional<z.ZodObject<{
                inputs: z.ZodArray<z.ZodNumber>;
                outputs: z.ZodArray<z.ZodNullable<z.ZodNumber>>;
            }, z.core.$strip>>;
            translateTo: z.ZodOptional<z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                sprite: z.ZodString;
                color: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>, z.ZodObject<{
                n: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                tiles: z.ZodNumber;
            }, z.core.$strip>]>>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"pattern-extend">;
        }, z.core.$strip>, z.ZodObject<{
            left: z.ZodObject<{
                terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                    n: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    blank: z.ZodString;
                    of: z.ZodOptional<z.ZodString>;
                }, z.core.$strip>, z.ZodObject<{
                    letter: z.ZodString;
                }, z.core.$strip>, z.ZodObject<{
                    object: z.ZodString;
                    count: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    op: z.ZodEnum<{
                        "+": "+";
                        "-": "-";
                        "\u00D7": "×";
                    }>;
                }, z.core.$strip>]>>;
            }, z.core.$strip>;
            right: z.ZodObject<{
                terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                    n: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    blank: z.ZodString;
                    of: z.ZodOptional<z.ZodString>;
                }, z.core.$strip>, z.ZodObject<{
                    letter: z.ZodString;
                }, z.core.$strip>, z.ZodObject<{
                    object: z.ZodString;
                    count: z.ZodNumber;
                }, z.core.$strip>, z.ZodObject<{
                    op: z.ZodEnum<{
                        "+": "+";
                        "-": "-";
                        "\u00D7": "×";
                    }>;
                }, z.core.$strip>]>>;
            }, z.core.$strip>;
            mode: z.ZodEnum<{
                judge: "judge";
                "fill-blank": "fill-blank";
                "make-equal": "make-equal";
                "which-heavier": "which-heavier";
            }>;
            objectWeights: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
            showTilt: z.ZodBoolean;
            clue: z.ZodOptional<z.ZodObject<{
                left: z.ZodObject<{
                    terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                        n: z.ZodNumber;
                    }, z.core.$strip>, z.ZodObject<{
                        blank: z.ZodString;
                        of: z.ZodOptional<z.ZodString>;
                    }, z.core.$strip>, z.ZodObject<{
                        letter: z.ZodString;
                    }, z.core.$strip>, z.ZodObject<{
                        object: z.ZodString;
                        count: z.ZodNumber;
                    }, z.core.$strip>, z.ZodObject<{
                        op: z.ZodEnum<{
                            "+": "+";
                            "-": "-";
                            "\u00D7": "×";
                        }>;
                    }, z.core.$strip>]>>;
                }, z.core.$strip>;
                right: z.ZodObject<{
                    terms: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                        n: z.ZodNumber;
                    }, z.core.$strip>, z.ZodObject<{
                        blank: z.ZodString;
                        of: z.ZodOptional<z.ZodString>;
                    }, z.core.$strip>, z.ZodObject<{
                        letter: z.ZodString;
                    }, z.core.$strip>, z.ZodObject<{
                        object: z.ZodString;
                        count: z.ZodNumber;
                    }, z.core.$strip>, z.ZodObject<{
                        op: z.ZodEnum<{
                            "+": "+";
                            "-": "-";
                            "\u00D7": "×";
                        }>;
                    }, z.core.$strip>]>>;
                }, z.core.$strip>;
            }, z.core.$strip>>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"balance">;
        }, z.core.$strip>, z.ZodObject<{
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
            question: z.ZodObject<{
                type: z.ZodEnum<{
                    "how-many": "how-many";
                    total: "total";
                    difference: "difference";
                    most: "most";
                    least: "least";
                    "how-many-more-to": "how-many-more-to";
                    "two-step": "two-step";
                }>;
                categories: z.ZodArray<z.ZodString>;
                extra: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"bar-graph-read">;
        }, z.core.$strip>, z.ZodObject<{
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
            data: z.ZodObject<{
                kind: z.ZodEnum<{
                    objects: "objects";
                    tally: "tally";
                    table: "table";
                    measurements: "measurements";
                }>;
                values: z.ZodArray<z.ZodNumber>;
            }, z.core.$strip>;
            mode: z.ZodEnum<{
                tally: "tally";
                bars: "bars";
                pictures: "pictures";
                xs: "xs";
            }>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"bar-graph-build">;
        }, z.core.$strip>, z.ZodObject<{
            context: z.ZodString;
            scene: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
            lines: z.ZodArray<z.ZodObject<{
                key: z.ZodString;
                vars: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>;
            }, z.core.$strip>>;
            situation: z.ZodEnum<{
                money: "money";
                "two-step": "two-step";
                "add-to/result": "add-to/result";
                "add-to/change": "add-to/change";
                "add-to/start": "add-to/start";
                "take-from/result": "take-from/result";
                "take-from/change": "take-from/change";
                "take-from/start": "take-from/start";
                "put-together/total": "put-together/total";
                "put-together/addend": "put-together/addend";
                "put-together/both": "put-together/both";
                "compare/difference-more": "compare/difference-more";
                "compare/difference-fewer": "compare/difference-fewer";
                "compare/bigger-more": "compare/bigger-more";
                "compare/bigger-fewer": "compare/bigger-fewer";
                "compare/smaller-fewer": "compare/smaller-fewer";
                "compare/smaller-more": "compare/smaller-more";
                "equal-groups/product": "equal-groups/product";
                "equal-groups/size": "equal-groups/size";
                "equal-groups/groups": "equal-groups/groups";
                "array/product": "array/product";
                "array/side": "array/side";
                "measure/product": "measure/product";
                "measure/size": "measure/size";
                "area/product": "area/product";
                "area/side": "area/side";
                "time/elapsed": "time/elapsed";
            }>;
            steps: z.ZodLiteral<1 | 2>;
            workspace: z.ZodEnum<{
                "ten-frame": "ten-frame";
                "number-line": "number-line";
                "base-ten": "base-ten";
                "bar-model": "bar-model";
                none: "none";
                counters: "counters";
            }>;
            blanks: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                maxDigits: z.ZodNumber;
            }, z.core.$strip>>;
            unit: z.ZodOptional<z.ZodNullable<z.ZodEnum<{
                cents: "cents";
                dollars: "dollars";
                m: "m";
                min: "min";
                ft: "ft";
                in: "in";
                g: "g";
                kg: "kg";
                L: "L";
                cm: "cm";
                "sq-units": "sq-units";
            }>>>;
            showText: z.ZodBoolean;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"story-problem">;
        }, z.core.$strip>, z.ZodObject<{
            variant: z.ZodEnum<{
                "number-path": "number-path";
                "cage-sum": "cage-sum";
                "sum-triangle": "sum-triangle";
                "magic-square": "magic-square";
                "digit-cards": "digit-cards";
                clues: "clues";
                "missing-digit": "missing-digit";
                "coin-ways": "coin-ways";
                "shape-fill": "shape-fill";
                "rect-ways": "rect-ways";
                "all-ways": "all-ways";
            }>;
            rows: z.ZodNumber;
            cols: z.ZodNumber;
            cells: z.ZodArray<z.ZodObject<{
                r: z.ZodNumber;
                c: z.ZodNumber;
                given: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
                blank: z.ZodOptional<z.ZodBoolean>;
                cage: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>>;
            constraints: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
                kind: z.ZodLiteral<"cage-sum">;
                cage: z.ZodString;
                sum: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"row-unique">;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"col-unique">;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"line-sum">;
                cells: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
                sum: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"line-product">;
                cells: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
                product: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"column-arith">;
                op: z.ZodEnum<{
                    "+": "+";
                    "-": "-";
                }>;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"adjacent-step">;
                step: z.ZodNumber;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"equation">;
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
                kind: z.ZodLiteral<"clue">;
                say: z.ZodString;
                test: z.ZodString;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"use-each">;
                values: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
            }, z.core.$strip>], "kind">>;
            palette: z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
            uniqueSolution: z.ZodBoolean;
            places: z.ZodOptional<z.ZodBoolean>;
            theme: z.ZodOptional<z.ZodString>;
            format: z.ZodLiteral<"puzzle-grid">;
        }, z.core.$strip>], "format">;
        seed: z.ZodNumber;
        hints: z.ZodArray<z.ZodObject<{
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
        }, z.core.$strip>>;
        difficulty: z.ZodNumber;
    }, z.core.$strip>;
    attemptNo: z.ZodNumber;
    hintLevel: z.ZodNumber;
    tier: z.ZodEnum<{
        concrete: "concrete";
        pictorial: "pictorial";
        abstract: "abstract";
    }>;
}, z.core.$strip>], "kind">;
export type AiFeedbackLine = {
    mode: 'phrases';
    parts: ({
        id: string;
    } | {
        number: number;
    })[];
} | {
    mode: 'text';
    text: string;
};
export declare const aiFeedbackLineSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    mode: z.ZodLiteral<"phrases">;
    parts: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
        id: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        number: z.ZodNumber;
    }, z.core.$strip>]>>;
}, z.core.$strip>, z.ZodObject<{
    mode: z.ZodLiteral<"text">;
    text: z.ZodString;
}, z.core.$strip>], "mode">;
/** Provided by the app; wraps engine + logging + AI feedback (02 §5.6). Type only. */
export interface TaskRunner {
    current(): RunnerTask | null;
    submit(r: ResponseValue, meta: {
        latencyMs: number;
        trace?: InteractionEvent[];
    }): Promise<RunnerFeedback>;
    hint(): HintStep | null;
    next(): RunnerTask | null;
    progress(): {
        done: number;
        total: number;
        materialEarned: number;
    };
}
export interface RunnerFeedback extends CheckResult {
    say: {
        key?: NarrationKey;
        text?: string;
    };
    onAiFeedback(cb: (line: AiFeedbackLine) => void): void;
    retry: boolean;
}
//# sourceMappingURL=runner.d.ts.map