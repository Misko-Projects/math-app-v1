import type { PaletteColor } from '../../tokens/tokens';
import type { DecorGround } from './felt';

/**
 * The felt marks that make a decoration read as what it is on the island (slice 7): thin parts a
 * child sees as the thing itself (posts, poles, strings, the lamp's housing). Decor is scenery the
 * child chose (slice 6's islander rule): each mark's felt holds 2:1 by itself on the grounds it
 * stands on, by day and at sunset, so it needs no edge. Bigger pieces get their edge from
 * DECOR_EDGE (decor/felt.tsx) wherever their felt alone is under 2:1. decor.test.ts checks both.
 * Decor is not math-relevant: nothing here carries the 3:1 or 4.5:1 of a mark a child counts.
 */
export interface DecorFeltMark {
  use: string;
  fg: PaletteColor;
  grounds: readonly DecorGround[];
  min: 2;
}

export const DECOR_FELT_MARKS: readonly DecorFeltMark[] = [
  {
    use: 'Lamp and moon-lamp posts, bases and lantern housings (navy felt)',
    fg: 'sea-dark',
    grounds: ['sand', 'grass'],
    min: 2,
  },
  {
    use: 'Flag pole, kite string, lantern and bunting strings, chime cords (wood-deep)',
    fg: 'wood-deep',
    grounds: ['sand', 'grass'],
    min: 2,
  },
  {
    use: 'Palm frond edge, bush and arch leaves (leaf-deep)',
    fg: 'leaf-deep',
    grounds: ['sand', 'grass'],
    min: 2,
  },
  { use: 'Drum, rainbow and flag felt (coral) on sand', fg: 'coral', grounds: ['sand'], min: 2 },
];
