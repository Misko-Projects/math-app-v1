// How a request ends when its screen goes away (#302): what could not be written is kept and made
// again before this tab reloads, and a runner that never started keeps nothing back.
import type { ChildProfile, PlannedRequest } from '@number-island/shared';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { Component, type ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { writesSettled } from '@/app/moduleReload';
import type { ActiveSession } from '@/app/session/SessionController';
import { DataStoreError } from '@/data/store';
import type { RequestSummary } from './TaskRunner';
import { useRequestRunner } from './useRequestRunner';

const createTaskRunner = vi.hoisted(() => vi.fn());
vi.mock('./TaskRunner', () => ({ createTaskRunner }));
vi.mock('./childContext', () => ({ childContext: () => ({}) }));
vi.mock('@/workshops/practice-pier/pierRequest', () => ({ pierPlayable: () => true }));
vi.mock('@/app/diagnostics', () => ({ recordDiagnostic: vi.fn() }));
vi.mock('@/app/session/SessionProvider', () => {
  const controller = {};
  return { useSession: () => ({ controller }) };
});
vi.mock('@/app/AppServices', () => {
  const services = {
    store: { childSettings: async () => ({}), familySettings: async () => ({}) },
    content: { store: { graph: {}, gameData: { residents: [] } }, misconceptions: [] },
  };
  return { useAppServices: () => services };
});

const child = { id: 'ada' } as unknown as ChildProfile;
const session = { sessionId: 's1', budgetMinutes: 15 } as unknown as ActiveSession;
const request = { id: 'r1', workshopId: 'practice-pier' } as unknown as PlannedRequest;
const SUMMARY = { items: 2, reason: 'child-exit', materials: { stone: 2 } };

function Play({ onFinished }: { onFinished: (summary: RequestSummary | null) => unknown }) {
  const runner = useRequestRunner(child, session, request, onFinished);
  return runner ? <p>playing</p> : null;
}

/** The route's error screen: the failed screen is unmounted. */
class Page extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <p>error screen</p> : this.props.children;
  }
}

describe('useRequestRunner: the end of a request whose screen is gone (#302)', () => {
  // The hook loads the real engine; the first load is not what is timed here.
  beforeAll(() => import('@number-island/engine'), 30_000);
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('writes it once, and tells the host', async () => {
    const finish = vi.fn(async () => SUMMARY);
    createTaskRunner.mockReturnValue({ finish });
    const onFinished = vi.fn();
    const screenOf = render(<Play onFinished={onFinished} />);
    await screen.findByText('playing');
    expect(finish).not.toHaveBeenCalled();
    screenOf.unmount();
    expect(await writesSettled()).toBe(true);
    expect(onFinished.mock.calls).toEqual([[SUMMARY]]);
  });

  it('an end that cannot be written is not over: it is made again until it is', async () => {
    let room = false;
    const finish = vi.fn(async () => {
      if (!room) throw new Error('no room');
      return SUMMARY;
    });
    createTaskRunner.mockReturnValue({ finish });
    const onFinished = vi.fn();
    const screenOf = render(<Play onFinished={onFinished} />);
    await screen.findByText('playing');
    screenOf.unmount();
    expect(await writesSettled()).toBe(false);
    // The island gets its request back at once, with nothing made.
    expect(onFinished.mock.calls).toEqual([[null]]);
    room = true;
    expect(await writesSettled()).toBe(true);
    expect(onFinished.mock.calls).toEqual([[null], [SUMMARY]]);
    const calls = finish.mock.calls.length;
    expect(await writesSettled()).toBe(true);
    expect(finish).toHaveBeenCalledTimes(calls);
  });

  it('an end that fails twice is tried a third time, before the host is told', async () => {
    const finish = vi
      .fn(async () => SUMMARY)
      .mockRejectedValueOnce(new Error('busy'))
      .mockRejectedValueOnce(new Error('busy'));
    createTaskRunner.mockReturnValue({ finish });
    const onFinished = vi.fn();
    const screenOf = render(<Play onFinished={onFinished} />);
    await screen.findByText('playing');
    screenOf.unmount();
    expect(await writesSettled()).toBe(true);
    expect(onFinished.mock.calls).toEqual([[SUMMARY]]);
  });

  it('an end written later is never kept from the host', async () => {
    const finish = vi
      .fn(async () => SUMMARY)
      .mockRejectedValueOnce(new Error('no room'))
      .mockRejectedValueOnce(new Error('no room'))
      .mockRejectedValueOnce(new Error('no room'));
    createTaskRunner.mockReturnValue({ finish });
    const onFinished = vi.fn();
    const screenOf = render(<Play onFinished={onFinished} />);
    await screen.findByText('playing');
    screenOf.unmount();
    // The host heard of nothing made, so nothing is written behind its back.
    expect(await writesSettled()).toBe(false);
    expect(finish).toHaveBeenCalledTimes(3);
    expect(await writesSettled()).toBe(true);
    expect(onFinished.mock.calls).toEqual([[null], [SUMMARY]]);
  });

  it('the child was deleted meanwhile: nothing more is owed', async () => {
    const finish = vi.fn(async () => {
      throw new DataStoreError('child_deleted', 'this child was deleted');
    });
    createTaskRunner.mockReturnValue({ finish });
    const screenOf = render(<Play onFinished={vi.fn()} />);
    await screen.findByText('playing');
    screenOf.unmount();
    expect(await writesSettled()).toBe(true);
    const calls = finish.mock.calls.length;
    expect(await writesSettled()).toBe(true);
    expect(finish).toHaveBeenCalledTimes(calls);
  });

  it('what the host pays after it counts as well', async () => {
    createTaskRunner.mockReturnValue({ finish: vi.fn(async () => SUMMARY) });
    let room = false;
    const onFinished = vi.fn(async () => {
      if (!room) throw new Error('no room for the decor');
    });
    const screenOf = render(<Play onFinished={onFinished} />);
    await screen.findByText('playing');
    screenOf.unmount();
    expect(await writesSettled()).toBe(false);
    room = true;
    expect(await writesSettled()).toBe(true);
    expect(onFinished).toHaveBeenCalledTimes(2);
  });

  it('a runner whose own file is gone earned nothing: the page may reload', async () => {
    createTaskRunner.mockImplementation(() => {
      throw new TypeError('Failed to fetch dynamically imported module: /assets/TaskRunner-1.js');
    });
    const onFinished = vi.fn();
    render(
      <Page>
        <Play onFinished={onFinished} />
      </Page>,
    );
    expect(await screen.findByText('error screen')).toBeTruthy();
    // React shows the error screen before it runs the lost screen's cleanup, which writes the end.
    await waitFor(() => expect(onFinished).toHaveBeenCalled());
    expect(await writesSettled()).toBe(true);
    expect(onFinished.mock.calls).toEqual([[null]]);
  });
});
