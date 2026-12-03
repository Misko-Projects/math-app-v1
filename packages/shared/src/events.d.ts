import { z } from 'zod';
import type { AvatarSpec } from './avatar';
import type { LessonPhase, Plot, Recipe } from './basics';
import type { UnlockRule } from './gamedata';
import type { BuildingId, ChildId, DecorId, DeviceId, EventId, FamilyId, MisconceptionId, ResidentId, SkillId, TemplateId, WorkshopId } from './ids';
import type { ItemFormat, Representation, ResponseValue } from './items';
import type { StrandId } from './strands';
export type EventType = 'session.started' | 'session.ended' | 'attempt' | 'hint.used' | 'lesson.step' | 'placement.probe' | 'placement.completed' | 'skill.override' | 'request.accepted' | 'request.completed' | 'material.produced' | 'material.spent' | 'building.placed' | 'building.upgraded' | 'decor.placed' | 'decor.moved' | 'decor.removed' | 'island.named' | 'road.extended' | 'resident.arrived' | 'collection.unlocked' | 'festival.started' | 'festival.completed' | 'gift.left' | 'gift.opened' | 'milestone.defined' | 'milestone.reached' | 'goal.progress' | 'avatar.updated' | 'ai.feedback.shown' | 'child.deleted';
/** Every EventType, in spec order. */
export declare const EVENT_TYPES: readonly ["session.started", "session.ended", "attempt", "hint.used", "lesson.step", "placement.probe", "placement.completed", "skill.override", "request.accepted", "request.completed", "material.produced", "material.spent", "building.placed", "building.upgraded", "decor.placed", "decor.moved", "decor.removed", "island.named", "road.extended", "resident.arrived", "collection.unlocked", "festival.started", "festival.completed", "gift.left", "gift.opened", "milestone.defined", "milestone.reached", "goal.progress", "avatar.updated", "ai.feedback.shown", "child.deleted"];
export declare const eventTypeSchema: z.ZodEnum<{
    "session.started": "session.started";
    "session.ended": "session.ended";
    attempt: "attempt";
    "hint.used": "hint.used";
    "lesson.step": "lesson.step";
    "placement.probe": "placement.probe";
    "placement.completed": "placement.completed";
    "skill.override": "skill.override";
    "request.accepted": "request.accepted";
    "request.completed": "request.completed";
    "material.produced": "material.produced";
    "material.spent": "material.spent";
    "building.placed": "building.placed";
    "building.upgraded": "building.upgraded";
    "decor.placed": "decor.placed";
    "decor.moved": "decor.moved";
    "decor.removed": "decor.removed";
    "island.named": "island.named";
    "road.extended": "road.extended";
    "resident.arrived": "resident.arrived";
    "collection.unlocked": "collection.unlocked";
    "festival.started": "festival.started";
    "festival.completed": "festival.completed";
    "gift.left": "gift.left";
    "gift.opened": "gift.opened";
    "milestone.defined": "milestone.defined";
    "milestone.reached": "milestone.reached";
    "goal.progress": "goal.progress";
    "avatar.updated": "avatar.updated";
    "ai.feedback.shown": "ai.feedback.shown";
    "child.deleted": "child.deleted";
}>;
export declare function isKnownEventType(type: string): type is EventType;
/** Server-side cap per event payload (08 §4); not enforced by the schemas. */
export declare const MAX_EVENT_PAYLOAD_BYTES = 8192;
export type AttemptContext = AttemptPayload['context'];
export declare const ATTEMPT_CONTEXTS: readonly ["lesson", "practice", "review", "warmup", "placement", "challenge", "transfer-probe"];
export declare const attemptContextSchema: z.ZodEnum<{
    placement: "placement";
    lesson: "lesson";
    practice: "practice";
    review: "review";
    warmup: "warmup";
    challenge: "challenge";
    "transfer-probe": "transfer-probe";
}>;
export interface AttemptPayload {
    sessionId: string;
    skillId: SkillId;
    templateId: TemplateId;
    seed: number;
    params: Record<string, number | string | boolean>;
    format: ItemFormat;
    tier: 'concrete' | 'pictorial' | 'abstract';
    representation: Representation;
    response: ResponseValue;
    correct: boolean;
    partialCredit: number;
    latencyMs: number;
    hintsUsed: number;
    attemptNo: number;
    misconceptionIds: MisconceptionId[];
    context: 'lesson' | 'practice' | 'review' | 'warmup' | 'placement' | 'challenge' | 'transfer-probe';
    workshopId: WorkshopId | null;
}
export declare const attemptPayloadSchema: z.ZodObject<{
    sessionId: z.ZodString;
    skillId: z.ZodString;
    templateId: z.ZodString;
    seed: z.ZodNumber;
    params: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>;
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
    correct: z.ZodBoolean;
    partialCredit: z.ZodNumber;
    latencyMs: z.ZodNumber;
    hintsUsed: z.ZodNumber;
    attemptNo: z.ZodNumber;
    misconceptionIds: z.ZodArray<z.ZodString>;
    context: z.ZodEnum<{
        placement: "placement";
        lesson: "lesson";
        practice: "practice";
        review: "review";
        warmup: "warmup";
        challenge: "challenge";
        "transfer-probe": "transfer-probe";
    }>;
    workshopId: z.ZodNullable<z.ZodString>;
}, z.core.$strip>;
export interface EventPayloads {
    'session.started': {
        sessionId: string;
        budgetMinutes: number;
        trigger: 'child' | 'parent';
    };
    'session.ended': {
        sessionId: string;
        reason: 'wind-down' | 'child-exit' | 'abandoned' | 'daily-cap' | 'quiet-hours';
        activeMs: number;
        mathMs: number;
        items: number;
    };
    attempt: AttemptPayload;
    'hint.used': {
        sessionId: string;
        skillId: SkillId;
        templateId: TemplateId;
        seed: number;
        level: 1 | 2 | 3 | 4 | 5;
    };
    'lesson.step': {
        sessionId: string;
        skillId: SkillId;
        templateId: TemplateId;
        phase: LessonPhase;
        example: number;
        step: number;
        actor: 'demo' | 'child';
        outcome: 'done' | 'demo-corrected' | 'skipped';
    };
    'placement.probe': {
        placementId: string;
        strand: StrandId | null;
        skillId: SkillId;
        templateId: TemplateId;
        seed: number;
        correct: boolean;
        skipped: boolean;
        latencyMs: number;
        posterior: number;
    };
    'placement.completed': {
        placementId: string;
        strand: StrandId | null;
        posterior: Record<SkillId, number>;
        assumed: SkillId[];
        items: number;
        reason: 'converged' | 'budget' | 'frustration';
    };
    'skill.override': {
        skillId: SkillId;
        to: 'mastered' | 'reset';
    };
    'request.accepted': {
        sessionId: string;
        requestId: string;
        residentId: ResidentId;
        workshopId: WorkshopId;
        taskCount: number;
    };
    'request.completed': {
        sessionId: string;
        requestId: string;
        workshopId: WorkshopId;
        items: number;
        firstTryCorrect: number;
        endedEarly: boolean;
    };
    'material.produced': {
        sessionId: string | null;
        requestId: string | null;
        workshopId: WorkshopId | null;
        materials: Recipe;
    };
    'material.spent': {
        materials: Recipe;
        purpose: {
            kind: 'build' | 'upgrade' | 'project' | 'decor';
            ref: string;
        };
    };
    'building.placed': {
        instanceId: string;
        buildingId: BuildingId;
        plot: Plot;
    };
    'building.upgraded': {
        instanceId: string;
        level: 2 | 3;
    };
    'decor.placed': {
        instanceId: string;
        decorId: DecorId;
        pos: Plot;
    };
    'decor.moved': {
        instanceId: string;
        pos: Plot;
    };
    'decor.removed': {
        instanceId: string;
    };
    'island.named': {
        name: string;
    };
    'road.extended': {
        to: number;
    };
    'resident.arrived': {
        residentId: ResidentId;
        homeInstanceId: string | null;
        via: 'start' | 'home' | 'ferry';
    };
    'collection.unlocked': {
        kind: 'resident' | 'decor' | 'outfit' | 'badge';
        id: string;
    };
    'festival.started': {
        festivalId: string;
        kind: 'festival' | 'storm-watch';
    };
    'festival.completed': {
        festivalId: string;
        rewardDecor: DecorId[];
    };
    'gift.left': {
        giftId: string;
        toChildId: ChildId | null;
        decorId: DecorId | null;
        message: string | null;
    };
    'gift.opened': {
        giftId: string;
    };
    'milestone.defined': {
        milestoneId: string;
        label: string;
        trigger: UnlockRule;
    };
    'milestone.reached': {
        milestoneId: string;
    };
    'goal.progress': {
        weekStart: string;
        delta: 1;
        requestId: string;
    };
    'avatar.updated': {
        avatar: AvatarSpec;
        source: 'creator' | 'photo-suggestion';
    };
    'ai.feedback.shown': {
        attemptEventId: EventId;
        mode: 'phrases' | 'text';
        textHash: string;
        aiMisconceptionId: MisconceptionId | null;
        confidence: number;
    };
    'child.deleted': {
        childId: ChildId;
    };
}
/** Payload schemas, one per EventType. `z.object` everywhere: unknown payload fields are stripped (02 §4.2). */
export declare const eventSchemas: {
    readonly 'session.started': z.ZodObject<{
        sessionId: z.ZodString;
        budgetMinutes: z.ZodNumber;
        trigger: z.ZodEnum<{
            child: "child";
            parent: "parent";
        }>;
    }, z.core.$strip>;
    readonly 'session.ended': z.ZodObject<{
        sessionId: z.ZodString;
        reason: z.ZodEnum<{
            "wind-down": "wind-down";
            "child-exit": "child-exit";
            abandoned: "abandoned";
            "daily-cap": "daily-cap";
            "quiet-hours": "quiet-hours";
        }>;
        activeMs: z.ZodNumber;
        mathMs: z.ZodNumber;
        items: z.ZodNumber;
    }, z.core.$strip>;
    readonly attempt: z.ZodObject<{
        sessionId: z.ZodString;
        skillId: z.ZodString;
        templateId: z.ZodString;
        seed: z.ZodNumber;
        params: z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean]>>;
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
        correct: z.ZodBoolean;
        partialCredit: z.ZodNumber;
        latencyMs: z.ZodNumber;
        hintsUsed: z.ZodNumber;
        attemptNo: z.ZodNumber;
        misconceptionIds: z.ZodArray<z.ZodString>;
        context: z.ZodEnum<{
            placement: "placement";
            lesson: "lesson";
            practice: "practice";
            review: "review";
            warmup: "warmup";
            challenge: "challenge";
            "transfer-probe": "transfer-probe";
        }>;
        workshopId: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>;
    readonly 'hint.used': z.ZodObject<{
        sessionId: z.ZodString;
        skillId: z.ZodString;
        templateId: z.ZodString;
        seed: z.ZodNumber;
        level: z.ZodLiteral<1 | 2 | 3 | 4 | 5>;
    }, z.core.$strip>;
    readonly 'lesson.step': z.ZodObject<{
        sessionId: z.ZodString;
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
        actor: z.ZodEnum<{
            demo: "demo";
            child: "child";
        }>;
        outcome: z.ZodEnum<{
            done: "done";
            "demo-corrected": "demo-corrected";
            skipped: "skipped";
        }>;
    }, z.core.$strip>;
    readonly 'placement.probe': z.ZodObject<{
        placementId: z.ZodString;
        strand: z.ZodNullable<z.ZodEnum<{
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
        skillId: z.ZodString;
        templateId: z.ZodString;
        seed: z.ZodNumber;
        correct: z.ZodBoolean;
        skipped: z.ZodBoolean;
        latencyMs: z.ZodNumber;
        posterior: z.ZodNumber;
    }, z.core.$strip>;
    readonly 'placement.completed': z.ZodObject<{
        placementId: z.ZodString;
        strand: z.ZodNullable<z.ZodEnum<{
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
        posterior: z.ZodRecord<z.ZodString, z.ZodNumber>;
        assumed: z.ZodArray<z.ZodString>;
        items: z.ZodNumber;
        reason: z.ZodEnum<{
            converged: "converged";
            budget: "budget";
            frustration: "frustration";
        }>;
    }, z.core.$strip>;
    readonly 'skill.override': z.ZodObject<{
        skillId: z.ZodString;
        to: z.ZodEnum<{
            mastered: "mastered";
            reset: "reset";
        }>;
    }, z.core.$strip>;
    readonly 'request.accepted': z.ZodObject<{
        sessionId: z.ZodString;
        requestId: z.ZodString;
        residentId: z.ZodString;
        workshopId: z.ZodString;
        taskCount: z.ZodNumber;
    }, z.core.$strip>;
    readonly 'request.completed': z.ZodObject<{
        sessionId: z.ZodString;
        requestId: z.ZodString;
        workshopId: z.ZodString;
        items: z.ZodNumber;
        firstTryCorrect: z.ZodNumber;
        endedEarly: z.ZodBoolean;
    }, z.core.$strip>;
    readonly 'material.produced': z.ZodObject<{
        sessionId: z.ZodNullable<z.ZodString>;
        requestId: z.ZodNullable<z.ZodString>;
        workshopId: z.ZodNullable<z.ZodString>;
        materials: z.ZodRecord<z.ZodString & z.core.$partial, z.ZodNumber>;
    }, z.core.$strip>;
    readonly 'material.spent': z.ZodObject<{
        materials: z.ZodRecord<z.ZodString & z.core.$partial, z.ZodNumber>;
        purpose: z.ZodObject<{
            kind: z.ZodEnum<{
                build: "build";
                project: "project";
                decor: "decor";
                upgrade: "upgrade";
            }>;
            ref: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
    readonly 'building.placed': z.ZodObject<{
        instanceId: z.ZodString;
        buildingId: z.ZodString;
        plot: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
    }, z.core.$strip>;
    readonly 'building.upgraded': z.ZodObject<{
        instanceId: z.ZodString;
        level: z.ZodLiteral<2 | 3>;
    }, z.core.$strip>;
    readonly 'decor.placed': z.ZodObject<{
        instanceId: z.ZodString;
        decorId: z.ZodString;
        pos: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
    }, z.core.$strip>;
    readonly 'decor.moved': z.ZodObject<{
        instanceId: z.ZodString;
        pos: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
    }, z.core.$strip>;
    readonly 'decor.removed': z.ZodObject<{
        instanceId: z.ZodString;
    }, z.core.$strip>;
    readonly 'island.named': z.ZodObject<{
        name: z.ZodString;
    }, z.core.$strip>;
    readonly 'road.extended': z.ZodObject<{
        to: z.ZodNumber;
    }, z.core.$strip>;
    readonly 'resident.arrived': z.ZodObject<{
        residentId: z.ZodString;
        homeInstanceId: z.ZodNullable<z.ZodString>;
        via: z.ZodEnum<{
            start: "start";
            home: "home";
            ferry: "ferry";
        }>;
    }, z.core.$strip>;
    readonly 'collection.unlocked': z.ZodObject<{
        kind: z.ZodEnum<{
            decor: "decor";
            resident: "resident";
            outfit: "outfit";
            badge: "badge";
        }>;
        id: z.ZodString;
    }, z.core.$strip>;
    readonly 'festival.started': z.ZodObject<{
        festivalId: z.ZodString;
        kind: z.ZodEnum<{
            festival: "festival";
            "storm-watch": "storm-watch";
        }>;
    }, z.core.$strip>;
    readonly 'festival.completed': z.ZodObject<{
        festivalId: z.ZodString;
        rewardDecor: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    readonly 'gift.left': z.ZodObject<{
        giftId: z.ZodString;
        toChildId: z.ZodNullable<z.ZodString>;
        decorId: z.ZodNullable<z.ZodString>;
        message: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>;
    readonly 'gift.opened': z.ZodObject<{
        giftId: z.ZodString;
    }, z.core.$strip>;
    readonly 'milestone.defined': z.ZodObject<{
        milestoneId: z.ZodString;
        label: z.ZodString;
        trigger: z.ZodType<UnlockRule, unknown, z.core.$ZodTypeInternals<UnlockRule, unknown>>;
    }, z.core.$strip>;
    readonly 'milestone.reached': z.ZodObject<{
        milestoneId: z.ZodString;
    }, z.core.$strip>;
    readonly 'goal.progress': z.ZodObject<{
        weekStart: z.ZodISODate;
        delta: z.ZodLiteral<1>;
        requestId: z.ZodString;
    }, z.core.$strip>;
    readonly 'avatar.updated': z.ZodObject<{
        avatar: z.ZodObject<{
            skinTone: z.ZodTemplateLiteral<`s${string}`>;
            faceShape: z.ZodString;
            hairStyle: z.ZodString;
            hairColor: z.ZodString;
            eyeShape: z.ZodString;
            eyeColor: z.ZodString;
            eyebrows: z.ZodString;
            glasses: z.ZodNullable<z.ZodString>;
            freckles: z.ZodBoolean;
            beautyMark: z.ZodBoolean;
            top: z.ZodString;
            topColor: z.ZodString;
            bottom: z.ZodString;
            bottomColor: z.ZodString;
            shoes: z.ZodString;
            shoesColor: z.ZodString;
            hat: z.ZodNullable<z.ZodString>;
            accessory: z.ZodNullable<z.ZodString>;
            buddy: z.ZodString;
        }, z.core.$strip>;
        source: z.ZodEnum<{
            creator: "creator";
            "photo-suggestion": "photo-suggestion";
        }>;
    }, z.core.$strip>;
    readonly 'ai.feedback.shown': z.ZodObject<{
        attemptEventId: z.ZodString;
        mode: z.ZodEnum<{
            text: "text";
            phrases: "phrases";
        }>;
        textHash: z.ZodString;
        aiMisconceptionId: z.ZodNullable<z.ZodString>;
        confidence: z.ZodNumber;
    }, z.core.$strip>;
    readonly 'child.deleted': z.ZodObject<{
        childId: z.ZodString;
    }, z.core.$strip>;
};
export interface EventEnvelope<T extends EventType = EventType> {
    id: EventId;
    familyId: FamilyId;
    childId: ChildId | null;
    deviceId: DeviceId;
    ts: number;
    clientTs?: number;
    type: T;
    v: 1;
    payload: EventPayloads[T];
    contentVersion: string;
}
/** The correlated union: `type` narrows `payload`. What parsers return for known types. */
export type KnownEventEnvelope = {
    [T in EventType]: EventEnvelope<T>;
}[EventType];
/** An envelope whose type this build does not know; stored and relayed unchanged (08 §4). */
export interface OpaqueEventEnvelope {
    id: EventId;
    familyId: FamilyId;
    childId: ChildId | null;
    deviceId: DeviceId;
    ts: number;
    clientTs?: number;
    type: string;
    v: 1;
    payload: Record<string, unknown>;
    contentVersion: string;
}
/** Anything a reader may legitimately hold: a known event, or an opaque unknown-type one. */
export type AnyEventEnvelope = KnownEventEnvelope | OpaqueEventEnvelope;
/** Lower-case dotted event type grammar (all known types satisfy it). */
export declare const EVENT_TYPE_PATTERN: RegExp;
/** Envelope schema for one known type. Strict: unknown envelope keys are rejected. */
export declare function eventEnvelopeSchemaFor<T extends EventType>(type: T): z.ZodObject<{
    type: z.ZodLiteral<T>;
    payload: z.ZodType<EventPayloads[T]>;
    id: z.ZodString;
    familyId: z.ZodString;
    childId: z.ZodNullable<z.ZodString>;
    deviceId: z.ZodString;
    ts: z.ZodNumber;
    clientTs: z.ZodOptional<z.ZodNumber>;
    v: z.ZodLiteral<1>;
    contentVersion: z.ZodString;
}, z.core.$strict>;
/**
 * Strict schema for known events: envelope keys strict, `v: 1`, payload validated by
 * `eventSchemas[type]` (unknown payload fields stripped). Unknown types are rejected; use
 * `parseEventEnvelope` / `anyEventEnvelopeSchema` where forward compatibility applies.
 */
export declare const eventEnvelopeSchema: z.ZodType<KnownEventEnvelope>;
/** Envelope-only validation for any event type; the payload is any JSON object, kept as-is. */
export declare const opaqueEventEnvelopeSchema: z.ZodObject<{
    type: z.ZodString;
    payload: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    id: z.ZodString;
    familyId: z.ZodString;
    childId: z.ZodNullable<z.ZodString>;
    deviceId: z.ZodString;
    ts: z.ZodNumber;
    clientTs: z.ZodOptional<z.ZodNumber>;
    v: z.ZodLiteral<1>;
    contentVersion: z.ZodString;
}, z.core.$strict>;
/** Forward-compatible wire schema (08 §4): known types strictly, unknown types opaquely. */
export declare const anyEventEnvelopeSchema: z.ZodType<AnyEventEnvelope>;
/**
 * UTF-8 byte length of an event's payload as received (JSON-serialised), or `null` when there is no
 * payload or it cannot be serialised to JSON. Measured on the raw input, before parsing strips
 * unknown fields.
 */
export declare function eventPayloadBytes(raw: unknown): number | null;
/** UTF-8 encoded length of a string (lone surrogates count as U+FFFD, 3 bytes, like TextEncoder). */
export declare function utf8ByteLength(text: string): number;
/**
 * Inbound wire schema for events a client pushes (sync, import): the 8 KB payload cap (08 §4) is
 * checked on the raw payload, then `anyEventEnvelopeSchema` applies.
 */
export declare const inboundEventEnvelopeSchema: z.ZodPipe<z.ZodUnknown, z.ZodType<AnyEventEnvelope, unknown, z.core.$ZodTypeInternals<AnyEventEnvelope, unknown>>>;
export type ParsedEventEnvelope = {
    known: true;
    event: KnownEventEnvelope;
} | {
    known: false;
    event: OpaqueEventEnvelope;
};
/**
 * 02 §4.2 / 08 §4 reader rule. The envelope is validated strictly for every event; payloads of
 * known types strictly (unknown payload fields stripped); unknown types are returned opaquely.
 */
export declare function safeParseEventEnvelope(raw: unknown): {
    success: true;
    data: ParsedEventEnvelope;
} | {
    success: false;
    error: z.ZodError;
};
/** Like `safeParseEventEnvelope` but throws the ZodError. */
export declare function parseEventEnvelope(raw: unknown): ParsedEventEnvelope;
//# sourceMappingURL=events.d.ts.map