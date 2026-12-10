// The AI feedback table the API reads (apps/api/src/ai/feedback/content-table.gen.json) is what the
// built content gives: run `pnpm content:build && pnpm ai:table` after a content change.

import { existsSync, readFileSync } from 'node:fs';
import { readDist } from '@number-island/content/node';
import { describe, expect, it } from 'vitest';
import { AI_TABLE_FILE, aiContentTable, aiContentTableText } from './aiTable';

describe('the AI feedback table', { timeout: 300_000 }, () => {
  const dist = readDist();

  it('is committed and current with the built content (pnpm ai:table)', () => {
    expect(dist, 'run pnpm content:build first').not.toBeNull();
    if (!dist) return;
    expect(existsSync(AI_TABLE_FILE)).toBe(true);
    const fresh = aiContentTableText(aiContentTable(dist));
    // A plain boolean first: a diff of the whole table is too long to read.
    const current = readFileSync(AI_TABLE_FILE, 'utf8') === fresh;
    expect(
      current,
      'apps/api/src/ai/feedback/content-table.gen.json is stale: run pnpm ai:table',
    ).toBe(true);
  });

  it('holds every phrase and the words a phrase bank line uses', () => {
    if (!dist) return;
    const table = aiContentTable(dist);
    expect(Object.keys(table.phrases).length).toBeGreaterThan(100);
    expect(table.phrases['ph.money.dime']).toBe('A dime is worth ten cents.');
    expect(table.words).toContain('starfish');
    expect(table.words).toContain('nib'); // a resident a story names
  });
});
