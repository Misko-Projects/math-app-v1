import { z } from 'zod';
export declare const UUID_V7_PATTERN: RegExp;
export declare const SKILL_ID_PATTERN: RegExp;
export declare const TEMPLATE_ID_PATTERN: RegExp;
export declare const MISCONCEPTION_ID_PATTERN: RegExp;
export declare const STRATEGY_ID_PATTERN: RegExp;
export declare const KEBAB_ID_PATTERN: RegExp;
export type EventId = string;
export type ChildId = string;
export type DeviceId = string;
export type FamilyId = string;
/** `^[A-Z]{2,4}\.\d{2}$`, e.g. `CPS.03`. Never reused. */
export type SkillId = string;
/** `${SkillId}.t${n}`, e.g. `CPS.03.t2`. */
export type TemplateId = string;
/** `MC.kebab-case`. */
export type MisconceptionId = string;
/**
 * `strategy.kebab-case`, e.g. `strategy.made-ten`: a desirable strategy the engine's
 * `detectStrategies` reports on a correct response (03 §5.7). Never a `MisconceptionId`.
 */
export type StrategyId = string;
export type WorkshopId = string;
export type MaterialId = string;
export type BuildingId = string;
export type ResidentId = string;
export type DecorId = string;
/** A guide the child chose (05 §1): an id from the ui guide registry, e.g. `shelly`, `22`. */
export type GuideId = string;
export declare const uuidV7Schema: z.ZodString;
export declare const eventIdSchema: z.ZodString;
export declare const childIdSchema: z.ZodString;
export declare const deviceIdSchema: z.ZodString;
export declare const familyIdSchema: z.ZodString;
export declare const skillIdSchema: z.ZodString;
export declare const templateIdSchema: z.ZodString;
export declare const misconceptionIdSchema: z.ZodString;
export declare const strategyIdSchema: z.ZodString;
export declare const workshopIdSchema: z.ZodString;
export declare const materialIdSchema: z.ZodString;
export declare const buildingIdSchema: z.ZodString;
export declare const residentIdSchema: z.ZodString;
export declare const decorIdSchema: z.ZodString;
export declare const guideIdSchema: z.ZodString;
/**
 * The strategies v1 detects (03 §5.7). Each `strategy.<name>` has the praise line
 * `fb.praise.<name>` in `narration/common.yaml`, which the TaskRunner may play instead of
 * `fb.correct.*`.
 */
export declare const STRATEGY_IDS: readonly ["strategy.counted-on", "strategy.made-ten", "strategy.used-doubles"];
/** A new time-ordered UUIDv7 for events, children, devices and families. */
export declare function newId(): string;
//# sourceMappingURL=ids.d.ts.map