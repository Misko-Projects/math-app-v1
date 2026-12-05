import { createHash } from 'node:crypto';
import { resetContent } from '@number-island/engine';
import type { WidgetConfigOf } from '@number-island/shared';
import { afterAll, describe, expect, it } from 'vitest';
import { shippedItems } from '../shippedItems';
import { panParts, planBalance } from './layout';

// The riddle's clue balance (#17 slice 6h) changes no screen that shipped before it: every
// shipped balance template without a clue plans the same pans and the same picture on seeds
// 1–9, at the smallest widget area and at the tablet's, for both age modes. The digest was
// recorded on main before the slice (801c13bb). Change it only when a shipped balance template
// or the balance layout changes on purpose, and say why in the pull request.

type Config = WidgetConfigOf<'balance'>;

const ROOMS = [
  { w: 852, h: 319 },
  { w: 1172, h: 439 },
] as const;
const BUTTON = { 'g1-up': { w: 76, h: 82 }, k: { w: 96, h: 102 } } as const;

/**
 * The digest of every plan, recorded on main before the clue existed (418e6007…), then re-recorded
 * when ALG.07.t1 gained the relational form `_=a+b` (#32 W11): that template's form draw changed on
 * purpose; every other balance template's plans are unchanged (their digest alone matches main's).
 */
const BEFORE = '07f533dfa7a2c5ea5a820df9d55618d181476f413bf0e6af86072f6f632cd38d';

afterAll(() => resetContent());

describe('shipped balance screens', () => {
  it('plan the same pans and picture on seeds 1–9 as before the clue', () => {
    const items = shippedItems('balance', 9).filter(
      (i) => !('clue' in i.widget && (i.widget as { clue?: unknown }).clue),
    );
    expect(items.length).toBeGreaterThan(100);
    const hash = createHash('sha256');
    for (const item of items) {
      const config = item.widget as Config;
      const left = panParts(config, 'left');
      const right = panParts(config, 'right');
      for (const room of ROOMS) {
        for (const ageMode of ['g1-up', 'k'] as const) {
          const p = planBalance({ config, left, right, room, button: BUTTON[ageMode], ageMode });
          hash.update(JSON.stringify([item.templateId, config, left, right, p]));
        }
      }
    }
    expect(hash.digest('hex')).toBe(BEFORE);
  }, 30_000);
});
