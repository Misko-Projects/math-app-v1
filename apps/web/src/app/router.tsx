import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { ChildHomePage } from '@/island/ChildHomePage';
import { PlayLayout } from '@/island/PlayLayout';
import { WorkshopHost } from '@/workshops/WorkshopHost';
import { lazyRoute, parentPage } from './lazyRoutes';
import { PARENT_SECTIONS } from './parentSections';
import { ProfilePicker } from './picker/ProfilePicker';
import { RootLayout } from './RootLayout';
import { FIRST_RUN_HOME, RouteError } from './RouteError';
import { StartGate } from './StartGate';

// React Router 7 in library (data) mode (02 §1). Child area: `/` (first-run detection, then the
// Profile Picker), `/play/:childId` (the island while a session runs) and
// `/play/:childId/workshop/:workshopId` (the request the child picked, in its workshop). First run:
// `/welcome`, `/setup` (the Setup Wizard), `/join` (pair with a code). Parent area, behind the
// parent gate: `/parent/*`. Later issues add the island hub, workshops and the rest of the parent
// area.
//
// The initial JS budget covers the app shell and the island (02 §6: ≤ 350 KB gzip). The first-run
// screens and the parent area are neither, so they load on demand (route `lazy`, see lazyRoutes):
// a child's path never waits for them. RootLayout fetches them in the background once the app is
// up, so a page loaded online keeps working offline. A route that still can't load (it was never
// fetched, and the device is offline) shows RouteError, which offers Try again and Back to the
// island.
export const routes: RouteObject[] = [
  {
    path: '/',
    Component: RootLayout,
    errorElement: <RouteError />,
    children: [
      {
        index: true,
        element: (
          <StartGate>
            <ProfilePicker />
          </StartGate>
        ),
      },
      {
        path: 'play/:childId',
        Component: PlayLayout,
        children: [
          { index: true, Component: ChildHomePage },
          { path: 'workshop/:workshopId', Component: WorkshopHost },
          { path: 'pier', lazy: lazyRoute.pier },
          { path: 'festival', lazy: lazyRoute.festival },
          { path: 'festival/turn', lazy: lazyRoute.festivalTurn },
        ],
      },
      { path: 'welcome', lazy: lazyRoute.welcome, handle: FIRST_RUN_HOME },
      { path: 'setup', lazy: lazyRoute.setup },
      { path: 'join', lazy: lazyRoute.join },
      {
        path: 'parent',
        lazy: lazyRoute.parentLayout,
        children: [
          ...PARENT_SECTIONS.map((s) =>
            s.path === ''
              ? { index: true, lazy: parentPage(s.page) }
              : { path: s.deep ? `${s.path}/*` : s.path, lazy: parentPage(s.page) },
          ),
          { path: 'devices/pair', lazy: lazyRoute.pairDevice },
          { path: 'diagnostics', lazy: lazyRoute.diagnostics },
          { path: 'settings/ai-log', lazy: lazyRoute.aiLog },
          { path: 'photo-look', lazy: lazyRoute.photoLook },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
