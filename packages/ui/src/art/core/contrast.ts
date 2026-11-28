import {
  artColor,
  contrastRatio,
  FELT_SCENE,
  type FeltSceneColor,
  feltColor,
  type Lighting,
  type PaletteColor,
} from '../../tokens/tokens';

export interface ArtContrastPair {
  use: string;
  fg: PaletteColor;
  bg: PaletteColor;
  /** 4.5 for numerals and controls, 3 for icons, rings and outlines (06 §7). */
  min: 4.5 | 3;
}

/**
 * Every numeral, ring, icon and state-outline pair the island draws on a palette colour, with its
 * 06 §7 threshold. The island is felt (slice 5), so these are measured in the felt palette
 * (feltPairRatio); pairs on the island's own felt pieces (sea, grass, road) are FELT_ISLAND_PAIRS.
 * art.test.ts checks each by day and at sunset; the style guide shows the ratios. Add a row
 * whenever a component draws a new meaningful mark on a new background.
 */
export const ART_CONTRAST_PAIRS: readonly ArtContrastPair[] = [
  { use: 'Road stone numeral', fg: 'ink', bg: 'pebble', min: 4.5 },
  { use: 'Planned stone numeral', fg: 'ink-soft', bg: 'pebble', min: 4.5 },
  { use: 'Counting stone numeral (on its glow)', fg: 'ink', bg: 'sunshine-light', min: 4.5 },
  { use: 'Signpost numeral on its felt plaque', fg: 'ink', bg: 'paper', min: 4.5 },
  { use: 'Next / counting stone ring on sand', fg: 'ink', bg: 'sand', min: 3 },
  { use: 'Flag pole and sparkle outlines on sand', fg: 'ink', bg: 'sand', min: 3 },
  { use: 'Plot marker outline on sand', fg: 'sea-dark', bg: 'sand', min: 3 },
  { use: 'Plot marker plus (navy on cloud)', fg: 'sea-dark', bg: 'cloud', min: 3 },
  { use: 'Selected plot check (cloud on navy)', fg: 'cloud', bg: 'sea-dark', min: 3 },
];

/** A colour the felt island draws with: a palette colour, or one of its own felt pieces. */
export type FeltIslandColor = PaletteColor | `felt-${FeltSceneColor}`;

export interface FeltIslandPair {
  use: string;
  fg: FeltIslandColor;
  bg: FeltIslandColor;
  min: 4.5 | 3;
}

/**
 * The felt island's marks a child reads against what they sit on (slice 5): the stone edges that
 * replace ink outlines, and the marks drawn on the felt grass and road, each ≥ 3:1. art.test.ts
 * checks each by day and at sunset. Scenery boundaries (land on sea, grass on sand) are not marks:
 * they are FELT_SCENERY_EDGES, soft on purpose.
 */
export const FELT_ISLAND_PAIRS: readonly FeltIslandPair[] = [
  { use: 'Stone edge on grass', fg: 'felt-stone-edge', bg: 'felt-grass', min: 3 },
  { use: 'Stone edge on sand', fg: 'felt-stone-edge', bg: 'sand', min: 3 },
  { use: 'Stone edge on the road strip', fg: 'felt-stone-edge', bg: 'felt-road', min: 3 },
  { use: 'Next / counting stone ring on grass', fg: 'ink', bg: 'felt-grass', min: 3 },
  { use: 'Next / counting stone ring on the road strip', fg: 'ink', bg: 'felt-road', min: 3 },
  { use: 'Flag pole and sparkle outlines on grass', fg: 'ink', bg: 'felt-grass', min: 3 },
  { use: 'Plot marker outline on grass', fg: 'sea-dark', bg: 'felt-grass', min: 3 },
];

/**
 * Scenery edges (Orchestrator's rule, felt-5 evidence round 1): the land's under-layer and the
 * grass's edge are soft same-hue edges, about 1.5 to 2:1 against the piece they edge (never a dark
 * outline). art.test.ts holds each in that band by day and at sunset.
 */
export const FELT_SCENERY_EDGES: readonly {
  use: string;
  fg: FeltIslandColor;
  bg: FeltIslandColor;
}[] = [
  { use: 'Land under-layer around the sand', fg: 'felt-land-rim', bg: 'sand' },
  { use: 'Grass edge on the sand', fg: 'felt-grass-edge', bg: 'sand' },
];

/** A felt island colour's hex under a lighting. */
export function feltIslandColor(c: FeltIslandColor, lighting: Lighting): string {
  if (c.startsWith('felt-')) {
    return FELT_SCENE[lighting === 'sunset' ? 'sunset' : 'day'][c.slice(5) as FeltSceneColor];
  }
  return feltColor(c as PaletteColor, lighting);
}

/** The contrast of a pair drawn in felt (the island and its buildings, slice 5). */
export function feltPairRatio(
  p: { fg: FeltIslandColor; bg: FeltIslandColor },
  lighting: Lighting,
): number {
  return contrastRatio(feltIslandColor(p.fg, lighting), feltIslandColor(p.bg, lighting));
}

/**
 * The contrast of a pair under a lighting (the sunset remap applies to both colours). Art is drawn
 * in the legacy art palette pinned on its root (theme.css), so the pair is measured in it.
 */
export function pairRatio(p: Pick<ArtContrastPair, 'fg' | 'bg'>, lighting: Lighting): number {
  return contrastRatio(artColor(p.fg, lighting), artColor(p.bg, lighting));
}
