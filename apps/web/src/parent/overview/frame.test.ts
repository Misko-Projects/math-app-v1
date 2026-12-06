// The parent area's frame: which section a path belongs to (the nav's `aria-current`), and the
// Overview's line about where its numbers come from.

import { describe, expect, it } from 'vitest';
import { PARENT_SECTIONS } from '@/app/parentSections';
import { currentSection } from '../ParentLayout';
import { STALE_SYNC_MS, syncLine } from './ParentOverview';

describe('currentSection', () => {
  it.each([
    ['/parent', 'Overview'],
    ['/parent/', 'Overview'],
    ['/parent/family', 'Family and this device'],
    ['/parent/devices/pair', 'Family and this device'],
    ['/parent/diagnostics', 'Family and this device'],
  ])('%s is in %s', (path, label) => {
    expect(currentSection(path)?.label).toBe(label);
  });

  it('an unknown path is in no section', () => {
    expect(currentSection('/parent/nowhere')).toBeNull();
  });

  it('every section has a label and a page', () => {
    for (const s of PARENT_SECTIONS) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.page.length).toBeGreaterThan(0);
    }
  });
});

describe('syncLine', () => {
  const now = Date.parse('2026-11-18T16:00:00Z');

  it('a device that does not sync', () => {
    expect(syncLine(false, null, now)).toBe('Numbers from this device only: it does not sync.');
  });

  it('a recent sync has no caution', () => {
    expect(syncLine(true, now - 10_000, now)).toBe(
      'Numbers from this device. Last synced just now.',
    );
  });

  it('a sync older than an hour, or none yet, adds the caution', () => {
    expect(syncLine(true, now - 3 * 3_600_000, now)).toBe(
      'Numbers from this device. Last synced 3 hours ago, so newer play on another tablet may not be here yet.',
    );
    expect(syncLine(true, now - STALE_SYNC_MS + 60_000, now)).not.toMatch(/may not be here/);
    expect(syncLine(true, null, now)).toMatch(/has not synced yet, so play on another tablet/);
  });
});
