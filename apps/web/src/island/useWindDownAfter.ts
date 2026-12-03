// The wind-down on a screen where the child is making something that is not a maths item (the
// Character Creator): when the session's budget, the daily cap or quiet hours arrive, nothing is
// closed under the child. The reason is kept; when the child leaves (Done or Home) the session
// ends and the sunset follows (look check: "wind-down never throws away a child's work").

import { useCallback, useEffect, useRef } from 'react';
import { recordDiagnostic } from '@/app/diagnostics';
import type { WindDownReason } from '@/app/session/SessionController';
import { useSession } from '@/app/session/SessionProvider';

/**
 * Returns `leave`: call it as the child leaves. It hands over to the wind-down and returns true
 * when one arrived while the screen was open (or before it opened), else returns false.
 */
export function useWindDownAfter(onWindDown: (reason: WindDownReason) => void): () => boolean {
  const { session, controller, windDown } = useSession();
  const sessionId = session?.sessionId ?? '';
  const pending = useRef<WindDownReason | null>(windDown);
  useEffect(
    () =>
      controller.onWindDown((reason, s) => {
        if (s.sessionId === sessionId) pending.current = reason;
      }),
    [controller, sessionId],
  );
  return useCallback(() => {
    const reason = pending.current;
    if (reason === null || sessionId === '') return false;
    pending.current = null;
    onWindDown(reason);
    void controller.end(reason).catch((e) => recordDiagnostic('session.end', e));
    return true;
  }, [controller, sessionId, onWindDown]);
}
