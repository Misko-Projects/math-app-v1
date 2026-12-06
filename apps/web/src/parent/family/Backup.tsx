// Backup in "Family and this device" (02 §4.4, 06 §3): save one JSON file, and restore one. What a
// restore does, from `importBackup`: it merges, all or nothing. Events are added by id, and each
// settings page and child profile keeps the newer copy; nothing on this device is deleted, and
// there is no undo. A file from another family is moved into this family (that is how a device
// set up afresh restores). A damaged or foreign-format file is refused before anything is written.
// New events are queued for sync, so other devices get them when they next sync.

import type { BackupFile } from '@number-island/shared';
import { Panel } from '@number-island/ui';
import { type ChangeEvent, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import {
  BackupError,
  downloadBackup,
  exportBackup,
  type ImportResult,
  importBackup,
  parseBackup,
  readBackupFile,
} from '@/data/backup';
import { Button, Notice } from '../kit';
import { listNames } from '../ParentHome';
import { ConfirmDialog } from '../skills/ConfirmDialog';
import { dayOf } from './Devices';

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export const BACKUP_WORDS = {
  saveHelp:
    'The file holds your children’s names and every answer they have given. Keep it somewhere private.',
  restoreHelp: 'Adds the play and settings from a backup file to this device.',
  merge:
    'Nothing on this device is deleted. Play from the file that isn’t here yet is added, and for each child’s settings and the family’s, the newer copy is kept.',
  mergeAfterRemoval:
    'Nothing else on this device is deleted. Play from the file that isn’t here yet is added, and for each child’s settings and the family’s, the newer copy is kept.',
  otherFamily:
    'This file comes from a different family. Restoring adds its children and their play to this family.',
  sync: 'Other devices get it the next time they sync.',
  noUndo: 'A restore can’t be undone.',
  saveFailed: 'Couldn’t make the backup file. The diagnostics page has the details.',
} as const;

/**
 * The children on this device the file deletes: a child deleted from the family on another device
 * travels in the file as a tombstone, and restoring it deletes the child here with all its play
 * (as the next sync would).
 */
export function removedBy(
  file: BackupFile,
  here: readonly { id: string; name: string }[],
): string[] {
  const gone = new Set(
    file.events
      .filter((e) => e.type === 'child.deleted')
      .map((e) => String((e.payload as { childId: string }).childId).toLowerCase()),
  );
  return here.filter((p) => gone.has(p.id.toLowerCase())).map((p) => p.name);
}

/** What the restore dialog says about a parsed file; `here`: this device's children. */
export function restoreLines(
  file: BackupFile,
  thisFamily: string,
  here: readonly { id: string; name: string }[] = [],
): string[] {
  const names = file.profiles.filter((p) => p.deletedAt === undefined).map((p) => p.name);
  const play = file.events.filter((e) => e.type !== 'child.deleted').length;
  const who = names.length > 0 ? listNames(names) : 'no children';
  const removed = removedBy(file, here);
  const one = removed.length === 1;
  return [
    `Made on ${dayOf(file.exportedAt)}, with ${who} and ${plural(play, 'record')} of play.`,
    ...(file.familyId.toLowerCase() !== thisFamily.toLowerCase() ? [BACKUP_WORDS.otherFamily] : []),
    ...(removed.length > 0
      ? [
          `${listNames(removed)} ${one ? 'was' : 'were'} deleted from the family on another device. Restoring deletes ${one ? 'that child' : 'them'} from this device too, with all ${one ? 'that child’s' : 'their'} play here.`,
          BACKUP_WORDS.mergeAfterRemoval,
        ]
      : [BACKUP_WORDS.merge]),
    BACKUP_WORDS.sync,
    BACKUP_WORDS.noUndo,
  ];
}

/** Why a file was refused; nothing is written in every case (`importBackup` throws first). */
export function refusal(e: unknown): string {
  const code = e instanceof BackupError ? e.code : null;
  const why =
    code === 'not_a_backup'
      ? 'This file isn’t a Number Island backup.'
      : code === 'unsupported_version'
        ? 'This backup was made by a newer version of the game. Update the game, then try again.'
        : code === 'conflict'
          ? 'This file doesn’t match what is on this device.'
          : 'This backup file is damaged.';
  return `${why} Nothing was changed.`;
}

/** The plain-words result of a restore. */
export function restoredLine(r: ImportResult): string {
  const added = r.events.added + r.events.replaced;
  if (added === 0 && r.profiles === 0 && r.settings === 0)
    return 'Everything in this file is already on this device. Nothing changed.';
  const parts = [`${plural(added, 'new record')} of play`];
  if (r.profiles > 0) parts.push(`${plural(r.profiles, 'child', 'children')} added or updated`);
  if (r.settings > 0) parts.push(`${plural(r.settings, 'settings page')} updated`);
  return `Backup restored: ${listNames(parts)}.`;
}

type Note = { tone: 'error' | 'success'; text: string } | null;

export function BackupPanel() {
  const { store } = useAppServices();
  const picker = useRef<HTMLInputElement>(null);
  const restoreButton = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [pending, setPending] = useState<{ text: string; lines: string[] } | null>(null);

  const save = async () => {
    setNote(null);
    setBusy(true);
    try {
      downloadBackup(await exportBackup(store));
    } catch (e) {
      recordDiagnostic('backup.export', e);
      setNote({ tone: 'error', text: BACKUP_WORDS.saveFailed });
    } finally {
      setBusy(false);
    }
  };

  const chosen = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setNote(null);
    try {
      const text = await readBackupFile(f);
      const file = parseBackup(text);
      const [{ familyId }, here] = await Promise.all([store.device(), store.allProfiles()]);
      setPending({ text, lines: restoreLines(file, familyId, here) });
    } catch (err) {
      setNote({ tone: 'error', text: refusal(err) });
      restoreButton.current?.focus();
    }
  };

  const restore = async () => {
    if (!pending) return;
    const { text } = pending;
    setPending(null);
    setBusy(true);
    try {
      setNote({ tone: 'success', text: restoredLine(await importBackup(store, text)) });
    } catch (err) {
      recordDiagnostic('backup.import', err);
      setNote({ tone: 'error', text: refusal(err) });
    } finally {
      setBusy(false);
      restoreButton.current?.focus();
    }
  };

  return (
    <Panel as="section" title="Backup" className="ni-parent-panel">
      <div className="mt-2 flex flex-col gap-4 text-lg">
        <div className="flex flex-col items-start gap-2">
          <Button disabled={busy} onClick={() => void save()}>
            Save a backup file
          </Button>
          <p className="text-base text-ink-soft">{BACKUP_WORDS.saveHelp}</p>
        </div>
        <div className="flex flex-col items-start gap-2">
          <Button
            ref={restoreButton}
            variant="secondary"
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            Restore from a backup file
          </Button>
          <p className="text-base text-ink-soft">{BACKUP_WORDS.restoreHelp}</p>
          <input
            ref={picker}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="backup-file"
            onChange={(e) => void chosen(e)}
          />
        </div>
        {note ? <Notice tone={note.tone}>{note.text}</Notice> : null}
      </div>
      {pending ? (
        <ConfirmDialog
          title="Restore this backup?"
          lines={pending.lines}
          confirm="Restore"
          onCancel={() => {
            setPending(null);
            restoreButton.current?.focus();
          }}
          onConfirm={() => void restore()}
        />
      ) : null}
    </Panel>
  );
}
