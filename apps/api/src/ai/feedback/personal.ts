import { eq } from 'drizzle-orm';
import type { Db } from '../../db/client';
import { devices, families, profiles } from '../../db/schema';
import type { FeedbackProviderInput } from './request';

// The request's item text, skill name, misconception descriptions and string params come from the
// client (07 §2). Before anything reaches a provider, the server screens that caller-supplied text
// against the personal data it holds for this family: the children's names and birth years, the
// family's name and the devices' names. A request that carries one is refused (no AI line), never
// scrubbed and sent.

/** Words a family or device name often holds that are not personal on their own. */
const NOT_PERSONAL = new Set([
  'the',
  'and',
  'of',
  'my',
  'our',
  'family',
  'kids',
  'home',
  'house',
  'room',
  'ipad',
  'tablet',
  'phone',
  'device',
  'laptop',
  'computer',
  'grade',
  'class',
  'school',
  'kindergarten',
]);

/** Lower-case letter runs (names split on spaces, hyphens and apostrophes), single letters too. */
function words(text: string): string[] {
  return text.toLowerCase().match(/\p{L}+/gu) ?? [];
}

/** The family's personal data the server holds, as words and as digit runs. */
export interface PersonalData {
  words: Set<string>;
  numbers: Set<string>;
}

function addWords(set: Set<string>, text: string | null | undefined): void {
  if (!text) return;
  for (const w of words(text)) if (!NOT_PERSONAL.has(w)) set.add(w);
}

/** Child names and birth years, the family's name and the devices' names. */
export async function familyPersonalData(db: Db, familyId: string): Promise<PersonalData> {
  const [familyRows, deviceRows, profileRows] = await Promise.all([
    db.select({ name: families.name }).from(families).where(eq(families.id, familyId)),
    db.select({ name: devices.name }).from(devices).where(eq(devices.familyId, familyId)),
    db
      .select({ dataJson: profiles.dataJson })
      .from(profiles)
      .where(eq(profiles.familyId, familyId)),
  ]);
  const data: PersonalData = { words: new Set(), numbers: new Set() };
  for (const r of familyRows) addWords(data.words, r.name);
  for (const r of deviceRows) addWords(data.words, r.name);
  for (const r of profileRows) {
    if (!r.dataJson) continue;
    try {
      const profile = JSON.parse(r.dataJson) as { name?: unknown; birthYear?: unknown };
      if (typeof profile.name === 'string') addWords(data.words, profile.name);
      if (typeof profile.birthYear === 'number') data.numbers.add(String(profile.birthYear));
    } catch {
      // A row that does not parse holds nothing we can read.
    }
  }
  return data;
}

/**
 * The caller-supplied text of the provider input: item text, skill name, misconception
 * descriptions, string params and param names, answers, and phrase ids. Fixed field names and
 * enums (grade, age band, mode, format, tier) are the server's, not the caller's.
 */
function callerText(input: FeedbackProviderInput): string[] {
  const params = Object.entries(input.item.params).flatMap(([k, v]) => [k, String(v)]);
  return [
    input.item.promptText,
    input.skill.id,
    input.skill.name,
    input.correctAnswer,
    input.childResponse,
    ...params,
    ...input.matchedMisconceptions,
    ...input.misconceptionLibrary.flatMap((m) => [m.id, m.description]),
    ...input.phraseBank,
  ];
}

/** True when caller-supplied text carries one of the family's names or a child's birth year. */
export function carriesPersonalData(input: FeedbackProviderInput, personal: PersonalData): boolean {
  const texts = callerText(input);
  return texts.some(
    (t) =>
      words(t).some((w) => personal.words.has(w)) ||
      (t.match(/\d+/g) ?? []).some((n) => personal.numbers.has(n)),
  );
}
