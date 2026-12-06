// The parent area's Gifts and milestones section (06 §3; #23, #25 slice 4): what the page lists and
// the words it uses, as pure functions over the family's log. A gift is one `gift.left`; it is
// opened by the earliest `gift.opened` (ts, then event id: the islands fold's order), whose
// envelope names the child who opened it. A milestone is the island fold's own record (label,
// trigger, reachedTs); its rules are family-wide, so every sentence here says what the rule checks.

import {
  countedGiftOpenings,
  evaluateUnlock,
  isEvent,
  islandFacts,
  type UnlockFacts,
} from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  BuildingDef,
  BuildingId,
  ChildProfile,
  DecorId,
  EventEnvelope,
  IslandState,
  SkillGraph,
  SkillId,
  UnlockRule,
} from '@number-island/shared';
import { type FamilyLearner, learnedSkills } from '@/island/building/familyFacts';

export const MESSAGE_MAX = 140;
/** The treat's words: the event schema sets no limit, the page keeps it to one short line. */
export const TREAT_MAX = 80;
export const COUNT_STEP = 5;
export const COUNT_MAX = 200;

/** The gift pieces' names (decor has no spoken names; these are the parent's). */
const PIECE_NAMES: Readonly<Record<string, string>> = {
  'picnic-blanket': 'Picnic blanket',
  'star-balloon': 'Star balloon',
  'sea-glass-mosaic': 'Sea glass mosaic',
};

