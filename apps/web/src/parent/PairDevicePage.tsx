// Pair another device (08 §2: `POST /devices/pair/start` → a 6-digit code valid 10 minutes, single
// use). The full device list and revoking live in P01's Devices screen.

import type { PairStartResponse } from '@number-island/shared';
import { Panel } from '@number-island/ui';
import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router';
import { ApiError, describeApiError } from './api';
import { Button, Notice } from './kit';
import { useParentApi, useParentGate } from './ParentContext';

/**
 * How long a code works (08 §2: 10 minutes). The countdown runs from when this device received
 * the code: the server's `expiresAt` is on the server's clock, and a tablet whose clock runs
 * ahead would otherwise show a fresh code as already expired.
 */
export const PAIR_CODE_VALID_MS = 10 * 60 * 1000;

function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function PairDevicePage() {
  const familyAddress = useOutletContext<string | null>();
  const api = useParentApi();
  const gate = useParentGate();
  const [code, setCode] = useState<(PairStartResponse & { shownUntil: number }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useNow();

  const make = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const started = await api.pairStart();
      setCode({ ...started, shownUntil: Date.now() + PAIR_CODE_VALID_MS });
    } catch (e) {
      setCode(null);
      // The server's parent session ended (it lasts 10 minutes from the PIN, 08 §2): close the
      // area so the gate asks again; this page then makes its code.
      if (
        e instanceof ApiError &&
        (e.code === 'unauthorized' || e.code === 'invalid_credentials')
      ) {
        gate.lock();
        return;
      }
      setError(describeApiError(e));
    } finally {
      setBusy(false);
    }
  }, [api, gate]);

  useEffect(() => {
    void make();
  }, [make]);

  const left = code ? Math.max(0, code.shownUntil - now) : 0;
  const expired = code !== null && left === 0;
  const mm = Math.floor(left / 60000);
  const ss = Math.floor((left % 60000) / 1000)
    .toString()
    .padStart(2, '0');

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-4xl font-extrabold">Pair a new device</h1>
      <Panel as="section" title="On the new device">
        <ol className="mt-3 list-decimal space-y-2 pl-6 text-lg">
          <li>
            {familyAddress ? (
              <>
                Open <strong className="[overflow-wrap:anywhere]">{familyAddress}</strong> in
                Chrome.
              </>
            ) : (
              'Open Number Island in Chrome (same Wi-Fi as the server).'
            )}
          </li>
          <li>
            Choose <strong>Join with a code</strong>.
          </li>
          <li>Type the code below.</li>
        </ol>
      </Panel>
      <Panel as="section" title="Your code">
        <div className="mt-4 flex flex-col items-center gap-4 text-center">
          {code && !expired ? (
            <>
              <p className="font-display text-7xl font-extrabold tracking-[0.18em] tabular-nums">
                <span className="sr-only">Pairing code {code.code.split('').join(' ')}</span>
                <span aria-hidden="true" data-testid="pair-code" data-code={code.code}>
                  {code.code.slice(0, 3)}&thinsp;{code.code.slice(3)}
                </span>
              </p>
              <p className="text-lg text-ink-soft" aria-live="polite">
                Works once, for {mm}:{ss} more.
              </p>
            </>
          ) : null}
          {expired ? <Notice tone="info">This code has expired. Make a new one.</Notice> : null}
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button
            variant={code && !expired ? 'secondary' : 'primary'}
            onClick={() => void make()}
            disabled={busy}
          >
            {busy ? 'Making a code…' : 'Make a new code'}
          </Button>
        </div>
      </Panel>
    </div>
  );
}
