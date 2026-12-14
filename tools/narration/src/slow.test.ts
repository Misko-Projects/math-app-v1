// Refs #237: a count-word clip ("12 tens") much slower than the rest of its family is flagged,
// and the committed manifest has none.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { audioManifestSchema } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { ROOT } from './cli';
import { countWordMedians, formatSlowClips, SLOW_FACTOR, slowCountClips } from './slow';

/**
 * Count-word clips allowed over the limit, by id, each with the reason it can wait. Empty: every
 * clip the check flagged on main (word.tens-12) was re-rendered in #237.
 */
const ALLOWED_SLOW: ReadonlySet<string> = new Set<string>([]);

const clip = (durationMs: number) => ({ file: 'x.ogg', durationMs });

describe('slow count-word clips (Refs #237)', () => {
  it('groups clips by family and takes each median', () => {
    const medians = countWordMedians({
      'word.tens-1#0': clip(1000),
      'word.tens-2#0': clip(3000),
      'word.small-cubes-1#0': clip(2000),
      'word.small-cubes-2#0': clip(2200),
      'word.small-cubes-3#0': clip(2400),
      // Not count words: a closed word, a later segment, another voice.
      'word.and#0': clip(9000),
      'word.tens-3#1': clip(9000),
      'guide:word.tens-4#0': clip(9000),
    });
    expect(Object.fromEntries(medians)).toEqual({ tens: 2000, 'small-cubes': 2200 });
  });

  it(`flags a clip over ${SLOW_FACTOR}× its family's median, and only that one`, () => {
    const clips = {
      'word.ones-1#0': clip(1500),
      'word.ones-2#0': clip(1600),
      'word.ones-3#0': clip(1700),
      'word.ones-4#0': clip(2549), // 1.5 × 1700 = 2550: not over
      'word.ones-5#0': clip(2700),
      'word.rods-1#0': clip(1800),
    };
    const slow = slowCountClips(clips);
    expect(slow).toEqual([
      { id: 'word.ones-5#0', family: 'ones', durationMs: 2700, medianMs: 1700, limitMs: 2550 },
    ]);
    expect(formatSlowClips(slow)[0]).toContain('word.ones-5#0: 2700 ms');
    // A re-render must get a new URL (a new take), or installed apps keep the cached clip.
    expect(formatSlowClips(slow)[0]).toContain('gemini.takes');
    expect(formatSlowClips(slow)[0]).not.toContain('--only');
  });

  it('the committed manifest has no slow count-word clip', () => {
    const manifest = audioManifestSchema.parse(
      JSON.parse(readFileSync(join(ROOT, 'apps/web/public/audio/manifest.json'), 'utf8')),
    );
    const slow = slowCountClips(manifest.clips).filter((s) => !ALLOWED_SLOW.has(s.id));
    expect(formatSlowClips(slow)).toEqual([]);
  });
});
