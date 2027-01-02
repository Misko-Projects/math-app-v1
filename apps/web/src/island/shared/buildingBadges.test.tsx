// Who made the materials is shown on the map for the Lighthouse alone (#369, a pilot): every other
// building and shared project keeps the badges of who placed it and who paid.

import type { ChildProfile, IslandState } from '@number-island/shared';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { CHILD_G2, CHILD_K, fixtureContent, profile } from '@/data/store.test-support';
import { BuildingBadges, familyMembers } from './family';

afterEach(cleanup);

const { gameData } = fixtureContent();
const members = familyMembers([
  { ...profile(CHILD_K, 'K', 'Fern'), createdAt: 1 } as ChildProfile,
  { ...profile(CHILD_G2, '2', 'Moss'), createdAt: 2 } as ChildProfile,
]);
const shared = gameData.buildings.filter((b) => b.shared).map((b) => b.id);

it.each(shared)('%s', (id) => {
  render(
    <BuildingBadges
      map={null}
      members={members}
      gameData={gameData}
      island={{ projects: {} } as Pick<IslandState, 'projects'>}
      buildings={[{ instanceId: id, buildingId: id, plot: [0, 0], placedBy: CHILD_K }]}
      inventory={{ projectMakers: Object.fromEntries(shared.map((s) => [s, [CHILD_G2]])) }}
    />,
  );
  expect(document.querySelector(`[data-built-by="${id}"]`)?.getAttribute('data-children')).toBe(
    id === 'lighthouse' ? `${CHILD_K} ${CHILD_G2}` : CHILD_K,
  );
});

it('there are other shared projects to tell apart', () => {
  expect(shared).toContain('lighthouse');
  expect(shared.length).toBeGreaterThan(1);
});
