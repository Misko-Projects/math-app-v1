import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The Character Creator is not a maths item: a wind-down that arrives while it is open waits for
// the child to leave (Done or Home), then the session ends and the sunset follows (look check 2).

type Listener = (reason: string, s: { sessionId: string }) => void;
const listeners = new Set<Listener>();
const end = vi.fn(async () => {});
let pendingAtOpen: string | null = null;

vi.mock('@/app/session/SessionProvider', () => ({
  useSession: () => ({
    session: { sessionId: 's1' },
    windDown: pendingAtOpen,
    controller: {
      onWindDown: (l: Listener) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
      end,
    },
  }),
}));

const { useWindDownAfter } = await import('./useWindDownAfter');

describe('useWindDownAfter', () => {
  beforeEach(() => {
    listeners.clear();
    end.mockClear();
    pendingAtOpen = null;
  });

  it('keeps a wind-down that arrives while the child works, and hands it over as they leave', () => {
    const onWindDown = vi.fn();
    const { result } = renderHook(() => useWindDownAfter(onWindDown));
    act(() => {
      for (const l of listeners) l('budget', { sessionId: 's1' });
    });
    // Nothing is closed under the child.
    expect(onWindDown).not.toHaveBeenCalled();
    expect(end).not.toHaveBeenCalled();
    // Leaving hands over to the sunset and ends the session.
    expect(result.current()).toBe(true);
    expect(onWindDown).toHaveBeenCalledWith('budget');
    expect(end).toHaveBeenCalledWith('budget');
  });

  it('leaves normally when no wind-down came, and ignores another session’s', () => {
    const onWindDown = vi.fn();
    const { result } = renderHook(() => useWindDownAfter(onWindDown));
    act(() => {
      for (const l of listeners) l('budget', { sessionId: 'other' });
    });
    expect(result.current()).toBe(false);
    expect(onWindDown).not.toHaveBeenCalled();
  });

  it('a wind-down already under way when the screen opened waits too', () => {
    pendingAtOpen = 'quiet-hours';
    const onWindDown = vi.fn();
    const { result } = renderHook(() => useWindDownAfter(onWindDown));
    expect(onWindDown).not.toHaveBeenCalled();
    expect(result.current()).toBe(true);
    expect(onWindDown).toHaveBeenCalledWith('quiet-hours');
  });
});
