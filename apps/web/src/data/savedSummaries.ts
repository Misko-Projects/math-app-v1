// Where the parent area keeps AI summaries on this tablet (localStorage, one entry per child and
// week, written by `parent/summary/useWeeklySummary`). Only the forgetting lives here, in the
// store's chunk, so a child's purge also forgets that child's saved summaries.

export const SAVED_SUMMARY_PREFIX = 'ni.parentSummary.v1:';

/** The key of one child's week: the id in lower case, as `childKey` compares ids. */
export function savedSummaryKey(childId: string, weekStart: string): string {
  return `${SAVED_SUMMARY_PREFIX}${childId.toLowerCase()}:${weekStart}`;
}

/** Forgets the saved summaries of these children (lower-case ids), or every one with no set. */
export function forgetSavedSummaries(children?: ReadonlySet<string>): void {
  try {
    const s = globalThis.localStorage;
    if (!s) return;
    const keys: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const key = s.key(i);
      if (!key?.startsWith(SAVED_SUMMARY_PREFIX)) continue;
      const child = key.slice(SAVED_SUMMARY_PREFIX.length).split(':')[0] ?? '';
      if (!children || children.has(child)) keys.push(key);
    }
    for (const k of keys) s.removeItem(k);
  } catch {
    // A refused storage holds nothing to forget.
  }
}
