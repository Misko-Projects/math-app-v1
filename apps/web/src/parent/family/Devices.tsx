// The family's paired devices (06 §3 Devices, 08 §2): `GET /devices`, and Remove behind the
// confirmation dialog. What a removed device can still do, from the code:
// - the server refuses its token at once (`requireDevice` → `device_revoked`), so it stops syncing
//   (`sync.ts` stops with `revoked`); nothing on it is deleted, so its children can still play;
// - paired again with a code from this family (`joinFamily` allows only the same family), its
//   never-synced events move to the new device id (`adoptFamily`) and sync then.
// This device is never offered: removing it is done from another device.

import type { DeviceInfo } from '@number-island/shared';
import { Panel } from '@number-island/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDeviceRecord } from '@/app/hooks';
import { ApiError } from '../api';
import { Button, Notice } from '../kit';
import { useParentApi } from '../ParentContext';
import { ConfirmDialog } from '../skills/ConfirmDialog';

export type DevicesState =
  | { kind: 'loading' }
  | { kind: 'ready'; devices: DeviceInfo[] }
  | { kind: 'offline' }
  | { kind: 'signed-out' }
  | { kind: 'failed' };

export function failureState(e: unknown): DevicesState {
  if (e instanceof ApiError && e.code === 'network') return { kind: 'offline' };
  if (e instanceof ApiError && e.status === 401) return { kind: 'signed-out' };
  return { kind: 'failed' };
}

export const DEVICE_WORDS = {
  loading: 'Looking for your devices…',
  offline:
    'Can’t reach the island server right now. Your devices show here when this one is online.',
  signedOut:
    'Your parent session has ended. Lock the parent area and open it again to see your devices.',
  failed: 'Couldn’t read your devices. Try again in a moment.',
  unpaired: 'This device isn’t paired with a family, so there is no list to show.',
  thisOne: 'To remove this device, use the parent area on another device.',
  removeLines: [
    'It stops syncing at once.',
    'Your children can still play on it. What they play there stays on that device until you pair it again with a code. Then it syncs, with everything played in between.',
  ],
} as const;

export function dayOf(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
}

export function DevicesPanel() {
  const api = useParentApi();
  const record = useDeviceRecord();
  const paired = Boolean(record?.deviceToken);
  const [state, setState] = useState<DevicesState>({ kind: 'loading' });
  const [asking, setAsking] = useState<DeviceInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  const load = useCallback(() => {
    setState({ kind: 'loading' });
    api.listDevices().then(
      (devices) => setState({ kind: 'ready', devices }),
      (e: unknown) => setState(failureState(e)),
    );
  }, [api]);

  useEffect(() => {
    if (paired) load();
  }, [paired, load]);

  const close = () => {
    setAsking(null);
    opener.current?.focus();
  };

  const remove = async (d: DeviceInfo) => {
    setAsking(null);
    setError(null);
    try {
      await api.revokeDevice(d.id);
      load();
    } catch (e) {
      const s = failureState(e);
      setError(
        s.kind === 'offline'
          ? DEVICE_WORDS.offline
          : s.kind === 'signed-out'
            ? DEVICE_WORDS.signedOut
            : `Couldn’t remove ${d.name}. Try again.`,
      );
      opener.current?.focus();
    }
  };

  const live = state.kind === 'ready' ? state.devices.filter((d) => d.revokedAt === null) : [];
  const removed = state.kind === 'ready' ? state.devices.filter((d) => d.revokedAt !== null) : [];

  return (
    <Panel as="section" title="Your devices" className="ni-parent-panel">
      <div className="mt-2 flex flex-col gap-4 text-lg">
        {!paired ? (
          <p>{DEVICE_WORDS.unpaired}</p>
        ) : state.kind === 'loading' ? (
          <p role="status">{DEVICE_WORDS.loading}</p>
        ) : state.kind !== 'ready' ? (
          <div className="flex flex-col items-start gap-3">
            <Notice tone="info">
              {state.kind === 'offline'
                ? DEVICE_WORDS.offline
                : state.kind === 'signed-out'
                  ? DEVICE_WORDS.signedOut
                  : DEVICE_WORDS.failed}
            </Notice>
            {state.kind !== 'signed-out' ? (
              <Button variant="secondary" onClick={load}>
                Try again
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <ul className="flex flex-col gap-3" aria-label="Paired devices">
              {live.map((d) => {
                const mine = d.id.toLowerCase() === record?.deviceId.toLowerCase();
                return (
                  <li
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper/70 px-4 py-3 ring-2 ring-sand-deep/60"
                  >
                    <div className="flex min-w-0 flex-col">
                      <p className="break-words font-bold">
                        {d.name}
                        {mine ? (
                          <span className="ml-2 rounded-full bg-sea-deep px-3 py-0.5 text-base text-cloud">
                            This device
                          </span>
                        ) : null}
                      </p>
                      <p className="text-base text-ink-soft">
                        Paired {dayOf(d.createdAt)}
                        {d.lastSeenAt !== null ? `. Last connected ${dayOf(d.lastSeenAt)}.` : '.'}
                      </p>
                    </div>
                    {mine ? null : (
                      <Button
                        variant="secondary"
                        aria-label={`Remove ${d.name}`}
                        onClick={(e) => {
                          opener.current = e.currentTarget;
                          setError(null);
                          setAsking(d);
                        }}
                      >
                        Remove
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
            {live.some((d) => d.id.toLowerCase() === record?.deviceId.toLowerCase()) ? (
              <p className="text-base text-ink-soft">{DEVICE_WORDS.thisOne}</p>
            ) : null}
            {removed.length > 0 ? (
              <p className="text-base text-ink-soft">
                Removed:{' '}
                {removed.map((d) => `${d.name} (${dayOf(d.revokedAt as number)})`).join(', ')}.
              </p>
            ) : null}
          </>
        )}
        {error ? <Notice tone="error">{error}</Notice> : null}
      </div>
      {asking ? (
        <ConfirmDialog
          title={`Remove ${asking.name} from your family?`}
          lines={DEVICE_WORDS.removeLines}
          confirm="Remove device"
          onCancel={close}
          onConfirm={() => void remove(asking)}
        />
      ) : null}
    </Panel>
  );
}
