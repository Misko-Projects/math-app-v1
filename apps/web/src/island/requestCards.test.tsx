// The island's request cards (#33 W13): what a card draws of what a request makes, which card
// pulses, and that a material card is drawn exactly as it was before the Puzzle Tower.

import { createHash } from 'node:crypto';
import type { PlannedRequest } from '@number-island/shared';
import {
  buildingArtFor,
  placeEmblemId,
  type RequestCardInfo,
  RequestColumn,
  UiProvider,
} from '@number-island/ui';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { routeRequest, WORKSHOPS } from '@/workshops/registry';
import {
  placementHosts,
  recommendedRequest,
  requestPictures,
  requestPlace,
  rewardWords,
} from './requestCards';

afterEach(cleanup);

const gameData = {
  materials: [
    { id: 'plank', name: 'game.material.plank', art: 'material/plank' },
    { id: 'gem', name: 'game.material.gem', art: 'material/gem' },
  ],
  decor: [
    { id: 'star-statue', art: 'decor/star-statue', footprint: [1, 1], source: 'puzzle' },
    { id: 'moon-lamp', art: 'decor/moon-lamp', footprint: [1, 1], source: 'puzzle' },
  ],
} as never;

const reward = (r: Partial<PlannedRequest['reward']>) =>
  ({ materials: {}, ...r }) as PlannedRequest['reward'];

describe('requestPictures: one picture per thing the request makes', () => {
  it('materials: one per unit, as before', () => {
    expect(requestPictures(reward({ materials: { plank: 2, gem: 1 } }), gameData)).toEqual([
      'material/plank',
      'material/plank',
      'material/gem',
    ]);
  });

  it('materials and challenge decor: the materials only (the card is unchanged)', () => {
    expect(
      requestPictures(reward({ materials: { gem: 1 }, decor: ['star-statue'] }), gameData),
    ).toEqual(['material/gem']);
  });

  it('decor only (the Puzzle Tower): the piece it pays', () => {
    expect(requestPictures(reward({ decor: ['moon-lamp'] }), gameData)).toEqual([
      'decor/moon-lamp',
    ]);
  });

  it('nothing: no picture', () => {
    expect(requestPictures(reward({}), gameData)).toEqual([]);
    expect(requestPictures(reward({ decor: ['not-in-the-kit'] }), gameData)).toEqual([]);
  });
});

describe('recommendedRequest: the tower is never nudged; the order is the planner’s', () => {
  const at = (...ws: string[]) => ws.map((workshopId) => ({ workshopId }));
  it('the tower first of three: the second pulses', () => {
    expect(recommendedRequest(at('puzzle-tower', 'ten-boat-dock', 'practice-pier'))).toBe(1);
  });
  it('the tower second: the first pulses', () => {
    expect(recommendedRequest(at('ten-boat-dock', 'puzzle-tower', 'practice-pier'))).toBe(0);
  });
  it('only tower requests: the first pulses, as before', () => {
    expect(recommendedRequest(at('puzzle-tower', 'puzzle-tower'))).toBe(0);
    expect(recommendedRequest([])).toBe(0);
  });
});

describe('rewardWords: what a card says it makes matches its picture', () => {
  it('materials: their names, as before', () => {
    expect(rewardWords(reward({ materials: { plank: 2, gem: 1 } }), gameData)).toEqual([
      'game.material.plank',
      'game.material.gem',
    ]);
  });
  it('materials and challenge decor: the materials only, as the picture', () => {
    expect(rewardWords(reward({ materials: { gem: 1 }, decor: ['moon-lamp'] }), gameData)).toEqual([
      'game.material.gem',
    ]);
  });
  it('decor only (a tower card): a new thing for the island', () => {
    expect(rewardWords(reward({ decor: ['moon-lamp'] }), gameData)).toEqual(['ui.puzzle.card']);
  });
  it('nothing drawn: nothing said', () => {
    expect(rewardWords(reward({}), gameData)).toEqual([]);
    expect(rewardWords(reward({ decor: ['not-in-the-kit'] }), gameData)).toEqual([]);
  });
});

