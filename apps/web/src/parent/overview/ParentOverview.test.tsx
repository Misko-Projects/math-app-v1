import type { ChildId } from '@number-island/shared';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { savedSummaryKey } from '@/data/savedSummaries';
import { CHILD_K, profile } from '@/data/store.test-support';
import type { ParentApi } from '../api';
import { ParentContextForTests } from '../ParentContext';
import { NO_PLAY_SOURCE, SUMMARY_TITLE, TEMPLATE_SOURCE } from '../summary/WeeklySummary';
import { NO_ALERTS, noPlayText, noStepText } from './model';
import { ParentOverview } from './ParentOverview';

// The Overview with a real store, for a child who has not played yet.

const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
});

describe('<ParentOverview> before the first session', () => {
  it('still shows the skills a parent marked as learned this week (#23)', async () => {
    const device = testDevice();
    restore = device.enableLiveQueries();
    const app = await device.boot();
    booted.push(app);
    await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Mia'), createdAt: 1 });
    await app.store.append(
      'skill.override',
      { skillId: 'CNT.01', to: 'mastered' },
      { childId: CHILD_K as ChildId },
    );
    const router = createMemoryRouter([{ path: '/parent', element: <ParentOverview /> }], {
      initialEntries: ['/parent'],
    });
    render(
      <AppProviders services={app}>
        <ParentContextForTests api={{} as ParentApi}>
          <RouterProvider router={router} />
        </ParentContextForTests>
      </AppProviders>,
    );
    expect(await screen.findByText(noPlayText('Mia'))).toBeTruthy();
    const marked = await screen.findByTestId('marked-this-week');
    expect(marked.textContent).toMatch(/^You marked 1 skill as learned this week: .+\.$/);
    expect(marked.querySelector('a[href="/parent/skills/CNT/CNT.01"]')).toBeTruthy();
    // Nothing is known about a next skill yet: one plain line, and no skill or idea (#295).
    expect(screen.getByText(NO_ALERTS)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Things to know' })).toBeNull();
    const step = screen.getByRole('heading', { name: 'Next step' }).closest('section');
    expect(step?.textContent).toBe(`Next step${noStepText('Mia')}`);
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles.slice(0, 2)).toEqual(['Next step', SUMMARY_TITLE]);
  });

  it('with the weekly summary switched off (here or on another tablet), forgets the saved AI wording', async () => {
    localStorage.setItem(savedSummaryKey(CHILD_K, '2026-11-02'), '{}');
    const device = testDevice();
    restore = device.enableLiveQueries();
    const app = await device.boot();
    booted.push(app);
    await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Mia'), createdAt: 1 });
    const router = createMemoryRouter([{ path: '/parent', element: <ParentOverview /> }], {
      initialEntries: ['/parent'],
    });
    render(
      <AppProviders services={app}>
        <ParentContextForTests api={{} as ParentApi}>
          <RouterProvider router={router} />
        </ParentContextForTests>
      </AppProviders>,
    );
    expect(await screen.findByText(noPlayText('Mia'))).toBeTruthy();
    await waitFor(() =>
      expect(localStorage.getItem(savedSummaryKey(CHILD_K, '2026-11-02'))).toBeNull(),
    );
  });
});

describe('<ParentOverview> the weekly summary’s source line', () => {
  it('a week with a session but no whole minute of play still says it was made from that play', async () => {
    const device = testDevice();
    restore = device.enableLiveQueries();
    const app = await device.boot();
    booted.push(app);
    await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Mia'), createdAt: 1 });
    // Wednesday of last week (the test clock stands on Wednesday 18 November 2026): a session
    // starts and nothing is played, so last week has play but rounds to 0 minutes.
    const today = device.clock.now();
    device.clock.set(today - 7 * 86_400_000);
    await app.session.start(CHILD_K);
    device.clock.set(today);
    const router = createMemoryRouter([{ path: '/parent', element: <ParentOverview /> }], {
      initialEntries: ['/parent'],
    });
    render(
      <AppProviders services={app}>
        <ParentContextForTests api={{} as ParentApi}>
          <RouterProvider router={router} />
        </ParentContextForTests>
      </AppProviders>,
    );
    const card = await screen.findByTestId('weekly-summary');
    expect(card.textContent).toContain(TEMPLATE_SOURCE);
    expect(card.textContent).not.toContain(NO_PLAY_SOURCE);
  });
});
