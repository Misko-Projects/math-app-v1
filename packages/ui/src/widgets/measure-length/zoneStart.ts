/**
 * Where a laid unit may start on the measure (#261 review): whole inside the drop zone, so laying
 * one never changes the scale or the zone. Starts are stored in whole thousandths of a unit; the
 * bounds round inwards, so a start at a bound never runs past the zone.
 */
export interface StartBounds {
  /** The furthest start before the start line (unit lengths); -Infinity: no bound. */
  lo: number;
  /** The furthest start a whole unit still ends inside the zone (unit lengths). */
  hi: number;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/**
 * The bounds for a unit `unitPx` long in a zone `zoneW` px long (its content box). Stacked, the
 * zone keeps `leadPx` before the start and a unit may start there (never before -1, the engine's
 * floor); in landscape, a start before the line is left as on main.
 */
export function startBounds(
  zoneW: number,
  unitPx: number,
  leadPx: number,
  stacked: boolean,
): StartBounds {
  const hi = Math.floor((zoneW / unitPx - 1) * 1000) / 1000;
  const lo = stacked
    ? Math.max(-1, Math.ceil((-leadPx / unitPx) * 1000) / 1000)
    : Number.NEGATIVE_INFINITY;
  return { lo, hi };
}

/** `at` moved inside the bounds (stacked, also to whole thousandths). */
export function clampStart(at: number, b: StartBounds, stacked: boolean): number {
  return Math.min(b.hi, Math.max(b.lo, stacked ? r3(at) : at));
}

/**
 * Whether the keyboard's next end-to-end start `want` (whole thousandths) fits: a unit starting
 * there ends inside the zone. Otherwise the row is full and the keyboard lays nothing, since the
 * clamp would put the unit over the one before.
 */
export const endToEndFits = (want: number, b: StartBounds): boolean => want <= b.hi;
