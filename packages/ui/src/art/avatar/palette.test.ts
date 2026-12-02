import {
  AVATAR_OPTIONS,
  CLOTH_COLORS,
  EYE_COLORS,
  GLASSES,
  HAIR_COLORS,
  SKIN_TONES,
} from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../tokens/tokens';
import { BEAD, CLOTH, edgeOn, FRAME, HAIR, IRIS, MOUTH, SKIN, warmEdgeOn } from './palette';

// Every face part reads on every skin tone (owner: "check each feature's contrast on s01 and s12"):
// by its own felt or by its same-hue edge, at 2:1 (the islanders' bar).
const tones = SKIN_TONES.map((t) => t.id);
const skin = (t: string) => (SKIN[t] as { fill: string }).fill;

describe('avatar felt colours', () => {
  it('has a felt for every option colour', () => {
    for (const t of tones) expect(SKIN[t], t).toBeDefined();
    for (const h of HAIR_COLORS) expect(HAIR[h.id], h.id).toBeDefined();
    for (const e of EYE_COLORS) expect(IRIS[e.id], e.id).toBeDefined();
    for (const c of CLOTH_COLORS) expect(CLOTH[c.id], c.id).toBeDefined();
    for (const g of GLASSES) expect(FRAME[g.id], g.id).toBeDefined();
    expect(AVATAR_OPTIONS.topColor).toBe(CLOTH_COLORS);
  });

  it('keeps brows (every hair colour) at 2:1 on every skin tone', () => {
    for (const t of tones)
      for (const h of HAIR_COLORS) {
        const hair = HAIR[h.id] as string;
        const brow = warmEdgeOn(hair, skin(t)) ?? hair;
        expect(contrastRatio(brow, skin(t)), `${t} ${h.id}`).toBeGreaterThanOrEqual(2);
      }
  });

  it('keeps the eye ring (or its edge) and the bead at 2:1 on every skin tone', () => {
    for (const t of tones)
      for (const e of EYE_COLORS) {
        const iris = IRIS[e.id] as string;
        const shown = edgeOn(iris, skin(t)) ?? iris;
        expect(contrastRatio(shown, skin(t)), `${t} ${e.id}`).toBeGreaterThanOrEqual(2);
      }
  });

  it('keeps the stitched smile and the closed eyes readable on every skin tone', () => {
    for (const t of tones) {
      const mouth = edgeOn(MOUTH.fill, skin(t)) ?? MOUTH.fill;
      expect(contrastRatio(mouth, skin(t)), t).toBeGreaterThanOrEqual(2);
      const lid = edgeOn(BEAD, skin(t), 2.4) ?? BEAD;
      expect(contrastRatio(lid, skin(t)), t).toBeGreaterThanOrEqual(2.4);
    }
  });

  it('draws every glasses frame at 2:1 on the lightest and the deepest skin', () => {
    for (const g of GLASSES)
      for (const t of ['s01', 's12']) {
        expect(
          contrastRatio(FRAME[g.id] as string, skin(t)),
          `${g.id} ${t}`,
        ).toBeGreaterThanOrEqual(2);
      }
  });
});
