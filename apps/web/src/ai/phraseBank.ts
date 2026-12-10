// Which of the helper's phrases (`ph.*`, packages/content/narration/phrases.yaml) go with an item
// (07 §2 `phraseBank`). A phrase's group is the second part of its id. A group goes with every
// item, with a strand's skills, or only with the formats that draw the thing its lines name (the
// empty boxes of a ten frame, a clock's hands), so every line sent is true on the item.
//
// Loaded only while the family's AI feedback is on (this folder is the helper's lazy chunk).

import type { ItemFormat, NarrationKey, SkillId } from '@number-island/shared';

type Rule = { always: true } | { strands: readonly string[] } | { formats: readonly ItemFormat[] };

/** Group → when its phrases are sent. Every group in phrases.yaml is here (a test checks). */
export const PHRASE_GROUPS: Readonly<Record<string, Rule>> = {
  kind: { always: true },
  think: { always: true },
  count: { strands: ['CNT'] },
  on: { strands: ['CNT', 'CPS', 'ADD', 'SUB'] },
  addsub: { strands: ['CPS', 'ADD', 'SUB'] },
  tens: { strands: ['PV', 'MDA'] },
  compare: { strands: ['CMP'] },
  groups: { strands: ['MUL'] },
  parts: { strands: ['FRA'] },
  time: { strands: ['TIM'] },
  money: { strands: ['MON'] },
  measure: { strands: ['MEA'] },
  shape: { strands: ['GEO'] },
  data: { strands: ['DAT'] },
  pattern: { strands: ['ALG', 'PUZ'] },
  picture: { formats: ['tap-count', 'make-set'] },
  flash: { formats: ['dot-flash'] },
  frame: { formats: ['tenframe-fill'] },
  jumps: { formats: ['number-line-jump'] },
  line: { formats: ['number-line-jump', 'number-line-place', 'fraction-line'] },
  hands: { formats: ['clock-read', 'clock-set'] },
  coins: { formats: ['coin-count', 'coin-pay', 'make-change'] },
  blocks: { formats: ['base-ten-build', 'base-ten-trade'] },
  chart: { formats: ['hundred-chart'] },
  beads: { formats: ['rekenrek'] },
  bond: { formats: ['number-bond'] },
  array: { formats: ['array-build', 'area-tiles'] },
  graph: { formats: ['bar-graph-build', 'bar-graph-read'] },
  balance: { formats: ['balance'] },
  pieces: { formats: ['fraction-cut', 'fraction-pick', 'equal-share'] },
  ruler: { formats: ['measure-length'] },
  length: { formats: ['compare-length'] },
  shapes: { formats: ['shape-sort', 'shape-compose'] },
  repeat: { formats: ['pattern-extend'] },
  story: { formats: ['story-problem'] },
};

/** At most this many ids go with one request (the schema allows 300). */
export const MAX_PHRASE_IDS = 60;

export function phraseGroup(key: string): string | null {
  const m = /^ph\.([a-z]+)\./.exec(key);
  return m ? (m[1] as string) : null;
}

function fits(rule: Rule, strand: string, format: ItemFormat): boolean {
  if ('always' in rule) return true;
  if ('strands' in rule) return rule.strands.includes(strand);
  return rule.formats.includes(format);
}

/** The formats that count objects one by one from one (the other counting formats count on). */
export const OBJECT_COUNTING_FORMATS: readonly ItemFormat[] = ['tap-count', 'make-set'];
/** The formats shown only briefly: the child cannot take their time over them. */
export const BRIEF_FORMATS: readonly ItemFormat[] = ['dot-flash'];

interface PhraseAt {
  strand: string;
  format: ItemFormat;
  /** A paced round (the Rhythm Orchard): the fruit sways to the child's pace, a ghost may race. */
  paced: boolean;
}

/** Lines true on fewer items than their group: each goes only where its test holds. */
export const PHRASE_LIMITS: Readonly<Record<string, (at: PhraseAt) => boolean>> = {
  // "Start counting at one." is wrong advice on "count on from 7".
  'ph.count.start-at-one': (at) => OBJECT_COUNTING_FORMATS.includes(at.format),
  // "You can add in any order." is not true of taking away.
  'ph.addsub.order-does-not': (at) => at.strand !== 'SUB',
  // No "take your time" where the item flashes by or the round keeps a pace.
  'ph.kind.take-your-time': (at) => !at.paced && !BRIEF_FORMATS.includes(at.format),
  'ph.kind.no-rush': (at) => !at.paced && !BRIEF_FORMATS.includes(at.format),
};

/**
 * The phrase ids for an item, from the shipped keys: the item's format groups first (the most
 * specific), then its strand's, then the ones for every item, at most `MAX_PHRASE_IDS`.
 */
export function phraseIdsFor(
  skillId: SkillId,
  format: ItemFormat,
  keys: Iterable<string>,
  round: { paced: boolean } = { paced: false },
): NarrationKey[] {
  const strand = skillId.split('.')[0] ?? '';
  const at: PhraseAt = { strand, format, paced: round.paced };
  const tiers: string[][] = [[], [], []];
  for (const key of keys) {
    const group = phraseGroup(key);
    const rule = group ? PHRASE_GROUPS[group] : undefined;
    if (!rule || !fits(rule, strand, format)) continue;
    const limit = PHRASE_LIMITS[key];
    if (limit && !limit(at)) continue;
    const tier = 'formats' in rule ? 0 : 'strands' in rule ? 1 : 2;
    tiers[tier]?.push(key);
  }
  return tiers.flat().slice(0, MAX_PHRASE_IDS) as NarrationKey[];
}
