import { z } from 'zod';
import type { Plot, Recipe } from './basics';
import type { UnlockRule } from './gamedata';
import type { BuildingId, ChildId, DecorId, MaterialId, ResidentId, SkillId } from './ids';
export interface IslandState {
    name: string | null;
    ringsUnlocked: number;
    roadLength: number;
    buildings: Record<string, {
        buildingId: BuildingId;
        plot: Plot;
        level: 1 | 2 | 3;
        placedBy: ChildId | null;
        ts: number;
    }>;
    decor: Record<string, {
        decorId: DecorId;
        pos: Plot;
        placedBy: ChildId | null;
        ts: number;
    }>;
    residents: Record<ResidentId, {
        arrivedTs: number;
        homeInstanceId: string | null;
    }>;
    projects: Record<BuildingId, {
        contributed: Recipe;
        byChild: Record<ChildId, number>;
    }>;
    festival: {
        active: {
            festivalId: string;
            startedTs: number;
        } | null;
        completed: number;
        daysOfPlaySinceLast: number;
    };
    giftsPending: string[];
    milestones: Record<string, {
        label: string;
        trigger: UnlockRule;
        reachedTs: number | null;
    }>;
}
export declare const islandStateSchema: z.ZodObject<{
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
        trigger: z.ZodType<UnlockRule, unknown, z.core.$ZodTypeInternals<UnlockRule, unknown>>;
        reachedTs: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export interface InventoryState {
    materials: Record<MaterialId, number>;
    producedByChild: Record<ChildId, Recipe>;
}
export declare const inventoryStateSchema: z.ZodObject<{
    materials: z.ZodRecord<z.ZodString, z.ZodNumber>;
    producedByChild: z.ZodRecord<z.ZodString, z.ZodRecord<z.ZodString & z.core.$partial, z.ZodNumber>>;
}, z.core.$strip>;
export interface CollectionState {
    residents: ResidentId[];
    decorOwned: Record<DecorId, number>;
    outfitsUnlocked: string[];
    badges: Record<ChildId, {
        skillId: SkillId;
        ts: number;
    }[]>;
}
export declare const collectionStateSchema: z.ZodObject<{
    residents: z.ZodArray<z.ZodString>;
    decorOwned: z.ZodRecord<z.ZodString, z.ZodNumber>;
    outfitsUnlocked: z.ZodArray<z.ZodString>;
    badges: z.ZodRecord<z.ZodString, z.ZodArray<z.ZodObject<{
        skillId: z.ZodString;
        ts: z.ZodNumber;
    }, z.core.$strip>>>;
}, z.core.$strip>;
/** Accumulate-only within a week: progress never decreases. */
export interface WeeklyGoalState {
    byChild: Record<ChildId, {
        weekStart: string;
        target: number;
        progress: number;
        weeksCompleted: number;
    }>;
}
export declare const weeklyGoalStateSchema: z.ZodObject<{
    byChild: z.ZodRecord<z.ZodString, z.ZodObject<{
        weekStart: z.ZodISODate;
        target: z.ZodNumber;
        progress: z.ZodNumber;
        weeksCompleted: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>;
//# sourceMappingURL=projections.d.ts.map