import { z } from 'zod';
import type { AvatarSuggestion } from '../avatar';
import { type AvatarOption, AVATAR_OPTIONS } from './options';

/*
 * The photo → look reply (07 §4, #24). The provider's JSON schema and the server's check are the
 * same Zod schema, generated from the Character Creator's own option lists: every field is an enum
 * of option ids (or a boolean), objects are strict, and there is no free text anywhere. `people`
 * says whether the photo shows exactly one face; anything but 'one' makes the answer null.
 */

function idEnum(options: readonly AvatarOption[]) {
  const ids = options.map((o) => o.id);
  return z.enum(ids as [string, ...string[]]);
}

/** The look part: the AvatarSuggestion fields, each one of the creator's options. */
export const avatarVisionLookSchema = z.strictObject({
  skinTone: idEnum(AVATAR_OPTIONS.skinTone),
  hairStyle: idEnum(AVATAR_OPTIONS.hairStyle),
  hairColor: idEnum(AVATAR_OPTIONS.hairColor),
  eyeColor: idEnum(AVATAR_OPTIONS.eyeColor),
  eyebrows: idEnum(AVATAR_OPTIONS.eyebrows),
  glasses: idEnum(AVATAR_OPTIONS.glasses).nullable(),
  freckles: z.boolean(),
});

/** What the vision provider must answer. */
export const avatarVisionSchema = z.strictObject({
  people: z.enum(['one', 'none', 'more']),
  look: avatarVisionLookSchema.nullable(),
});
export type AvatarVisionReply = z.infer<typeof avatarVisionSchema>;

/**
 * The suggestion in a provider reply, or null: a reply that fails the schema (an id outside an
 * enum, a missing, extra or free-text field), not exactly one face, or no look.
 */
export function suggestionFromVision(reply: unknown): AvatarSuggestion | null {
  const parsed = avatarVisionSchema.safeParse(reply);
  if (!parsed.success || parsed.data.people !== 'one' || parsed.data.look === null) return null;
  const look = parsed.data.look;
  return { ...look, skinTone: look.skinTone as AvatarSuggestion['skinTone'] };
}
