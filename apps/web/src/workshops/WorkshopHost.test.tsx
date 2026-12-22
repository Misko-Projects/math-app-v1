// What a request brings back to the island when its writes fail (#302): the island is told of every
// piece that is granted, also of one granted later.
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
  const hub = { picked: at.request, placement: null, claim: () => true, complete: at.complete };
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
});

it('decor that cannot be granted is owed; granted later, the island is told of it', async () => {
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
