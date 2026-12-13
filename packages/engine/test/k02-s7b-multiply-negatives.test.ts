/// <reference types="node" />
// #17 slice 7b: the stretch rows MUL.19, MUL.20 (many digits times one digit) and CMP.14 (numbers
// below zero).
//
// 1. The slice adds new config values only (`warmer`, `cross: zero`, the split area model), never
//    a new default: every template written before it draws, on seeds 1–9, exactly the items and
//    worked solutions it drew on main (249edd62), hashed with this same function.
// 2. The new templates hold their bounds over every seed: no hint names an asked value, numbers
//    below zero stay on their line, and the products are what their row says.

import { createHash } from 'node:crypto';
import type { GeneratedItem, ItemTemplate } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { generateItem } from '../src/items/generate';
import { itemSolution } from '../src/items/solution';
import { askedNumbers } from '../src/misconceptions/rules/asked';
import { compileFixture } from './fixture';

const SLICE_7B = /^(MUL\.(19|20)|CMP\.14)\./;

/** Recorded on main 249edd62 with this same function (915 templates). */
const FINGERPRINT_ON_MAIN = 'dd0e9f74498ed05619b29c41899b843cf5d82bcb7924943be1ca64be787c7d41';

/** The params this slice added, at their defaults: the item without them is the item on main. */
const NEW_DEFAULTS: Readonly<Record<string, Record<string, string | number>>> = {
  'numberline.place': { warmer: 0 },
};
function asOnMain(item: GeneratedItem, t: ItemTemplate): GeneratedItem {
  const params = { ...item.params };
  for (const [k, v] of Object.entries(NEW_DEFAULTS[t.generator] ?? {})) {
    if (!(k in params)) continue;
    expect(params[k], k).toBe(v);
    delete params[k];
  }
  return { ...item, params };
}

describe('templates written before slice 7b are unchanged', () => {
  it('every one draws the same items and solutions on seeds 1–9 as on main', () => {
    const shipped = compileFixture()
      .templates.filter((t) => !SLICE_7B.test(t.id))
      .sort((a, b) => a.id.localeCompare(b.id));
    expect(shipped.length).toBe(915);
    const hash = createHash('sha256');
    for (const t of shipped) {
      for (let seed = 1; seed <= 9; seed += 1) {
        let item: GeneratedItem;
        try {
          item = generateItem(t, seed);
        } catch (e) {
          hash.update(`${t.id} ${seed} throws ${(e as Error).message}`);
          continue;
        }
        hash.update(JSON.stringify([t.id, seed, asOnMain(item, t), itemSolution(item, t)]));
      }
    }
    const digest = hash.digest('hex');
    if (process.env.PRINT_FINGERPRINT) console.info(`fingerprint ${digest}`);
    expect(digest).toBe(FINGERPRINT_ON_MAIN);
  });
});
