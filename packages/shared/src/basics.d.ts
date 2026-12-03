import { z } from 'zod';
import type { MaterialId } from './ids';
export type Grade = 'K' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | 'HS';
/** All grades, lowest first (so array index order is grade order, e.g. for `minGrade` rules). */
export declare const GRADES: readonly ["K", "1", "2", "3", "4", "5", "6", "7", "8", "HS"];
export declare const gradeSchema: z.ZodEnum<{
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
export type AgeBand = '5-6' | '7-8' | '9-10' | '11-12' | '13-14';
export declare const AGE_BANDS: readonly ["5-6", "7-8", "9-10", "11-12", "13-14"];
export declare const ageBandSchema: z.ZodEnum<{
    "5-6": "5-6";
    "7-8": "7-8";
    "9-10": "9-10";
    "11-12": "11-12";
    "13-14": "13-14";
}>;
/** Material → count. */
export type Recipe = Partial<Record<MaterialId, number>>;
export declare const recipeSchema: z.ZodRecord<z.ZodString & z.core.$partial, z.ZodNumber>;
/** Island grid cell (12 × 8 in v1). */
export type Plot = [x: number, y: number];
export declare const plotSchema: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
/** 03 §6.2. */
export type LessonPhase = 'intro' | 'worked' | 'faded' | 'scaffolded' | 'outro';
export declare const LESSON_PHASES: readonly ["intro", "worked", "faded", "scaffolded", "outro"];
export declare const lessonPhaseSchema: z.ZodEnum<{
    intro: "intro";
    worked: "worked";
    faded: "faded";
    scaffolded: "scaffolded";
    outro: "outro";
}>;
//# sourceMappingURL=basics.d.ts.map