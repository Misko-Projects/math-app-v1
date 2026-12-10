// Where the parent area keeps AI summaries on this tablet (localStorage, one entry per child and
// week, written by `parent/summary/useWeeklySummary`). Only the forgetting lives here, in the
// store's chunk, so a child's purge also forgets that child's saved summaries. Kept tiny: this
// file is in the initial JS.

export const SAVED_SUMMARY_PREFIX = 'ni.parentSummary.v1:';

/** The key of one child's week: the id in lower case, as `childKey` compares ids. */
export function savedSummaryKey(childId: string, weekStart: string): string {
  return `${SAVED_SUMMARY_PREFIX}${childId.toLowerCase()}:${weekStart}`;
}

/** Forgets the saved summaries of these children (lower-case ids), or every one with no set. */
export function forgetSavedSummaries(children?: ReadonlySet<string>): void {
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(SAVED_SUMMARY_PREFIX) && (!children || children.has(k.split(':')[1] ?? '')))
        localStorage.removeItem(k);
  } catch {
    // A refused storage holds nothing to forget.
  }
}
