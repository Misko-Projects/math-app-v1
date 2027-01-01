import { paint } from './paint';

/**
 * How a request card's small pictures are drawn (#36, #363: a place's emblem, an activity's
 * picture): felt fills with one darker felt edge in a 30-unit box, one unit per CSS px on a 56 px
 * tag, so the 2.6-unit edge is never under 2.5 px.
 */

/** The felt edge's width, in box units (1 unit = 1 CSS px at the smallest tag). */
const E = 2.6;

type Tone = Parameters<typeof paint>[0];

export const edge = (c: Tone) => ({
  stroke: paint(c),
  strokeWidth: E,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
});
export const felt = (fill: Tone, c: Tone) => ({ fill: paint(fill), ...edge(c) });
export const outline = (c: Tone) => ({ fill: 'none', ...edge(c) });
