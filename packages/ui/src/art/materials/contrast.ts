import type { PaletteColor } from '../../tokens/tokens';
import type { ArtContrastPair } from '../core/contrast';
// The silhouette edges' own contrast is checked in felt on every surface (materials.test.ts).

/**
 * The silhouette colours of each material icon (the `Contour` strokes). Since felt (slice 6) each
 * is drawn as MATERIAL_EDGE_OF[colour]: its own hue, only as dark as 3:1 on every surface icons sit
 * on needs (06 §7, icons ≥ 3:1; materials.test.ts checks it).
 */
export const MATERIAL_EDGES = {
  stone: ['pebble-deep'],
  light: ['sunshine-deep', 'wood-deep'],
  plank: ['wood-deep'],
  gem: ['sea-dark'],
  brick: ['wood-deep'],
  produce: ['wood-deep', 'leaf-dark'],
  bread: ['wood-deep'],
  coin: ['sunshine-deep'],
  ticket: ['ink-soft'],
  glass: ['wood-deep'],
  beam: ['wood-deep'],
  rope: ['wood-deep'],
  flag: ['wood-deep', 'ink-soft'],
  fruit: ['wood-deep', 'leaf-dark'],
} as const satisfies Record<string, readonly PaletteColor[]>;

/**
 * Every material-icon mark and the surface it sits on, with its 06 §7 threshold, checked by day and
 * at sunset (materials.test.ts). Same shape as core/contrast.ts.
 */
export const MATERIAL_CONTRAST_PAIRS: readonly ArtContrastPair[] = [
  { use: 'Ticket boat (sea-deep on the ticket paper)', fg: 'sea-deep', bg: 'paper', min: 3 },
  { use: 'Ticket perforation (ink-soft on paper)', fg: 'ink-soft', bg: 'paper', min: 3 },
  {
    use: 'Beam measuring marks (wood-deep on the timber)',
    fg: 'wood-deep',
    bg: 'sunshine',
    min: 3,
  },
];
