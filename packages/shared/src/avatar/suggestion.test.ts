import { describe, expect, it } from 'vitest';
import type { AvatarSuggestion } from '../avatar';
import { type AnyEventEnvelope, eventSchemas } from '../events';
import { latestSuggestion, SUGGESTION_MAX_AGE_MS, waitingSuggestion } from './suggestion';
import { avatarVisionSchema, suggestionFromVision } from './vision';

// A look from a photo (#24): the fold over `avatar.suggestion`, its strict payload, and the
// provider reply check.

const ADA = '019c0000-0000-7000-8000-00000000a024';
const BEN = '019c0000-0000-7000-8000-00000000b024';
const LOOK: AvatarSuggestion = {
  skinTone: 's04',
  hairStyle: 'curly',
  hairColor: 'auburn',
  eyeColor: 'green',
  eyebrows: 'arched',
  glasses: 'round',
  freckles: true,
};
const S1 = '019c0000-0000-7000-8000-000000005001';
const S2 = '019c0000-0000-7000-8000-000000005002';

let n = 0;
function ev(childId: string, ts: number, payload: Record<string, unknown>): AnyEventEnvelope {
  n += 1;
  return {
    id: `019c0000-0000-7000-8000-${String(n).padStart(12, '0')}`,
    familyId: '019c0000-0000-7000-8000-0000000fa000',
    childId,
    deviceId: '019c0000-0000-7000-8000-0000000de000',
    ts,
    type: 'avatar.suggestion',
    v: 1,
    payload,
    contentVersion: 'test',
  } as AnyEventEnvelope;
}
const offered = (childId: string, ts: number, suggestionId: string, look = LOOK) =>
  ev(childId, ts, { suggestionId, action: 'offered', look });
const closed = (childId: string, ts: number, suggestionId: string, action: string) =>
  ev(childId, ts, { suggestionId, action });

describe('the waiting look (latestSuggestion, waitingSuggestion)', () => {
  it('none offered: null; offered: waiting for that child only', () => {
    expect(latestSuggestion([], ADA)).toBeNull();
    const log = [offered(ADA, 1000, S1)];
    expect(latestSuggestion(log, ADA)).toMatchObject({ suggestionId: S1, state: 'waiting' });
    expect(latestSuggestion(log, BEN)).toBeNull();
    expect(waitingSuggestion(log, ADA, 2000)?.look).toEqual(LOOK);
  });

  it('withdrawn, used and kept each end the wait, and say which', () => {
    for (const action of ['withdrawn', 'used', 'kept'] as const) {
      const log = [offered(ADA, 1000, S1), closed(ADA, 2000, S1, action)];
      expect(latestSuggestion(log, ADA)?.state).toBe(action);
      expect(waitingSuggestion(log, ADA, 3000)).toBeNull();
    }
  });

  it('a newer offer replaces an older one; closing the older one leaves the newer waiting', () => {
    const other = { ...LOOK, hairStyle: 'bob' };
    const log = [
      offered(ADA, 1000, S1),
      offered(ADA, 2000, S2, other),
      closed(ADA, 3000, S1, 'used'),
    ];
    const s = waitingSuggestion(log, ADA, 4000);
    expect(s?.suggestionId).toBe(S2);
    expect(s?.look.hairStyle).toBe('bob');
  });

  it('two tablets: events in any order fold the same (by ts, then id)', () => {
    const log = [
      offered(ADA, 1000, S1),
      closed(ADA, 2000, S1, 'kept'),
      closed(ADA, 2500, S1, 'used'),
    ];
    expect(latestSuggestion(log, ADA)?.state).toBe('used');
    expect(latestSuggestion([...log].reverse(), ADA)?.state).toBe('used');
  });

  it('a look waiting more than 14 days is not opened any more', () => {
    const log = [offered(ADA, 1000, S1)];
    expect(waitingSuggestion(log, ADA, 1000 + SUGGESTION_MAX_AGE_MS - 1)).not.toBeNull();
    expect(waitingSuggestion(log, ADA, 1000 + SUGGESTION_MAX_AGE_MS)).toBeNull();
  });
});

describe('the avatar.suggestion payload is strict (no photo can ride on it)', () => {
  const schema = eventSchemas['avatar.suggestion'];
  it('takes option ids only', () => {
    expect(schema.safeParse({ suggestionId: S1, action: 'offered', look: LOOK }).success).toBe(
      true,
    );
    expect(schema.safeParse({ suggestionId: S1, action: 'used' }).success).toBe(true);
  });
  it('refuses an extra field, a field inside the look, a look on a closing, a non-uuid id', () => {
    for (const bad of [
      { suggestionId: S1, action: 'offered', look: LOOK, photo: '/9j/4AAQ' },
      { suggestionId: S1, action: 'offered', look: { ...LOOK, photo: '/9j/' } },
      { suggestionId: S1, action: 'kept', look: LOOK },
      { suggestionId: 'x'.repeat(500), action: 'used' },
      { suggestionId: S1, action: 'offered' },
    ])
      expect(schema.safeParse(bad).success).toBe(false);
  });
});

describe('the vision reply check (suggestionFromVision)', () => {
  const good = { people: 'one', look: LOOK };
  it('one face and creator ids: the look', () => {
    expect(suggestionFromVision(good)).toEqual(LOOK);
    expect(avatarVisionSchema.safeParse(good).success).toBe(true);
  });
  it('null for anything else', () => {
    for (const bad of [
      {},
      null,
      'a smiling child with curly hair',
      { people: 'none', look: null },
      { people: 'more', look: LOOK },
      { people: 'one', look: null },
      { ...good, age: 6 },
      { ...good, look: { ...LOOK, note: 'free text' } },
      { ...good, look: { ...LOOK, hairStyle: 'mohawk' } },
      { ...good, look: { ...LOOK, skinTone: 's13' } },
      { ...good, look: { ...LOOK, freckles: 'yes' } },
    ])
      expect(suggestionFromVision(bad)).toBeNull();
  });
});
