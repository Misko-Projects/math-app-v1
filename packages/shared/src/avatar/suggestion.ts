import type { AvatarSuggestion } from '../avatar';
import type { AnyEventEnvelope } from '../events';

/*
 * A look from a photo waiting for a child (#24): a fold over the child's `avatar.suggestion` events.
 * The newest `offered` (by ts, then id) is the one that counts; a newer offer replaces an older one.
 * Its state is the last other action written for its id: `withdrawn` (the parent took it back),
 * `used` (the child tapped Done in the creator it opened) or `kept` (the child left without Done).
 * Events are a set union, so two tablets and an older build (which keeps the type opaquely) lose
 * nothing; the worst a second tablet does is open the same look once more before `used` syncs.
 */

export type SuggestionState = 'waiting' | 'withdrawn' | 'used' | 'kept';

export interface SuggestionRecord {
  suggestionId: string;
  look: AvatarSuggestion;
  offeredAt: number;
  state: SuggestionState;
}

/** A waiting look older than this is not opened any more (the parent can send it again). */
export const SUGGESTION_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

const later = (a: AnyEventEnvelope, b: AnyEventEnvelope) =>
  a.ts > b.ts || (a.ts === b.ts && a.id > b.id);

/** The newest look offered to `childId`, with its state; null when none was ever offered. */
export function latestSuggestion(
  events: readonly AnyEventEnvelope[],
  childId: string,
): SuggestionRecord | null {
  const id = childId.toLowerCase();
  let offer: AnyEventEnvelope | null = null;
  for (const e of events) {
    if (e.type !== 'avatar.suggestion' || e.childId?.toLowerCase() !== id) continue;
    const p = e.payload as { action?: unknown };
    if (p.action === 'offered' && (offer === null || later(e, offer))) offer = e;
  }
  if (offer === null) return null;
  const made = offer.payload as { suggestionId: string; look: AvatarSuggestion };
  let closing: AnyEventEnvelope | null = null;
  for (const e of events) {
    if (e.type !== 'avatar.suggestion' || e.childId?.toLowerCase() !== id) continue;
    const p = e.payload as { suggestionId?: unknown; action?: unknown };
    if (p.suggestionId !== made.suggestionId || p.action === 'offered') continue;
    if (closing === null || later(e, closing)) closing = e;
  }
  const state = closing
    ? ((closing.payload as { action: SuggestionState }).action as SuggestionState)
    : 'waiting';
  return { suggestionId: made.suggestionId, look: made.look, offeredAt: offer.ts, state };
}

/** The look waiting for `childId` at `now`, if one is (offered, not closed, under 14 days old). */
export function waitingSuggestion(
  events: readonly AnyEventEnvelope[],
  childId: string,
  now: number,
): SuggestionRecord | null {
  const s = latestSuggestion(events, childId);
  return s && s.state === 'waiting' && now - s.offeredAt < SUGGESTION_MAX_AGE_MS ? s : null;
}
