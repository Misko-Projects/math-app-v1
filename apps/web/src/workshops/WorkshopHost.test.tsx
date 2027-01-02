// What a request brings back to the island when its writes fail (#302): nothing is granted behind
// the island's back, and what could not be written is owed.
import type { PlannedRequest } from '@number-island/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RequestSummary } from '@/runner/TaskRunner';
import { WorkshopHost } from './WorkshopHost';

const at = vi.hoisted(() => ({
  /** `onFinished` of the hook, called as it is once the screen is gone. */
  finished: null as null | ((summary: unknown) => Promise<void>),
  append: vi.fn(),
  complete: vi.fn(),
  /** The Lighthouse's code, once the island has loaded it (#369). */
  lamp: {
    current: null as null | {
      delivered: (session: unknown, request: unknown, materials: unknown) => Promise<unknown>;
    },
  },
  request: {
    id: 'r1',
    workshopId: 'practice-pier',
    reward: { materials: { stone: 2 }, decor: ['telescope'] },
  },
  summary: { items: 2, reason: 'complete', materials: { stone: 2 } },
}));
vi.mock('@/app/diagnostics', () => ({ recordDiagnostic: vi.fn() }));
vi.mock('@/app/AppServices', () => {
  const services = { audio: {}, content: {}, store: { append: at.append } };
  return { useAppServices: () => services, ChildUi: (p: { children: unknown }) => p.children };
});
vi.mock('@/app/session/SessionProvider', () => {
  const session = { childId: 'ada', sessionId: 's1' };
  return { useSession: () => ({ session }) };
});
vi.mock('@/data/hooks', () => {
  const profiles = [{ id: 'ada', grade: 'K', guide: 'shelly', avatar: {} }];
  return { useProfiles: () => profiles };
});
vi.mock('@/island/hub', () => {
  const hub = {
    picked: at.request,
    placement: null,
    claim: () => true,
    complete: at.complete,
    lamp: at.lamp,
  };
  return { useHub: () => hub };
});
vi.mock('@/island/requestMoments', () => ({ requestMoments: async () => ({}) }));
vi.mock('@/runner/useRequestRunner', () => {
  const runner = { finish: async () => at.summary };
  return {
    useRequestRunner: (_c: unknown, _s: unknown, _r: PlannedRequest, onFinished: never) => {
      at.finished = onFinished;
      return runner;
    },
  };
});
vi.mock('./registry', () => {
  const workshop = { load: async () => ({ default: () => <p>playing</p> }) };
  return { workshopFor: () => workshop };
});

const summary = at.summary as unknown as RequestSummary;
/** What the island was told, in order. */
const told = () =>
  at.complete.mock.calls.map(([r]) => ({ materials: r.materials, decor: r.decor }));

beforeEach(async () => {
  const router = createMemoryRouter(
    [{ path: '/play/:childId/workshop/:workshopId', element: <WorkshopHost /> }],
    { initialEntries: ['/play/ada/workshop/practice-pier'] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByText('playing');
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  at.lamp.current = null;
});

it('decor that cannot be granted is owed, and the next call grants it, once', async () => {
  at.append
    .mockRejectedValueOnce(new Error('no room'))
    .mockRejectedValueOnce(new Error('no room'))
    .mockResolvedValue({});
  await expect(at.finished?.(summary)).rejects.toThrow('no room');
  // Nothing is granted after the island was told: this is all it shows and all there is.
  expect(at.append).toHaveBeenCalledTimes(2);
  expect(told()).toEqual([{ materials: { stone: 2 }, decor: [] }]);
  await at.finished?.(summary);
  expect(told().at(-1)).toEqual({ materials: { stone: 2 }, decor: ['telescope'] });
  // Once granted, never again.
  await at.finished?.(summary);
  expect(at.append).toHaveBeenCalledTimes(3);
});

it('a request whose end is not written grants no decor yet', async () => {
  at.append.mockResolvedValue({});
  await at.finished?.(null);
  expect(at.append).not.toHaveBeenCalled();
  expect(told()).toEqual([{ materials: {}, decor: [] }]);
});

it('what the materials did for the Lighthouse comes with the result, by what really arrived', async () => {
  at.append.mockResolvedValue({});
  const delivery = { line: 'ui.project.lighthouse.more' };
  const delivered = vi.fn(async () => delivery);
  at.lamp.current = { delivered };
  await at.finished?.(summary);
  expect(delivered.mock.calls).toEqual([
    [expect.objectContaining({ sessionId: 's1' }), at.request, { stone: 2 }],
  ]);
  expect(at.complete).toHaveBeenCalledTimes(1);
  expect(at.complete.mock.calls[0]?.[0].lighthouse).toBe(delivery);
});

it.each([
  ['its code is not there: it is not waited for', null],
  ['the materials are no help', { delivered: async () => null }],
])('the result is the general one when %s', async (_name, lamp) => {
  at.append.mockResolvedValue({});
  at.lamp.current = lamp;
  await at.finished?.(summary);
  expect(told()).toEqual([{ materials: { stone: 2 }, decor: ['telescope'] }]);
  expect(at.complete.mock.calls[0]?.[0].lighthouse ?? null).toBeNull();
});
