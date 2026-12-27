import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  added,
  closed,
  type HomeMoment,
  initialMoments,
  MAX_AFTER_REQUEST,
  MOMENT_RANK,
  type MomentQueueState,
  next,
  requestReturned,
} from './homeMoments';

const mastery: HomeMoment = { kind: 'mastery', skills: ['ADD.01' as never], workshopId: 'bakery' };
const jar: HomeMoment = { kind: 'jar-full', places: 5, shells: 5 };
const arrival = (id: string): HomeMoment => ({ kind: 'arrival', ids: [id as never] });
const festivalDone: HomeMoment = { kind: 'festival-done', occurrence: 1 };
const gift: HomeMoment = { kind: 'gift', giftId: 'g' };
const chest = (id: string): HomeMoment => ({ kind: 'milestone', milestoneId: id });

/** Shows and closes cards until nothing is left, the home free throughout. */
function drain(s: MomentQueueState): HomeMoment[] {
  const shown: HomeMoment[] = [];
  for (let i = 0; i < 20; i++) {
    const n = next(s);
    if (n.current === null) return shown;
    shown.push(n.current);
    s = closed(n);
  }
  return shown;
}

describe('the home moments queue (#25)', () => {
  it('shows the child’s own work first: mastery, then the full jar, then arrivals', () => {
    let s = added(initialMoments, arrival('hobb'));
    s = requestReturned(s, [jar, mastery]);
    expect(drain(s).map((m) => m.kind)).toEqual(['mastery', 'jar-full']);
  });

  it('the family’s finished event comes after the child’s own work and before arrivals', () => {
    let s = added(initialMoments, arrival('hobb'));
    s = added(s, festivalDone);
    expect(drain(s).map((m) => m.kind)).toEqual(['festival-done', 'arrival']);
    // After a request, mastery and the jar fill the two places and the event card is dropped
    // here; the island adds it again on its next opening until this child has seen it.
    s = requestReturned(initialMoments, [festivalDone, jar, mastery]);
    expect(drain(s).map((m) => m.kind)).toEqual(['mastery', 'jar-full']);
    s = requestReturned(initialMoments, [festivalDone, jar]);
    expect(drain(s).map((m) => m.kind)).toEqual(['jar-full', 'festival-done']);
  });

  it('never two at once: next() does nothing while a card shows', () => {
    const s = next(requestReturned(initialMoments, [mastery, jar]));
    expect(s.current?.kind).toBe('mastery');
    expect(next(s)).toBe(s);
  });

  it('after one request at most two cards; the rest are dropped and never come back', () => {
    let s = requestReturned(initialMoments, [mastery, jar]);
    s = added(s, arrival('tenley'));
    expect(drain(s)).toHaveLength(MAX_AFTER_REQUEST);
    // A dropped arrival does not replay later, when a building brings a newcomer.
    const later = added({ ...initialMoments }, arrival('hobb'));
    expect(drain(later).map((m) => (m.kind === 'arrival' ? m.ids[0] : m.kind))).toEqual(['hobb']);
  });

  it('what comes in late while the window is open shares it: no kind again, two cards at most', () => {
    // It waits beside the first one's cards, or comes in while they show.
    const waiting = requestReturned(requestReturned(initialMoments, [mastery, jar]), [
      jar,
      mastery,
    ]);
    expect(drain(waiting).map((m) => m.kind)).toEqual(['mastery', 'jar-full']);
    const showing = requestReturned(next(requestReturned(initialMoments, [mastery])), [
      mastery,
      jar,
    ]);
    expect(drain(closed(showing)).map((m) => m.kind)).toEqual(['jar-full']);
    // The window over, the next arrival has its own.
    const over = next(closed(next(requestReturned(initialMoments, [mastery]))));
    expect(over.shownAfterRequest).toBeNull();
    expect(drain(requestReturned(over, [mastery])).map((m) => m.kind)).toEqual(['mastery']);
  });

  it('the window stays open while something late is expected, and ends once it is in', () => {
    const shown = closed(next(requestReturned(initialMoments, [mastery])));
    const waits = next(shown, true);
    expect(waits.shownAfterRequest).toBe(1);
    // Nothing changes while it waits (the island does not draw again and again).
    expect(next(waits, true)).toBe(waits);
    expect(drain(requestReturned(waits, [mastery, jar])).map((m) => m.kind)).toEqual(['jar-full']);
    expect(next(waits).shownAfterRequest).toBeNull();
    // No window opens for it, and a card that waits is not held back.
    expect(next(initialMoments, true).shownAfterRequest).toBeNull();
    expect(next(added(initialMoments, jar), true).current).toEqual(jar);
  });

  it('a mastery known after two other cards still shows; a full jar then does not', () => {
    let s = added(requestReturned(initialMoments, [festivalDone]), arrival('a'));
    s = closed(next(closed(next(s))));
    expect(s.shownAfterRequest).toBe(MAX_AFTER_REQUEST);
    expect(drain(requestReturned(s, [mastery, jar])).map((m) => m.kind)).toEqual(['mastery']);
    // Not twice in one window.
    const twice = requestReturned(requestReturned(s, [mastery]), [mastery]);
    expect(drain(twice).map((m) => m.kind)).toEqual(['mastery']);
  });

  it('outside a request’s window, arrivals simply wait their turn', () => {
    let s = added(initialMoments, arrival('a'));
    s = added(s, arrival('b'));
    s = added(s, arrival('c'));
    expect(drain(s)).toHaveLength(3);
  });

  it('a grown-up’s gift and chests are never dropped nor counted; two chests show one after the other', () => {
    let s = requestReturned(initialMoments, [jar, mastery, arrival('a')]);
    s = added(s, chest('m1'));
    s = added(s, chest('m2'));
    s = added(s, gift);
    expect(drain(s)).toEqual([gift, mastery, chest('m1'), chest('m2'), jar]);
  });

  it('property: never more than two of the request’s cards, in rank order; treats all shown', () => {
    const momentArb = fc.constantFrom<HomeMoment>(
      mastery,
      jar,
      festivalDone,
      arrival('x'),
      gift,
      chest('m1'),
      chest('m2'),
    );
    fc.assert(
      fc.property(
        fc.array(momentArb, { maxLength: 6 }),
        fc.array(momentArb, { maxLength: 4 }),
        (brought, extra) => {
          let s = requestReturned(initialMoments, brought);
          for (const m of extra) s = added(s, m);
          const shown = drain(s);
          const treat = (m: HomeMoment) => m.kind === 'gift' || m.kind === 'milestone';
          expect(shown.filter((m) => !treat(m)).length).toBeLessThanOrEqual(MAX_AFTER_REQUEST);
          // Every treat, the same one added again while it waits counted once.
          const treats = brought.filter(treat).map((m) => JSON.stringify(m));
          for (const m of extra.filter(treat))
            if (!treats.includes(JSON.stringify(m))) treats.push(JSON.stringify(m));
          expect(shown.filter(treat)).toHaveLength(treats.length);
          const ranks = shown.map((m) => MOMENT_RANK[m.kind]);
          expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
        },
      ),
    );
  });
});

describe('the same moment added again while it waits or shows is one card (Refs #36)', () => {
  it('the event’s end added twice (its sign mounted twice) shows once; a different one still joins', () => {
    let s = added(initialMoments, festivalDone);
    s = added(s, { kind: 'festival-done', occurrence: 1 });
    expect(s.queue).toHaveLength(1);
    s = next(s);
    // Added again while it shows: still one.
    s = added(s, { kind: 'festival-done', occurrence: 1 });
    s = added(s, { kind: 'festival-done', occurrence: 2 });
    expect(drain(closed(s))).toEqual([{ kind: 'festival-done', occurrence: 2 }]);
  });
});