describe('placementHosts: a strand placement never opens from a tower card', () => {
  it('drops the tower’s requests and keeps the order of the others', () => {
    const rs = ['puzzle-tower', 'road-crew', 'puzzle-tower', 'practice-pier'].map(
      (workshopId, i) => ({
        workshopId,
        id: `r${i}`,
      }),
    );
    expect(placementHosts(rs).map((r) => r.id)).toEqual(['r1', 'r3']);
    expect(placementHosts([rs[0] as (typeof rs)[number]])).toEqual([]);
  });
});

const friend = { species: 'turtle', palette: 'coral', number: 3 } as const;
const card = (id: string, pictures: string[]): RequestCardInfo => ({
  id,
  label: `Request ${id}`,
  resident: friend,
  pictures,
});

function column(ageMode: 'k' | 'g1-up', requests: RequestCardInfo[], recommended?: number) {
  return render(
    <UiProvider ageMode={ageMode} reducedMotion narrationText={(k) => k}>
      <RequestColumn
        requests={requests}
        recommended={recommended}
        onPick={() => {}}
        onHear={() => {}}
        screenHeight={600}
      />
    </UiProvider>,
  );
}

/** The markup's hash, with the dev server's absolute file paths (`/@fs/<checkout>/packages/…`) cut
 * to the repository's, so it is the same in every checkout (CI's and a worktree's). */
