import { z } from 'zod';
import type { Grade, Plot, Recipe } from './basics';
import type { Skill } from './content';
import type { BuildingId, DecorId, MaterialId, ResidentId, SkillId, WorkshopId } from './ids';
import type { NarrationKey } from './items';
/** Unlocks are FAMILY-WIDE: once satisfied, the building/workshop is available to every child. */
export type UnlockRule = {
    start: true;
} | {
    all: UnlockRule[];
} | {
    any: UnlockRule[];
} | {
    skill: SkillId;
    atLeast: 'ready' | 'practiced' | 'mastered';
} | {
    skillKind: Skill['kind'];
    atLeast: 'practiced' | 'mastered';
} | {
    minGrade: Grade;
} | {
    masteredCount: number;
} | {
    building: BuildingId;
    level?: 1 | 2 | 3;
} | {
    roadLength: number;
} | {
    residentCount: number;
};
export declare const unlockRuleSchema: z.ZodType<UnlockRule>;
export interface BuildingDef {
    id: BuildingId;
    kind: 'workshop' | 'home' | 'storehouse' | 'landmark' | 'project';
    workshopId?: WorkshopId;
    art: string;
    footprint: [number, number];
    unlock: UnlockRule;
    levels: {
        level: 1 | 2 | 3;
        recipe: Recipe;
        unlocks: string[];
    }[];
    shared?: boolean;
}
export declare const buildingDefSchema: z.ZodObject<{
    id: z.ZodString;
    kind: z.ZodEnum<{
        workshop: "workshop";
        home: "home";
        storehouse: "storehouse";
        landmark: "landmark";
        project: "project";
    }>;
    workshopId: z.ZodOptional<z.ZodString>;
    art: z.ZodString;
    footprint: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
    unlock: z.ZodType<UnlockRule, unknown, z.core.$ZodTypeInternals<UnlockRule, unknown>>;
    levels: z.ZodArray<z.ZodObject<{
        level: z.ZodLiteral<1 | 2 | 3>;
        recipe: z.ZodRecord<z.ZodString & z.core.$partial, z.ZodNumber>;
        unlocks: z.ZodArray<z.ZodString>;
    }, z.core.$strip>>;
    shared: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strip>;
export interface ResidentDef {
    id: ResidentId;
    name: string;
    species: string;
    number: number | null;
    family?: 'tens' | 'hundreds' | 'fraction' | 'clock' | 'coin';
    palette: string;
    lines: NarrationKey[];
    affinity: WorkshopId[];
    arrival: {
        via: 'start' | 'home' | 'ferry';
        home?: BuildingId;
        unlock: UnlockRule;
    };
    starterBuddy: boolean;
}
export declare const residentDefSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    species: z.ZodString;
    number: z.ZodNullable<z.ZodNumber>;
    family: z.ZodOptional<z.ZodEnum<{
        clock: "clock";
        hundreds: "hundreds";
        tens: "tens";
        fraction: "fraction";
        coin: "coin";
    }>>;
    palette: z.ZodString;
    lines: z.ZodArray<z.ZodString>;
    affinity: z.ZodArray<z.ZodString>;
    arrival: z.ZodObject<{
        via: z.ZodEnum<{
            start: "start";
            home: "home";
            ferry: "ferry";
        }>;
        home: z.ZodOptional<z.ZodString>;
        unlock: z.ZodType<UnlockRule, unknown, z.core.$ZodTypeInternals<UnlockRule, unknown>>;
    }, z.core.$strip>;
    starterBuddy: z.ZodBoolean;
}, z.core.$strip>;
export interface GameData {
    materials: {
        id: MaterialId;
        name: NarrationKey;
        art: string;
    }[];
    buildings: BuildingDef[];
    residents: ResidentDef[];
    decor: {
        id: DecorId;
        art: string;
        footprint: [number, number];
        source: 'starter' | 'project' | 'festival' | 'gift' | 'puzzle';
    }[];
    outfits: {
        option: string;
        unlock: UnlockRule;
    }[];
    island: {
        grid: [12, 8];
        rings: {
            plots: Plot[];
            unlock: UnlockRule;
        }[];
        road: {
            n: number;
            plot: Plot;
        }[];
        /**
         * The names a child may give the island (05 §10 step 3): `name` is what `island.named`
         * records, `say` the name as spoken and shown ("Shell Island"), `welcome` the greeting.
         */
        names?: {
            name: string;
            say: NarrationKey;
            welcome: NarrationKey;
        }[];
    };
    festivals: {
        id: string;
        kind: 'festival' | 'storm-watch';
        everyDaysOfPlay: number;
        rewardDecor: DecorId[];
    }[];
}
export type MaterialDef = GameData['materials'][number];
export type DecorDef = GameData['decor'][number];
export type OutfitDef = GameData['outfits'][number];
export type IslandDef = GameData['island'];
export type FestivalDef = GameData['festivals'][number];
export declare const materialDefSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    art: z.ZodString;
}, z.core.$strip>;
export declare const decorDefSchema: z.ZodObject<{
    id: z.ZodString;
    art: z.ZodString;
    footprint: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
    source: z.ZodEnum<{
        project: "project";
        starter: "starter";
        festival: "festival";
        gift: "gift";
        puzzle: "puzzle";
    }>;
}, z.core.$strip>;
export declare const outfitDefSchema: z.ZodObject<{
    option: z.ZodString;
    unlock: z.ZodType<UnlockRule, unknown, z.core.$ZodTypeInternals<UnlockRule, unknown>>;
}, z.core.$strip>;
export declare const islandDefSchema: z.ZodObject<{
    grid: z.ZodTuple<[z.ZodLiteral<12>, z.ZodLiteral<8>], null>;
    rings: z.ZodArray<z.ZodObject<{
        plots: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
        unlock: z.ZodType<UnlockRule, unknown, z.core.$ZodTypeInternals<UnlockRule, unknown>>;
    }, z.core.$strip>>;
    road: z.ZodArray<z.ZodObject<{
        n: z.ZodNumber;
        plot: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
    }, z.core.$strip>>;
    names: z.ZodOptional<z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        say: z.ZodString;
        welcome: z.ZodString;
    }, z.core.$strip>>>;
}, z.core.$strip>;
export declare const festivalDefSchema: z.ZodObject<{
    id: z.ZodString;
    kind: z.ZodEnum<{
        festival: "festival";
        "storm-watch": "storm-watch";
    }>;
    everyDaysOfPlay: z.ZodNumber;
    rewardDecor: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export declare const gameDataSchema: z.ZodObject<{
    materials: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        art: z.ZodString;
    }, z.core.$strip>>;
    buildings: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodEnum<{
            workshop: "workshop";
            home: "home";
            storehouse: "storehouse";
            landmark: "landmark";
            project: "project";
        }>;
        workshopId: z.ZodOptional<z.ZodString>;
        art: z.ZodString;
        footprint: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
        unlock: z.ZodType<UnlockRule, unknown, z.core.$ZodTypeInternals<UnlockRule, unknown>>;
        levels: z.ZodArray<z.ZodObject<{
            level: z.ZodLiteral<1 | 2 | 3>;
            recipe: z.ZodRecord<z.ZodString & z.core.$partial, z.ZodNumber>;
            unlocks: z.ZodArray<z.ZodString>;
        }, z.core.$strip>>;
        shared: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>>;
    residents: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        species: z.ZodString;
        number: z.ZodNullable<z.ZodNumber>;
        family: z.ZodOptional<z.ZodEnum<{
            clock: "clock";
            hundreds: "hundreds";
            tens: "tens";
            fraction: "fraction";
            coin: "coin";
        }>>;
        palette: z.ZodString;
        lines: z.ZodArray<z.ZodString>;
        affinity: z.ZodArray<z.ZodString>;
        arrival: z.ZodObject<{
            via: z.ZodEnum<{
                start: "start";
                home: "home";
                ferry: "ferry";
            }>;
            home: z.ZodOptional<z.ZodString>;
            unlock: z.ZodType<UnlockRule, unknown, z.core.$ZodTypeInternals<UnlockRule, unknown>>;
        }, z.core.$strip>;
        starterBuddy: z.ZodBoolean;
    }, z.core.$strip>>;
    decor: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        art: z.ZodString;
        footprint: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
        source: z.ZodEnum<{
            project: "project";
            starter: "starter";
            festival: "festival";
            gift: "gift";
            puzzle: "puzzle";
        }>;
    }, z.core.$strip>>;
    outfits: z.ZodArray<z.ZodObject<{
        option: z.ZodString;
        unlock: z.ZodType<UnlockRule, unknown, z.core.$ZodTypeInternals<UnlockRule, unknown>>;
    }, z.core.$strip>>;
    island: z.ZodObject<{
        grid: z.ZodTuple<[z.ZodLiteral<12>, z.ZodLiteral<8>], null>;
        rings: z.ZodArray<z.ZodObject<{
            plots: z.ZodArray<z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            unlock: z.ZodType<UnlockRule, unknown, z.core.$ZodTypeInternals<UnlockRule, unknown>>;
        }, z.core.$strip>>;
        road: z.ZodArray<z.ZodObject<{
            n: z.ZodNumber;
            plot: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
        }, z.core.$strip>>;
        names: z.ZodOptional<z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            say: z.ZodString;
            welcome: z.ZodString;
        }, z.core.$strip>>>;
    }, z.core.$strip>;
    festivals: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodEnum<{
            festival: "festival";
            "storm-watch": "storm-watch";
        }>;
        everyDaysOfPlay: z.ZodNumber;
        rewardDecor: z.ZodArray<z.ZodString>;
    }, z.core.$strip>>;
}, z.core.$strip>;
//# sourceMappingURL=gamedata.d.ts.map