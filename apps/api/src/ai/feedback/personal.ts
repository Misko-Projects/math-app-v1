import { eq } from 'drizzle-orm';
import type { Db } from '../../db/client';
import { devices, families, profiles } from '../../db/schema';
import type { FeedbackProviderInput } from './request';

// The request's item text, skill name and misconception descriptions come from the client (07 §2).
// Before anything reaches a provider, the server screens the whole provider input against the
// personal words it holds for this family: the children's names, the family's name and the
// devices' names. A request that carries one is refused (no AI line), never scrubbed and sent.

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
]);

/** Lower-case letter runs of 2 or more (names split on spaces, hyphens and apostrophes). */
function words(text: string): string[] {
  return text.toLowerCase().match(/\p{L}{2,}/gu) ?? [];
}

function addWords(set: Set<string>, text: string | null | undefined): void {
  if (!text) return;
  for (const w of words(text)) if (!NOT_PERSONAL.has(w)) set.add(w);
}

/** The family's personal words the server holds: child, family and device names. */
export async function familyPersonalWords(db: Db, familyId: string): Promise<Set<string>> {
  const [familyRows, deviceRows, profileRows] = await Promise.all([
    db.select({ name: families.name }).from(families).where(eq(families.id, familyId)),
    db.select({ name: devices.name }).from(devices).where(eq(devices.familyId, familyId)),
    db
      .select({ dataJson: profiles.dataJson })
      .from(profiles)
      .where(eq(profiles.familyId, familyId)),
  ]);
  const set = new Set<string>();
  for (const r of familyRows) addWords(set, r.name);
  for (const r of deviceRows) addWords(set, r.name);
  for (const r of profileRows) {
    if (!r.dataJson) continue;
    try {
      const data = JSON.parse(r.dataJson) as { name?: unknown };
      if (typeof data.name === 'string') addWords(set, data.name);
    } catch {
      // A row that does not parse holds no name we can read.
    }
  }
  return set;
}

/** True when any word of any string in the provider input is one of the family's words. */
export function carriesPersonalWord(input: FeedbackProviderInput, personal: Set<string>): boolean {
  if (personal.size === 0) return false;
  const texts: string[] = [];
  const collect = (v: unknown): void => {
    if (typeof v === 'string') texts.push(v);
    else if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        texts.push(k);
        collect(x);
      }
    }
  };
  collect(input);
  return texts.some((t) => words(t).some((w) => personal.has(w)));
}
