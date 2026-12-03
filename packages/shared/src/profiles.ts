import { z } from 'zod';
import type { AvatarSpec } from './avatar';
import { avatarSpecSchema } from './avatar';
import type { AgeBand, Grade } from './basics';
import { ageBandSchema, gradeSchema } from './basics';
import type { ChildId, FamilyId, GuideId } from './ids';
import { childIdSchema, familyIdSchema, guideIdSchema } from './ids';
import { assertType, type Equals } from './internal/type-assert';
import type { ChildSettings } from './settings';
import { childSettingsSchema } from './settings';

// 02 §5.8 children and profiles.

export interface ChildProfile {
  id: ChildId;
  familyId: FamilyId;
  name: string; // first name or nickname; never sent to AI providers
  birthYear: number;
  grade: Grade;
  advanced: boolean; // "working above grade": shifts placement priors (04 §5)
  avatar: AvatarSpec;
  picturePasswordHash: string | null; // salted local hash (08 §3)
  /**
   * The guide the child chose (05 §1, §10). Absent until the child chooses: the chooser then comes
   * before their next session. Synced with the profile (LWW). An id this build does not know is
   * kept and drawn as the first guide.
   */
  guide?: GuideId;
  /**
   * The child has been through the Character Creator (05 §10 step 2). Absent: the creator opens
   * once, after the guide chooser, on the stored look. Synced with the profile (LWW).
   */
  avatarMade?: true;
  /**
   * The placement adventure (05 §10 step 4) is not offered to this child: seeded demo and test
   * profiles that start on the island. Absent for every real child: the adventure is offered until
   * a measured placement completes (whether one has is read from the event log, not from here).
   */
  skipPlacement?: true;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

const msEpochSchema = z.number().int().nonnegative();

export const childProfileSchema = z.object({
  id: childIdSchema,
  familyId: familyIdSchema,
  name: z.string().min(1),
  birthYear: z.number().int().min(1900).max(9999),
  grade: gradeSchema,
  advanced: z.boolean(),
  avatar: avatarSpecSchema,
  picturePasswordHash: z.string().min(1).nullable(),
  guide: guideIdSchema.optional(),
  avatarMade: z.literal(true).optional(),
  skipPlacement: z.literal(true).optional(),
  createdAt: msEpochSchema,
  updatedAt: msEpochSchema,
  deletedAt: msEpochSchema.optional(),
});
assertType<Equals<z.infer<typeof childProfileSchema>, ChildProfile>>(true);

/** What pure engine functions need about a child. */
export interface ChildContext {
  childId: ChildId;
  grade: Grade;
  ageBand: AgeBand;
  advanced: boolean;
  isK: boolean; // grade === 'K' → K columns of 04 tables
  settings: ChildSettings;
}

export const childContextSchema = z
  .object({
    childId: childIdSchema,
    grade: gradeSchema,
    ageBand: ageBandSchema,
    advanced: z.boolean(),
    isK: z.boolean(),
    settings: childSettingsSchema,
  })
  .refine((c) => c.isK === (c.grade === 'K'), {
    message: "isK must equal grade === 'K'",
    path: ['isK'],
  });
assertType<Equals<z.infer<typeof childContextSchema>, ChildContext>>(true);
