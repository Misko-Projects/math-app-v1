// The Settings page's one save line (06 §3 Settings): what was saved on this device, and whether it
// has left it. The two are never mixed up. A settings document carries no mark that it was sent, and
// a sync that was already running when it was written ends later without it. So the proof is a sync
// asked for once the save is written: `syncNow` answers for a run that started after that.

import type { ChildProfile } from '@number-island/shared';
import { useEffect, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { useSyncState } from '@/app/hooks';
import type { SyncOutcome } from '@/data/sync';

/** Where a change saved on this device is now. */
export type Sent = 'never' | 'sending' | 'sent' | 'waiting' | 'stopped' | 'removed';

/** One save: what it was, whose setting (null: the family's), and how it went. */
export interface SaveNote {
  what: string;
  child: Pick<ChildProfile, 'id' | 'name'> | null;
  /** null: the save itself failed, so nothing changed. */
  sent: Sent | null;
}

/** `write` changes a setting of `child`, or of the family when none is given. */
export type Saver = (what: string, write: () => Promise<void>, child?: SaveNote['child']) => void;

export const SENT_WORDS: Record<Sent, string> = {
  never: 'This device does not sync.',
  sending: 'Sending…',
  sent: 'Sent to the island server.',
  waiting: 'Not sent yet, will retry.',
  stopped: 'Not sent yet.',
  removed: 'Not sent: device removed.',
};

/** The line before anything was changed. */
export function idleLine(paired: boolean | undefined): string {
  if (paired) return 'Changes save at once, then sync.';
  return paired === undefined
    ? 'Changes save at once.'
    : `Changes save at once. ${SENT_WORDS.never}`;
}

/** What a sync asked for after the save says about the change. */
export function sentAfter(outcome: SyncOutcome): Sent {
  switch (outcome.kind) {
    case 'synced':
      return 'sent';
    case 'unpaired':
      return 'never';
    case 'revoked':
      return 'removed';
    case 'stopped':
      return 'stopped';
    default:
      return 'waiting';
  }
}

/**
 * Saves, then asks for a sync on a paired device; the save never waits for it. `syncNow('settings')`
 * does not force its way through the backoff after a failed sync, so the change may go with a later
 * run. A later `lastSyncAt` alone does not say so: another tab syncs the same database with a client
 * of its own, and its run may have begun before the save. It only says that it is time to ask again.
 */
export function useSaver(): [Saver, SaveNote | null] {
  const { store, sync } = useAppServices();
  const lastSyncAt = useSyncState()?.lastSyncAt;
  const [note, setNote] = useState<SaveNote | null>(null);
  const seq = useRef(0);

  /** Shows `next` only while its save, the `n`th, is the newest. */
  const show = (n: number, next: SaveNote) => {
    if (n === seq.current) setNote(next);
  };
  const askSync = async (n: number, saved: SaveNote) =>
    show(n, { ...saved, sent: sentAfter(await sync.syncNow('settings')) });

  const waiting = useRef<() => void>(() => {});
  waiting.current = () => {
    if (note?.sent === 'waiting') void askSync(seq.current, note);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: each time a sync has ended
  useEffect(() => waiting.current(), [lastSyncAt]);

  const save: Saver = (what, write, child = null) => {
    const n = ++seq.current;
    write().then(
      async () => {
        const paired = Boolean((await store.device()).deviceToken);
        const saved: SaveNote = { what, child, sent: paired ? 'sending' : 'never' };
        show(n, saved);
        if (paired) await askSync(n, saved);
      },
      (e: unknown) => {
        recordDiagnostic('settings.save', e);
        show(n, { what, child, sent: null });
      },
    );
  };
  return [save, note];
}