const digest = (html: string) =>
  createHash('sha256')
    .update(html.replace(/\/@fs\/[^"]*?\/(packages|apps)\//g, '/$1/'))
    .digest('hex')
    .slice(0, 16);

describe('RequestColumn: material cards drawn exactly as before', () => {
  // The cards of one, four and eight material pictures (one row, the most in a row, two rows),
  // with the default pulse; the digests were taken from the column before the tower's change.
  const materials = [
    card('a', ['material/plank']),
    card('b', ['material/gem', 'material/gem', 'material/plank', 'material/plank']),
    card(
      'c',
      Array.from({ length: 8 }, () => 'material/plank'),
    ),
  ];
  // Taken by rendering these cards with the column as it was before the tower's change, then
  // again when #36 put the row under the bubble on one centre line (the card's own markup moved:
  // a grid with the speaker on the row's band, and the friend's width as `--friend`; the pictures
  // are as they were), and when #36 centred the go arrow's viewBox on what it draws (nothing else),
  // and the bubble's star's viewBox the same way (nothing else).
  // Refreshed for the enabled Replay speaker’s ink fill and strokes on wood, and when a felt drawing
  // began to leave its texture's <image> out until the file has loaded (#390), which it never does
  // here (with the six images put back, the digests are the ones before).
  const BEFORE = { k: '933e712e860494dc', 'g1-up': '2eb59ebc6de8e97e' } as const;
  it.each(['k', 'g1-up'] as const)('%s', (ageMode) => {
    const view = column(ageMode, materials);
    expect(digest(view.container.innerHTML)).toBe(BEFORE[ageMode]);
  });
});

describe('RequestColumn: the tower’s card and the pulse', () => {
  const cellOf = (el: Element) => Number.parseFloat((el as HTMLElement).style.width);

  it.each(['k', 'g1-up'] as const)(
    '%s: a lone piece is drawn at two rows’ height; a material card is not',
    (ageMode) => {
      const view = column(ageMode, [
        card('t', ['decor/crystal-tower']),
        card('m', ['material/plank']),
      ]);
      const [tower, plank] = [...view.container.querySelectorAll('ul [data-picture]')];
      expect(tower && plank).toBeTruthy();
      expect(cellOf(tower as Element)).toBeGreaterThan(cellOf(plank as Element));
    },
  );

  it('the recommended card pulses, and only it', () => {
    const view = column('g1-up', [card('t', ['decor/moon-lamp']), card('m', ['material/gem'])], 1);
    const cards = [...view.container.querySelectorAll('ul > li')];
    const pulses = cards.map((li) => li.querySelector('[data-recommended="true"]') !== null);
    expect(pulses).toEqual([false, true]);
    expect(cards[1]?.querySelector('[data-picture]')?.getAttribute('data-picture')).toBe(
      'material/gem',
    );
  });
});

describe('requestPlace: a card names where the tap takes the child (#34)', () => {
  const content = fixtureContent().gameData;
  const task = (skillId: string) =>
    ({ skillId, mode: 'item', context: 'practice' }) as PlannedRequest['tasks'][number];
  const asked = (workshopId: string, skillId: string) =>
    ({ workshopId, tasks: [task(skillId)] }) as Pick<PlannedRequest, 'workshopId' | 'tasks'>;

  it('a request the factory does not play is played on the pier, and its card shows the pier', () => {
    // An ADD request sent to the Brick Factory (it hosts number-pad, but plays PV and MDA only).
    const routed = routeRequest(asked('brick-factory', 'ADD.01'));
    expect(routed.workshopId).toBe('practice-pier');
    const place = requestPlace(routed, content, undefined);
    expect(place?.art).toBe('building/practice-pier');
    expect(place?.name).toBe('game.building.practice-pier');
  });

  it('a request the factory plays stays there, and its card shows the factory at its level', () => {
    const routed = routeRequest(asked('brick-factory', 'MDA.15'));
    expect(routed.workshopId).toBe('brick-factory');
    const island = {
      buildings: {
        a: { buildingId: 'brick-factory', plot: [1, 1], level: 2, placedBy: null, ts: 1 },
      },
    } as never;
    const place = requestPlace(routed, content, island);
    expect(place).toEqual({
      art: 'building/brick-factory',
      stage: 2,
      name: 'game.building.brick-factory',
    });
  });

  it("a strand's mini-placement is played on the pier's question screen: its card shows the pier", () => {
    // The plan gives it a workshop the strand plays in; the tap opens the placement instead.
    const routed = routeRequest(asked('brick-factory', 'MDA.15'));
    expect(routed.workshopId).toBe('brick-factory');
    const island = {
      buildings: {
        a: { buildingId: 'brick-factory', plot: [1, 1], level: 2, placedBy: null, ts: 1 },
      },
    } as never;
    expect(requestPlace(routed, content, island, true)).toEqual({
      art: 'building/practice-pier',
      stage: 1,
      name: 'game.building.practice-pier',
    });
    expect(requestPlace(routed, content, island, false)?.name).toBe('game.building.brick-factory');
  });

  it('every workshop a request can go to has a place, drawn by the kit', () => {
    for (const w of WORKSHOPS) {
      const place = requestPlace({ workshopId: w.id }, content, undefined);
      expect(place, w.id).not.toBeNull();
      expect(buildingArtFor(place?.art ?? ''), w.id).toBeDefined();
      // Its tag shows the place's emblem (#36), the same at every stage.
      expect(placeEmblemId(place?.art ?? ''), w.id).toBe(w.id);
    }
  });

  it('the card draws its place on a disc beside the friend, and its pictures as before', () => {
    const placed = { ...card('a', ['material/brick', 'material/brick']) };
    placed.place = { art: 'building/practice-pier', stage: 1, name: 'game.building.practice-pier' };
    for (const ageMode of ['k', 'g1-up'] as const) {
      const view = column(ageMode, [placed, card('b', ['material/gem'])]);
      const [first, second] = view.container.querySelectorAll('button[data-request]');
      const tag = first?.querySelector('.ni-place-tag');
      expect(tag?.getAttribute('data-place')).toBe('building/practice-pier');
      expect(tag?.querySelector('svg[data-emblem="practice-pier"]')).not.toBeNull();
      // Its name as a caption from grade 1 (captions show), none for the kindergartner; never read
      // out twice (the card's name ends with it).
      const caption = first?.querySelector('[data-place-caption]');
      if (ageMode === 'k') expect(caption).toBeNull();
      else {
        expect(caption?.textContent?.trim()).toBe('game.building.practice-pier');
        expect(caption?.getAttribute('aria-hidden')).toBe('true');
      }
      // Not in the bubble: the pictures are the bubble's only content.
      expect(tag?.closest('.ni-bubble')).toBeNull();
      expect(first?.querySelectorAll('[data-picture]')).toHaveLength(2);
      expect(second?.querySelector('.ni-place-tag')).toBeNull();
      view.unmount();
    }
  });
});
