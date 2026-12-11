// The words of the photo page (#24) that depend only on data, kept pure for the tests.

import type { SuggestionState } from '@number-island/shared';

/** What happened to the last look sent to `name`, in a sentence a parent reads once. */
export function lastLookLine(state: SuggestionState | 'too-old', name: string): string {
  switch (state) {
    case 'too-old':
      return `This look waited two weeks, so ${name} won’t see it now.`;
    case 'waiting':
      return `This look is waiting for ${name}. It opens the next time ${name} comes to the island.`;
    case 'withdrawn':
      return `You took this look back, so ${name} won’t see it.`;
    case 'kept':
      return `${name} chose to keep the old look.`;
    case 'used':
      return `${name} used this look.`;
  }
}

/** How many photos are left today, after a reply. */
export function triesLine(left: number): string {
  if (left <= 0) return 'That was the last photo for today. You can try again tomorrow.';
  return left === 1 ? 'You can try 1 more photo today.' : `You can try ${left} more photos today.`;
}
