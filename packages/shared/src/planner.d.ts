import { z } from 'zod';
import type { Recipe } from './basics';
import type { AttemptPayload } from './events';
import type { DecorId, MisconceptionId, ResidentId, SkillId, TemplateId, WorkshopId } from './ids';
import type { CheckResult, NarrationKey, Tier } from './items';
import type { LearnerState, SkillGraph, WorkshopCapability } from './learner';
import type { ChildContext } from './profiles';
import type { IslandState } from './projections';
export interface PlannedTask {
    skillId: SkillId;
    templateId: TemplateId;
    seed: number;
    context: AttemptPayload['context'];
    mode: 'lesson' | 'item';
}
export declare const plannedTaskSchema: z.ZodObject<{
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
export interface PlannedRequest {
    id: string;
    residentId: ResidentId;
    workshopId: WorkshopId;
    tasks: PlannedTask[];
    reward: {
        materials: Recipe;
        decor?: DecorId[];
        unlocks?: string[];
    };
    narration: NarrationKey;
    vars: Record<string, string | number>;
}
export declare const plannedRequestSchema: z.ZodObject<{
    id: z.ZodString;
    residentId: z.ZodString;
    workshopId: z.ZodString;
    tasks: z.ZodArray<z.ZodObject<{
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
    }, z.core.$strip>>;
    reward: z.ZodObject<{
        materials: z.ZodRecord<z.ZodString & z.core.$partial, z.ZodNumber>;
        decor: z.ZodOptional<z.ZodArray<z.ZodString>>;
        unlocks: z.ZodOptional<z.ZodArray<z.ZodString>>;
    }, z.core.$strip>;
    narration: z.ZodString;
    vars: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>;
}, z.core.$strip>;
export interface SessionPlan {
    requests: PlannedRequest[];
    warmup: PlannedTask;
    windDownAtMs: number;
}
export declare const sessionPlanSchema: z.ZodObject<{
    requests: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        residentId: z.ZodString;
        workshopId: z.ZodString;
        tasks: z.ZodArray<z.ZodObject<{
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
        }, z.core.$strip>>;
        reward: z.ZodObject<{
            materials: z.ZodRecord<z.ZodString & z.core.$partial, z.ZodNumber>;
            decor: z.ZodOptional<z.ZodArray<z.ZodString>>;
            unlocks: z.ZodOptional<z.ZodArray<z.ZodString>>;
        }, z.core.$strip>;
        narration: z.ZodString;
        vars: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>;
    }, z.core.$strip>>;
    warmup: z.ZodObject<{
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
    windDownAtMs: z.ZodNumber;
}, z.core.$strip>;
/** The `planSession` argument (02 §5.4). */
export interface PlanSessionInput {
    child: ChildContext;
    state: LearnerState;
    graph: SkillGraph;
    now: number;
    minutes: number;
    workshopsAvailable: WorkshopCapability[];
    island: IslandState;
}
export declare const planSessionInputSchema: z.ZodObject<{
    child: z.ZodObject<{
        childId: z.ZodString;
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
        ageBand: z.ZodEnum<{
            "5-6": "5-6";
            "7-8": "7-8";
            "9-10": "9-10";
            "11-12": "11-12";
            "13-14": "13-14";
        }>;
        advanced: z.ZodBoolean;
        isK: z.ZodBoolean;
        settings: z.ZodObject<{
            sessionMinutes: z.ZodNumber;
            dailyCapMinutes: z.ZodNullable<z.ZodNumber>;
            quietHours: z.ZodNullable<z.ZodObject<{
                start: z.ZodString;
                end: z.ZodString;
            }, z.core.$strip>>;
            timedChallenges: z.ZodBoolean;
            captions: z.ZodBoolean;
            tapOnly: z.ZodBoolean;
            snapRadiusPx: z.ZodNumber;
            speakOnTap: z.ZodBoolean;
            weeklyGoal: z.ZodNumber;
        }, z.core.$strip>;
    }, z.core.$strip>;
    state: z.ZodObject<{
        modelId: z.ZodString;
        childId: z.ZodString;
        thetaG: z.ZodNumber;
        nTotal: z.ZodNumber;
        skills: z.ZodRecord<z.ZodString, z.ZodObject<{
            theta: z.ZodNumber;
            n: z.ZodNumber;
            recent: z.ZodArray<z.ZodObject<{
                ts: z.ZodNumber;
                sessionId: z.ZodString;
                correct: z.ZodBoolean;
                hinted: z.ZodBoolean;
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
                representation: z.ZodEnum<{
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
                latencyMs: z.ZodNumber;
                context: z.ZodEnum<{
                    placement: "placement";
                    lesson: "lesson";
                    practice: "practice";
                    review: "review";
                    warmup: "warmup";
                    challenge: "challenge";
                    "transfer-probe": "transfer-probe";
                }>;
            }, z.core.$strip>>;
            assumed: z.ZodBoolean;
            override: z.ZodNullable<z.ZodEnum<{
                mastered: "mastered";
                reset: "reset";
            }>>;
            practicedAt: z.ZodNullable<z.ZodNumber>;
            fluentAt: z.ZodNullable<z.ZodNumber>;
            masteredAt: z.ZodNullable<z.ZodNumber>;
            memory: z.ZodNullable<z.ZodObject<{
                intervalDays: z.ZodNumber;
                lastReviewTs: z.ZodNumber;
                dueTs: z.ZodNumber;
                reps: z.ZodNumber;
                reviewsPassed: z.ZodArray<z.ZodNumber>;
                consecutiveFails: z.ZodNumber;
            }, z.core.$strip>>;
            atRiskDueTs: z.ZodNullable<z.ZodNumber>;
            misconceptionHits: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                ts: z.ZodNumber;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
        successOffset: z.ZodNumber;
        recentFirstTry: z.ZodArray<z.ZodBoolean>;
        placement: z.ZodObject<{
            prior: z.ZodNullable<z.ZodObject<{
                p: z.ZodRecord<z.ZodString, z.ZodNumber>;
                assumed: z.ZodArray<z.ZodString>;
            }, z.core.$strip>>;
            strandsPlaced: z.ZodArray<z.ZodEnum<{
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
            }>>;
            inProgress: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>;
        sessionsSeen: z.ZodNumber;
    }, z.core.$strip>;
    graph: z.ZodObject<{
        contentVersion: z.ZodString;
        skills: z.ZodRecord<z.ZodString, z.ZodObject<{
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
        }, z.core.$strip>>;
        templates: z.ZodRecord<z.ZodString, z.ZodObject<{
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
        }, z.core.$strip>>;
        nodes: z.ZodArray<z.ZodString>;
        prereqs: z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString>>;
        dependents: z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString>>;
        encompasses: z.ZodRecord<z.ZodString, z.ZodRecord<z.ZodString, z.ZodNumber>>;
        depth: z.ZodRecord<z.ZodString, z.ZodNumber>;
        descendants2: z.ZodRecord<z.ZodString, z.ZodNumber>;
        roots: z.ZodArray<z.ZodString>;
        gateways: z.ZodArray<z.ZodString>;
        templateStats: z.ZodRecord<z.ZodString, z.ZodObject<{
            min: z.ZodNumber;
            p10: z.ZodNumber;
            median: z.ZodNumber;
            p90: z.ZodNumber;
            max: z.ZodNumber;
            distinct: z.ZodNumber;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    now: z.ZodNumber;
    minutes: z.ZodNumber;
    workshopsAvailable: z.ZodArray<z.ZodObject<{
        workshopId: z.ZodString;
        formats: z.ZodArray<z.ZodEnum<{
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
        }>>;
        strands: z.ZodArray<z.ZodEnum<{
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
        }>>;
        available: z.ZodBoolean;
        residents: z.ZodArray<z.ZodString>;
        produces: z.ZodArray<z.ZodString>;
    }, z.core.$strip>>;
    island: z.ZodObject<{
        name: z.ZodNullable<z.ZodString>;
        ringsUnlocked: z.ZodNumber;
        roadLength: z.ZodNumber;
        buildings: z.ZodRecord<z.ZodString, z.ZodObject<{
            buildingId: z.ZodString;
            plot: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            level: z.ZodLiteral<1 | 2 | 3>;
            placedBy: z.ZodNullable<z.ZodString>;
            ts: z.ZodNumber;
        }, z.core.$strip>>;
        decor: z.ZodRecord<z.ZodString, z.ZodObject<{
            decorId: z.ZodString;
            pos: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            placedBy: z.ZodNullable<z.ZodString>;
            ts: z.ZodNumber;
        }, z.core.$strip>>;
        residents: z.ZodRecord<z.ZodString, z.ZodObject<{
            arrivedTs: z.ZodNumber;
            homeInstanceId: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
        projects: z.ZodRecord<z.ZodString, z.ZodObject<{
            contributed: z.ZodRecord<z.ZodString & z.core.$partial, z.ZodNumber>;
            byChild: z.ZodRecord<z.ZodString, z.ZodNumber>;
        }, z.core.$strip>>;
        festival: z.ZodObject<{
            active: z.ZodNullable<z.ZodObject<{
                festivalId: z.ZodString;
                startedTs: z.ZodNumber;
            }, z.core.$strip>>;
            completed: z.ZodNumber;
            daysOfPlaySinceLast: z.ZodNumber;
        }, z.core.$strip>;
        giftsPending: z.ZodArray<z.ZodString>;
        milestones: z.ZodRecord<z.ZodString, z.ZodObject<{
            label: z.ZodString;
            trigger: z.ZodType<import("./gamedata").UnlockRule, unknown, z.core.$ZodTypeInternals<import("./gamedata").UnlockRule, unknown>>;
            reachedTs: z.ZodNullable<z.ZodNumber>;
        }, z.core.$strip>>;
    }, z.core.$strip>;
}, z.core.$strip>;
export interface AdaptInput {
    state: LearnerState;
    graph: SkillGraph;
    child: ChildContext;
    now: number;
    request: PlannedRequest;
    doneTaskIds: number[];
    last: {
        task: PlannedTask;
        result: CheckResult;
        attemptNo: number;
        hintsUsed: number;
        latencyMs: number;
    };
    signals: {
        wrongInLast4: number;
        rapidWrongTaps: number;
        longIdles: number;
    };
    tierOverrides: Partial<Record<SkillId, Tier>>;
    elapsedMs: number;
    budgetMs: number;
}
export declare const adaptInputSchema: z.ZodObject<{
    state: z.ZodObject<{
        modelId: z.ZodString;
        childId: z.ZodString;
        thetaG: z.ZodNumber;
        nTotal: z.ZodNumber;
        skills: z.ZodRecord<z.ZodString, z.ZodObject<{
            theta: z.ZodNumber;
            n: z.ZodNumber;
            recent: z.ZodArray<z.ZodObject<{
                ts: z.ZodNumber;
                sessionId: z.ZodString;
                correct: z.ZodBoolean;
                hinted: z.ZodBoolean;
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
                representation: z.ZodEnum<{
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
                latencyMs: z.ZodNumber;
                context: z.ZodEnum<{
                    placement: "placement";
                    lesson: "lesson";
                    practice: "practice";
                    review: "review";
                    warmup: "warmup";
                    challenge: "challenge";
                    "transfer-probe": "transfer-probe";
                }>;
            }, z.core.$strip>>;
            assumed: z.ZodBoolean;
            override: z.ZodNullable<z.ZodEnum<{
                mastered: "mastered";
                reset: "reset";
            }>>;
            practicedAt: z.ZodNullable<z.ZodNumber>;
            fluentAt: z.ZodNullable<z.ZodNumber>;
            masteredAt: z.ZodNullable<z.ZodNumber>;
            memory: z.ZodNullable<z.ZodObject<{
                intervalDays: z.ZodNumber;
                lastReviewTs: z.ZodNumber;
                dueTs: z.ZodNumber;
                reps: z.ZodNumber;
                reviewsPassed: z.ZodArray<z.ZodNumber>;
                consecutiveFails: z.ZodNumber;
            }, z.core.$strip>>;
            atRiskDueTs: z.ZodNullable<z.ZodNumber>;
            misconceptionHits: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                ts: z.ZodNumber;
            }, z.core.$strip>>;
        }, z.core.$strip>>;
        successOffset: z.ZodNumber;
        recentFirstTry: z.ZodArray<z.ZodBoolean>;
        placement: z.ZodObject<{
            prior: z.ZodNullable<z.ZodObject<{
                p: z.ZodRecord<z.ZodString, z.ZodNumber>;
                assumed: z.ZodArray<z.ZodString>;
            }, z.core.$strip>>;
            strandsPlaced: z.ZodArray<z.ZodEnum<{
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
            }>>;
            inProgress: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>;
        sessionsSeen: z.ZodNumber;
    }, z.core.$strip>;
    graph: z.ZodObject<{
        contentVersion: z.ZodString;
        skills: z.ZodRecord<z.ZodString, z.ZodObject<{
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
        }, z.core.$strip>>;
        templates: z.ZodRecord<z.ZodString, z.ZodObject<{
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
        }, z.core.$strip>>;
        nodes: z.ZodArray<z.ZodString>;
        prereqs: z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString>>;
        dependents: z.ZodRecord<z.ZodString, z.ZodArray<z.ZodString>>;
        encompasses: z.ZodRecord<z.ZodString, z.ZodRecord<z.ZodString, z.ZodNumber>>;
        depth: z.ZodRecord<z.ZodString, z.ZodNumber>;
        descendants2: z.ZodRecord<z.ZodString, z.ZodNumber>;
        roots: z.ZodArray<z.ZodString>;
        gateways: z.ZodArray<z.ZodString>;
        templateStats: z.ZodRecord<z.ZodString, z.ZodObject<{
            min: z.ZodNumber;
            p10: z.ZodNumber;
            median: z.ZodNumber;
            p90: z.ZodNumber;
            max: z.ZodNumber;
            distinct: z.ZodNumber;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    child: z.ZodObject<{
        childId: z.ZodString;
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
        ageBand: z.ZodEnum<{
            "5-6": "5-6";
            "7-8": "7-8";
            "9-10": "9-10";
            "11-12": "11-12";
            "13-14": "13-14";
        }>;
        advanced: z.ZodBoolean;
        isK: z.ZodBoolean;
        settings: z.ZodObject<{
            sessionMinutes: z.ZodNumber;
            dailyCapMinutes: z.ZodNullable<z.ZodNumber>;
            quietHours: z.ZodNullable<z.ZodObject<{
                start: z.ZodString;
                end: z.ZodString;
            }, z.core.$strip>>;
            timedChallenges: z.ZodBoolean;
            captions: z.ZodBoolean;
            tapOnly: z.ZodBoolean;
            snapRadiusPx: z.ZodNumber;
            speakOnTap: z.ZodBoolean;
            weeklyGoal: z.ZodNumber;
        }, z.core.$strip>;
    }, z.core.$strip>;
    now: z.ZodNumber;
    request: z.ZodObject<{
        id: z.ZodString;
        residentId: z.ZodString;
        workshopId: z.ZodString;
        tasks: z.ZodArray<z.ZodObject<{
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
        }, z.core.$strip>>;
        reward: z.ZodObject<{
            materials: z.ZodRecord<z.ZodString & z.core.$partial, z.ZodNumber>;
            decor: z.ZodOptional<z.ZodArray<z.ZodString>>;
            unlocks: z.ZodOptional<z.ZodArray<z.ZodString>>;
        }, z.core.$strip>;
        narration: z.ZodString;
        vars: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>;
    }, z.core.$strip>;
    doneTaskIds: z.ZodArray<z.ZodNumber>;
    last: z.ZodObject<{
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
        result: z.ZodObject<{
            correct: z.ZodBoolean;
            partialCredit: z.ZodNumber;
            misconceptionIds: z.ZodArray<z.ZodString>;
            feedback: z.ZodString;
            closeness: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>;
        attemptNo: z.ZodNumber;
        hintsUsed: z.ZodNumber;
        latencyMs: z.ZodNumber;
    }, z.core.$strip>;
    signals: z.ZodObject<{
        wrongInLast4: z.ZodNumber;
        rapidWrongTaps: z.ZodNumber;
        longIdles: z.ZodNumber;
    }, z.core.$strip>;
    tierOverrides: z.ZodRecord<z.ZodString & z.core.$partial, z.ZodEnum<{
        concrete: "concrete";
        pictorial: "pictorial";
        abstract: "abstract";
    }>>;
    elapsedMs: z.ZodNumber;
    budgetMs: z.ZodNumber;
}, z.core.$strip>;
/** The decision proper (02 §5.8 `AdaptDecision` union). */
export type AdaptAction = {
    action: 'retry';
    hintLevel: 1 | 2 | 3 | 4;
} | {
    action: 'show-solution';
} | {
    action: 'continue';
    tierOverrides?: Partial<Record<SkillId, Tier>>;
    insert?: PlannedTask[];
} | {
    action: 'confidence-then-offer-break';
    insert: PlannedTask[];
} | {
    action: 'end-request';
    reason: 'frustration' | 'wind-down' | 'complete';
};
/** Side effects that may accompany any decision (02 §5.8 comment under AdaptDecision). */
export interface AdaptSideEffects {
    /** Next request becomes the remediation lesson. */
    queueRemediation?: {
        skillId: SkillId;
        misconceptionId: MisconceptionId;
    };
}
export type AdaptDecision = AdaptAction & AdaptSideEffects;
export declare const adaptActionSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    action: z.ZodLiteral<"retry">;
    hintLevel: z.ZodLiteral<1 | 2 | 3 | 4>;
}, z.core.$strip>, z.ZodObject<{
    action: z.ZodLiteral<"show-solution">;
}, z.core.$strip>, z.ZodObject<{
    action: z.ZodLiteral<"continue">;
    tierOverrides: z.ZodOptional<z.ZodRecord<z.ZodString & z.core.$partial, z.ZodEnum<{
        concrete: "concrete";
        pictorial: "pictorial";
        abstract: "abstract";
    }>>>;
    insert: z.ZodOptional<z.ZodArray<z.ZodObject<{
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
    }, z.core.$strip>>>;
}, z.core.$strip>, z.ZodObject<{
    action: z.ZodLiteral<"confidence-then-offer-break">;
    insert: z.ZodArray<z.ZodObject<{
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
    }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
    action: z.ZodLiteral<"end-request">;
    reason: z.ZodEnum<{
        "wind-down": "wind-down";
        frustration: "frustration";
        complete: "complete";
    }>;
}, z.core.$strip>], "action">;
export declare const adaptSideEffectsSchema: z.ZodObject<{
    queueRemediation: z.ZodOptional<z.ZodObject<{
        skillId: z.ZodString;
        misconceptionId: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>;
export declare const adaptDecisionSchema: z.ZodIntersection<z.ZodDiscriminatedUnion<[z.ZodObject<{
    action: z.ZodLiteral<"retry">;
    hintLevel: z.ZodLiteral<1 | 2 | 3 | 4>;
}, z.core.$strip>, z.ZodObject<{
    action: z.ZodLiteral<"show-solution">;
}, z.core.$strip>, z.ZodObject<{
    action: z.ZodLiteral<"continue">;
    tierOverrides: z.ZodOptional<z.ZodRecord<z.ZodString & z.core.$partial, z.ZodEnum<{
        concrete: "concrete";
        pictorial: "pictorial";
        abstract: "abstract";
    }>>>;
    insert: z.ZodOptional<z.ZodArray<z.ZodObject<{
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
    }, z.core.$strip>>>;
}, z.core.$strip>, z.ZodObject<{
    action: z.ZodLiteral<"confidence-then-offer-break">;
    insert: z.ZodArray<z.ZodObject<{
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
    }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
    action: z.ZodLiteral<"end-request">;
    reason: z.ZodEnum<{
        "wind-down": "wind-down";
        frustration: "frustration";
        complete: "complete";
    }>;
}, z.core.$strip>], "action">, z.ZodObject<{
    queueRemediation: z.ZodOptional<z.ZodObject<{
        skillId: z.ZodString;
        misconceptionId: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>>;
export type PlanSessionFn = (input: PlanSessionInput) => SessionPlan;
/** d* incl. the rolling offset (04 §2.4); difficulty is chosen at presentation time. */
export type TargetDifficultyFn = (state: LearnerState, skill: SkillId, context: AttemptPayload['context'], child: ChildContext) => number;
export type AdaptNextFn = (input: AdaptInput) => AdaptDecision;
//# sourceMappingURL=planner.d.ts.map