export function pieceName(id: DecorId | string): string {
  const named = PIECE_NAMES[id];
  if (named) return named;
  const words = id.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A message as written: trimmed, never longer than the limit, and empty is none. */
export function cleanMessage(raw: string): string | null {
  const t = raw.trim().slice(0, MESSAGE_MAX);
  return t === '' ? null : t;
}

export function cleanTreat(raw: string): string | null {
  const t = raw.trim().replace(/\s+/g, ' ').slice(0, TREAT_MAX);
  return t === '' ? null : t;
}

const sameChild = (a: string | null | undefined, b: string | null | undefined) =>
  a != null && b != null && a.toLowerCase() === b.toLowerCase();

const earlier = (a: EventEnvelope, b: EventEnvelope) => (a.ts !== b.ts ? a.ts < b.ts : a.id < b.id);

export interface GiftRow {
  giftId: string;
  /** "For Ada", "For everyone", or for a child no longer here. */
  forWho: string;
  decorId: DecorId | null;
  message: string | null;
  leftTs: number;
  opened: { ts: number; by: string | null } | null;
}

/** Every gift the family's log holds, newest first. */
export function giftRows(
  events: readonly AnyEventEnvelope[],
  profiles: readonly Pick<ChildProfile, 'id' | 'name'>[],
): GiftRow[] {
  const nameOf = (id: string | null) => profiles.find((p) => sameChild(p.id, id))?.name ?? null;
  const left = new Map<string, EventEnvelope<'gift.left'>>();
  const opened = new Map<string, EventEnvelope<'gift.opened'>>();
  for (const e of events) {
    if (!isEvent(e, 'gift.left')) continue;
    const had = left.get(e.payload.giftId);
    if (!had || earlier(e, had)) left.set(e.payload.giftId, e);
  }
  // An opening written after its opener's tombstone counts for no one (the folds' rule).
  for (const e of countedGiftOpenings(events)) {
    const had = opened.get(e.payload.giftId);
    if (!had || earlier(e, had)) opened.set(e.payload.giftId, e);
  }
  return [...left.values()]
    .sort((a, b) => (earlier(a, b) ? 1 : -1))
    .map((g) => {
      const to = g.payload.toChildId;
      const name = to === null ? null : nameOf(to);
      const o = opened.get(g.payload.giftId);
      return {
        giftId: g.payload.giftId,
        forWho: to === null ? 'For everyone' : name ? `For ${name}` : 'For a child who was removed',
        decorId: g.payload.decorId,
        message: g.payload.message,
        leftTs: g.ts,
        opened: o ? { ts: o.ts, by: nameOf(o.payload.openedBy ?? o.childId) } : null,
      };
    });
}

export interface TriggerNames {
  building: (id: BuildingId) => string;
  skill: (id: SkillId) => string;
}

/** The words of a rule the page writes; null for a rule it never writes (none is shown then). */
export function whenWords(rule: UnlockRule, names: TriggerNames): string | null {
  if ('building' in rule) {
    const b = names.building(rule.building);
    return (rule.level ?? 1) > 1
      ? `When the ${b} reaches level ${rule.level}`
      : `When the ${b} is built`;
  }
  if ('skill' in rule && rule.atLeast === 'mastered') {
    return `When one of your children has learned “${names.skill(rule.skill)}”`;
  }
  if ('masteredCount' in rule) {
    return `When one of your children has learned ${rule.masteredCount} skills`;
  }
  return null;
}

export function milestoneSentence(
  m: { label: string; trigger: UnlockRule },
  names: TriggerNames,
): string {
  const when = whenWords(m.trigger, names);
  return when ? `${when}: ${m.label}` : m.label;
}

export interface MilestoneRow {
  milestoneId: string;
  label: string;
  trigger: UnlockRule;
  reachedTs: number | null;
  /** When it was first set (its first `milestone.defined`). */
  setTs: number;
}

/** The island's milestones, newest first (removed ones are gone from the fold already). */
export function milestoneRows(
  island: Pick<IslandState, 'milestones'>,
  events: readonly AnyEventEnvelope[],
): MilestoneRow[] {
  const first = new Map<string, number>();
  for (const e of events) {
    if (!isEvent(e, 'milestone.defined')) continue;
    const id = e.payload.milestoneId;
    const had = first.get(id);
    if (had === undefined || e.ts < had) first.set(id, e.ts);
  }
  return Object.entries(island.milestones)
    .map(([milestoneId, m]) => ({
      milestoneId,
      label: m.label,
      trigger: m.trigger,
      reachedTs: m.reachedTs,
      setTs: first.get(milestoneId) ?? 0,
    }))
    .sort((a, b) => b.setTs - a.setTs || (a.milestoneId < b.milestoneId ? 1 : -1));
}

/**
 * What this device knows of the family, for "already happened": the island's buildings and each
 * child's learned skills (a parent's "Mark as learned" counts: it sets `masteredAt`). The count
 * is the milestone rule's own (`learnedSkills`: after a placement reset, what was ever learned).
 */
export function parentFacts(
  island: IslandState,
  learners: readonly Pick<FamilyLearner, 'state' | 'ever'>[],
): UnlockFacts {
  const mastered = learners.map(learnedSkills);
  return {
    ...islandFacts(island),
    skillAtLeast: (skill, level) => level === 'mastered' && mastered.some((m) => m.has(skill)),
    maxMasteredCount: Math.max(0, ...mastered.map((m) => m.size)),
  };
}

export const alreadyTrue = (rule: UnlockRule, facts: UnlockFacts) => evaluateUnlock(rule, facts);

/** Buildings a milestone can wait for: everything a child can build (the Storehouse is there from the start). */
export function buildingChoices(
  buildings: readonly BuildingDef[],
): { id: BuildingId; levels: number[] }[] {
  return buildings
    .filter((b) => b.kind !== 'storehouse')
    .map((b) => ({ id: b.id, levels: b.levels.map((l) => l.level).sort() }));
}

/** Counts above what any child has learned now: a count milestone never opens at once. */
export function countChoices(maxMastered: number): number[] {
  const from = (Math.floor(maxMastered / COUNT_STEP) + 1) * COUNT_STEP;
  const out: number[] = [];
  for (let n = from; n <= COUNT_MAX; n += COUNT_STEP) out.push(n);
  return out;
}

/** The skills of the graph grouped by strand, in graph order. */
export function skillsByStrand(graph: SkillGraph): Map<string, { id: SkillId; name: string }[]> {
  const out = new Map<string, { id: SkillId; name: string }[]>();
  for (const s of Object.values(graph.skills)) {
    const list = out.get(s.strand) ?? [];
    list.push({ id: s.id, name: s.name });
    out.set(s.strand, list);
  }
  return out;
}
