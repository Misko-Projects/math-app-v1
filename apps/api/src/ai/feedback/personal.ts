import { eq } from 'drizzle-orm';
import type { Db } from '../../db/client';
import { devices, families, profiles } from '../../db/schema';
import type { FeedbackProviderInput } from './request';
import { VOCABULARY } from './vocabulary';

// The request's item text, skill name, misconception descriptions, answers and string params come
// from the client (07 §2). Before anything reaches a provider, the server screens that
// caller-supplied text twice:
// - against the personal data it holds for this family: the family's, children's and devices' ids,
//   the children's names and birth years, the family's name and the devices' names;
// - against shapes that identify a person or a family whoever they belong to: a UUID, an email
//   address, a URL or a phone number.
// A request that carries one is refused (no AI line), never scrubbed and sent. A test runs the
// shape screen over every prompt, skill name and misconception description the content ships, so
// it never refuses real math.
//
// This screen runs after the content gate (vocabulary.ts), which already refuses every word that
// is not the content's. A name that is also a content word ("May", "Penny", "Will", the "Look" of
// "Look tablet") is not refused here: in the request it is the content's word, and refusing it
// would silence every hint for that family. Ids, birth years and the shapes are refused whatever
// they are.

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

/** The family's personal data the server holds: ids, name words, birth years. */
export interface PersonalData {
  ids: Set<string>;
  words: Set<string>;
  numbers: Set<string>;
}

function addWords(set: Set<string>, text: string | null | undefined): void {
  if (!text) return;
  for (const w of words(text)) if (!NOT_PERSONAL.has(w)) set.add(w);
}

/** Ids, child names and birth years, the family's name and the devices' names. */
export async function familyPersonalData(db: Db, familyId: string): Promise<PersonalData> {
  const [familyRows, deviceRows, profileRows] = await Promise.all([
    db.select({ name: families.name }).from(families).where(eq(families.id, familyId)),
    db
      .select({ id: devices.id, name: devices.name })
      .from(devices)
      .where(eq(devices.familyId, familyId)),
    db
      .select({ id: profiles.id, dataJson: profiles.dataJson })
      .from(profiles)
      .where(eq(profiles.familyId, familyId)),
  ]);
  const data: PersonalData = {
    ids: new Set([familyId.toLowerCase()]),
    words: new Set(),
    numbers: new Set(),
  };
  for (const r of familyRows) addWords(data.words, r.name);
  for (const r of deviceRows) {
    data.ids.add(r.id.toLowerCase());
    addWords(data.words, r.name);
  }
  for (const r of profileRows) {
    data.ids.add(r.id.toLowerCase());
    if (!r.dataJson) continue;
    try {
      const profile = JSON.parse(r.dataJson) as { name?: unknown; birthYear?: unknown };
      if (typeof profile.name === 'string') addWords(data.words, profile.name);
      if (typeof profile.birthYear === 'number') data.numbers.add(String(profile.birthYear));
    } catch {
      // A row that does not parse holds nothing more we can read.
    }
  }
  return data;
}

/**
 * Every caller-supplied text field of the provider input: item text, skill id and name, the
 * correct answer and the child's response, string params and param names, misconception ids and
 * descriptions, and phrase ids. Fixed field names and enums (grade, age band, mode, format, tier)
 * are the server's, not the caller's.
 */
export function callerText(input: FeedbackProviderInput): string[] {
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

const UUID = /[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}/i;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
/**
 * A scheme or "www.", a host name ending in a common generic top-level domain
 * ("rivers-family.com", "northstar-family.io"), or a standalone two-label name ending in a
 * shorter or country domain ("northstar.co", "rivers.uk"). The shorter domains only count as a
 * whole word of two labels, so dotted content keys such as "ui.widget.es.deal-round" do not.
 * A shipped content test proves no prompt, skill, misconception or narration line matches.
 */
const URL_LIKE =
  /\b(?:[a-z][a-z0-9+.-]*:\/\/|www\.)|\b[a-z0-9-]+\.(?:com|org|net|edu|gov|info|biz|io|app|dev|xyz)\b|(?<![\w.-])[a-z0-9-]+\.(?:co|ai|me|ly|site|online|family|us|uk|ca|au|nz|ie|de|fr|es|it|nl|in)(?![\w-]|\.\w)/i;
/**
 * A phone number: an international "+" and 8 or more digits, or the 3-3-4 North American shape
 * with dashes, dots, brackets or plain spaces ("555-123-4567", "(555) 123-4567",
 * "555.123.4567", "202 555 0142"). A shipped content test proves no prompt matches.
 */
const PHONE =
  /\+\d[\d\s().-]{7,}\d|\(?\b\d{3}\)?[-.)\s]\s?\d{3}[-.\s]\d{4}\b|\(\d{3}\)\s?\d{3}[\s.-]\d{4}/;

/** The shape that identifies a person in `text` (whoever's it is), or null. */
export function identifyingShape(text: string): 'uuid' | 'email' | 'url' | 'phone' | null {
  if (UUID.test(text)) return 'uuid';
  if (EMAIL.test(text)) return 'email';
  if (URL_LIKE.test(text)) return 'url';
  if (PHONE.test(text)) return 'phone';
  return null;
}

/**
 * True when caller-supplied text carries this family's ids, one of its names that is not a content
 * word, a child's birth year, or an identifying shape.
 */
export function carriesPersonalData(input: FeedbackProviderInput, personal: PersonalData): boolean {
  return callerText(input).some((t) => textCarriesPersonalData(t, personal));
}

/**
 * True when `text` holds one of the family's ids, a name word of at least `minWordLength` letters
 * that is not a content word, a child's birth year, or an identifying shape.
 */
export function textCarriesPersonalData(
  text: string,
  personal: PersonalData,
  minWordLength = 1,
): boolean {
  const lower = text.toLowerCase();
  for (const id of personal.ids) if (lower.includes(id)) return true;
  if (
    words(text).some(
      (w) => w.length >= minWordLength && personal.words.has(w) && !VOCABULARY.has(w),
    )
  )
    return true;
  if ((text.match(/\d+/g) ?? []).some((n) => personal.numbers.has(n))) return true;
  return identifyingShape(text) !== null;
}
