// What decorate mode writes (02 §5.2: `decor.placed`, `decor.moved`, `decor.removed`). Each change is
// checked inside the transaction that writes it, on the island and the collection as they are then:
// nothing that arrives by sync can come between, so it never places a piece the family does not own
// or one on plots that were taken meanwhile. A refusal writes nothing.
//
// Taking the last change back (#285) writes the same events. It is refused (`late`) unless that
// change is still the last word on the piece: the family owns it, no other event has touched it
// since, it stands where the change left it, and its old plot is free. So it never undoes what
// somebody else did. Nor is it written unless it is later than the change by the device's clock (it
// was set back): the island goes by the events' times, and an older one would change nothing.

import type { ChildId, EventPayloads, GameData, Plot } from '@number-island/shared';
import type { DataStore } from '@/data/store';
import { decorAnchors, decorItems } from './rules';
import type { DecorAct, DecorAnswer, DecorRefusal } from './state';

type Store = Pick<DataStore, 'island' | 'collection' | 'appendBatch' | 'eventsOfType'>;
type Data = Pick<GameData, 'island' | 'buildings' | 'decor'>;

const DECOR_EVENTS = ['decor.placed', 'decor.moved', 'decor.removed'] as const;
type DecorEvent = {
  [T in (typeof DECOR_EVENTS)[number]]: { type: T; payload: EventPayloads[T] };
}[(typeof DECOR_EVENTS)[number]];
/** What to write, and where the piece stands before it; or why not. */
type Checked = { event: DecorEvent; from: Plot | null } | DecorRefusal;

const same = (a: Plot | null, b: Plot | null) =>
  a === b || (a !== null && b !== null && a[0] === b[0] && a[1] === b[1]);

export async function changeDecor(
  store: Store,
  gameData: Data,
  childId: ChildId,
  act: DecorAct,
): Promise<DecorAnswer> {
  const undo = act.act === 'undo' ? act.change : null;
  const instanceId = act.act === 'undo' ? act.change.instanceId : act.instanceId;
  const to = undo ? undo.from : act.act === 'put' ? act.plot : null;

  /** `at`: the time the event gets, known once it is being written. */
  const check = async (at = Number.POSITIVE_INFINITY): Promise<Checked> => {
    const island = await store.island();
    const items = decorItems(gameData, island, await store.collection());
    const item = items.find((i) => i.instanceId === instanceId);
    const known = instanceId in island.decor;
    if (!item || (to === null && !known)) return undo ? 'late' : 'gone';
    if (undo) {
      const log = await store.eventsOfType(DECOR_EVENTS);
      const last = log.findLast(
        (e) => (e.payload as DecorEvent['payload']).instanceId === instanceId,
      );
      if (last?.id !== undo.eventId || at <= last.ts || !same(item.pos, undo.to)) return 'late';
    }
    const from = item.pos;
    if (to === null) return { event: { type: 'decor.removed', payload: { instanceId } }, from };
    if (!decorAnchors(gameData, island, items, item).some((p) => same(p, to)))
      return undo ? 'late' : 'taken';
    const pos: Plot = [to[0], to[1]];
    return {
      event: known
        ? { type: 'decor.moved', payload: { instanceId, pos } }
        : { type: 'decor.placed', payload: { instanceId, decorId: item.def.id, pos } },
      from,
    };
  };

  for (;;) {
    // Asked before as well: the event's type has to be known to begin.
    const before = await check();
    if (typeof before === 'string') return { ok: false, why: before };
    const asked: Checked[] = [];
    try {
      const [written] = await store.appendBatch([before.event], {
        childId,
        guard: async (at) => {
          const now = await check(at);
          asked.push(now);
          if (typeof now === 'string' || now.event.type !== before.event.type)
            throw new Error('decor refused');
        },
      });
      const { from } = asked.at(-1) as Exclude<Checked, DecorRefusal>;
      return { ok: true, change: { instanceId, from, to, eventId: written?.id ?? '' } };
    } catch (error) {
      const now = asked.at(-1);
      if (typeof now === 'string') return { ok: false, why: now };
      // A sync came between that asks for another event (placed instead of moved): once more.
      if (now === undefined || now.event.type === before.event.type) throw error;
    }
  }
}
