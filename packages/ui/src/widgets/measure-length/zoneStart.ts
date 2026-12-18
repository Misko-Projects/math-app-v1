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
 * Binary floating point puts an exact quotient a hair under its whole number (663 / 11.05 is
 * 59.999…, 726 / 80 × 1000 − 1000 is 8074.999…): rounding down allows for that much.
 */
const EPS = 1e-6;

/** Whole px a unit when `units` unit lengths share `span` px: floored, but never a hair short. */
export const fitPx = (span: number, units: number): number => Math.floor(span / units + EPS);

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
  // In thousandths: the distance scaled before dividing, then rounded inwards (allowing for EPS).
  const hi = (Math.floor((zoneW * 1000) / unitPx + EPS) - 1000) / 1000;
  const lo = stacked
    ? Math.max(-1, Math.ceil((-leadPx * 1000) / unitPx - EPS) / 1000)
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
