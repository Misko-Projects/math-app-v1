// The Collection Book's order and cues (05 §5, #25), framework-free. Every Pebbling has one fixed
// place: four chapters in number order, so the pages fill as the family meets them and nothing
// moves. A Pebbling not met yet shows ONE picture of what brings it, read from its own `arrival`
// rule (its home at the level that brings it, the workshop at that level, the road stone, or the
// ferry): never invented, never a count of who is missing.

import type { BuildingId, ResidentDef } from '@number-island/shared';

export type ChapterId = 'small' | 'teens' | 'tens' | 'special';
export const CHAPTERS: readonly ChapterId[] = ['small', 'teens', 'tens', 'special'];

type Def = Pick<ResidentDef, 'id' | 'number' | 'family' | 'arrival'>;

/** Which chapter a Pebbling is in: 0 to 10, 11 to 20, the tens and the Hundred Whale, special. */
export function chapterOf(r: Pick<ResidentDef, 'number' | 'family'>): ChapterId {
  if (r.family === 'fraction' || r.family === 'clock' || r.family === 'coin') return 'special';
  if (r.family === 'hundreds' || (r.number ?? 0) > 20) return 'tens';
  if ((r.number ?? 0) > 10) return 'teens';
  return 'small';
}

const SPECIAL_RANK: Record<string, number> = { fraction: 0, clock: 1, coin: 2 };

/** The Pebblings of `chapter` in book order: by number (specials: Half-Crabs, Clockfish, Coin Clams). */
export function chapterResidents<T extends Def>(residents: readonly T[], chapter: ChapterId): T[] {
  const rank = (r: T) => (chapter === 'special' ? (SPECIAL_RANK[r.family ?? ''] ?? 3) : 0);
  const whale = (r: T) => (r.family === 'hundreds' ? 1 : 0);
  return residents
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => chapterOf(r) === chapter)
    .sort(
      (a, b) =>
        rank(a.r) - rank(b.r) ||
        whale(a.r) - whale(b.r) ||
        (a.r.number ?? 0) - (b.r.number ?? 0) ||
        a.i - b.i,
    )
    .map(({ r }) => r);
}

/** Every Pebbling in book order (chapter by chapter): the order of a page's ◀ ▶. */
export function bookOrder<T extends Def>(residents: readonly T[]): T[] {
  return CHAPTERS.flatMap((c) => chapterResidents(residents, c));
}

/** What brings a Pebbling not met yet: one picture. */
export type ArrivalCue =
  | { kind: 'building'; building: BuildingId; stage: 1 | 2 | 3 }
  | { kind: 'stone'; n: number }
  | { kind: 'ferry' }
  | { kind: 'island' };

const level = (l: number | undefined): 1 | 2 | 3 => (l === 2 || l === 3 ? l : 1);

/** The thing that brings `r`, from its own arrival rule. */
export function arrivalCue(r: Pick<ResidentDef, 'arrival'>): ArrivalCue {
  const { via, home, unlock } = r.arrival;
  if (via === 'start') return { kind: 'island' };
  if ('building' in unlock) return { kind: 'building', building: unlock.building, stage: level(unlock.level) };
  if ('roadLength' in unlock) return { kind: 'stone', n: unlock.roadLength };
  if (via === 'home' && home) return { kind: 'building', building: home, stage: 1 };
  return { kind: 'ferry' };
}

export type TravelCue = ArrivalCue | { kind: 'construction'; building: BuildingId };

/** How it travels (the look check's other variant): a home being built, or the ferry. */
export function travelCue(r: Pick<ResidentDef, 'arrival'>): TravelCue {
  const { via, home } = r.arrival;
  if (via === 'start') return { kind: 'island' };
  if (via === 'home' && home) return { kind: 'construction', building: home };
  return { kind: 'ferry' };
}

/** Where a Pebbling lives, drawn on its page: its home, the ferry's dock, or the island itself. */
export function homeOf(r: Pick<ResidentDef, 'arrival'>): ArrivalCue {
  const { via, home } = r.arrival;
  if (via === 'start') return { kind: 'island' };
  if (home) return { kind: 'building', building: home, stage: 1 };
  return { kind: 'ferry' };
}

/** The lines the book plays, one per tap and in turn (not `thanks`: no help was just given). */
export const BOOK_LINES = ['hello', 'likes', 'dislikes', 'home'] as const;
