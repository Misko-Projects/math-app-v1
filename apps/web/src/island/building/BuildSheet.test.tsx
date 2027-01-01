// What a card of a building that has no place now shows, writes and says (#357, #417): every reason
// there is, with every step that can make the island bigger next. What the reasons and the step are
// for an island is tested in `reachable.test.ts`; the whole way from the log in `ChildHomePage.test.tsx`.

import type { BuildingId } from '@number-island/shared';
import { planLine, UiProvider } from '@number-island/ui';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { compiledContent } from '@/app/boot/boot.test-support';
import { fixtureContent } from '@/data/store.test-support';
import BuildSheet from './BuildSheet';
import type { BuildCard, RuleHint } from './rules';

const { content, audio } = vi.hoisted(() => ({
  content: { store: { gameData: null as unknown } },
  audio: {
    say: vi.fn(async (_key: string) => {}),
    sayPhrases: vi.fn(async (_parts: unknown[]) => {}),
    cancelSpeech: vi.fn(),
    sfx: vi.fn(),
  },
}));
vi.mock('@/app/AppServices', () => ({ useAppServices: () => ({ audio, content }) }));
vi.mock('@/data/hooks', () => ({ useIsland: () => undefined }));

const { gameData } = fixtureContent();
const narration = JSON.parse(compiledContent().outputs['narration.json'] as string);
content.store.gameData = gameData;

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const LATER = "There is no room for it now. Let's make the island bigger!";
const ROAD: RuleHint = { kind: 'road', length: 20 };

/** The Rhythm Orchard, paid for, without a place for this reason. */
function cardFor(noRoom: BuildCard['noRoom']): BuildCard {
  const building = gameData.buildings.find((b) => b.id === 'rhythm-orchard');
  if (!building) throw new Error('no Rhythm Orchard');
  return {
    building,
    instanceId: null,
    level: 1,
    recipe: {},
    state: 'no-room',
    needs: [{ materialId: 'stone', need: 5, have: 5, missing: 0 }],
    hints: [],
    anchors: [],
    noRoom,
    paid: false,
  };
}

function show(noRoom: BuildCard['noRoom'], growth: RuleHint | null, k = false) {
  render(
    <UiProvider
      ageMode={k ? 'k' : 'g1-up'}
      audio={audio as never}
      narrationText={(key, vars) => planLine(narration, key, vars)?.text}
    >
      <BuildSheet
        open
        onClose={() => {}}
        cards={[cardFor(noRoom)]}
        growth={growth}
        gameData={gameData}
        mode={k ? 'ten-frames' : 'base-ten'}
        onBuy={() => {}}
        onMove={() => {}}
        requests={null}
        recommended={0}
      />
    </UiProvider>,
  );
  const why = screen.getByTestId('card-why');
  return {
    why,
    written: () => why.querySelector('[data-why]')?.textContent ?? null,
    /** What the speaker says: one line of several parts, or one key. */
    heard: () => {
      fireEvent.click(within(why).getByRole('button', { hidden: true }));
      return [...audio.sayPhrases.mock.calls, ...audio.say.mock.calls].map((c) => c[0]);
    },
  };
}

describe('a building that has a place once the island has grown', () => {
  const STEPS: [string, RuleHint, string, unknown[]][] = [
    [
      'a friend who moves in',
      { kind: 'residents', count: 1 },
      'svg',
      [{ id: 'ui.build.locked.residents' }],
    ],
    ['the road', ROAD, '[data-stone-chip="20"]', [{ id: 'ui.build.locked.road' }, { number: 20 }]],
    [
      'a shared project',
      { kind: 'building', buildingId: 'lighthouse' as BuildingId, level: 1 },
      '[data-building="lighthouse"]',
      [{ id: 'ui.build.locked.building' }, { id: 'game.building.lighthouse' }],
    ],
  ];
  for (const k of [true, false])
    for (const [what, step, picture, said] of STEPS)
      for (const reason of ['later', 'held'] as const)
        it(`${k ? 'kindergarten' : 'grade 2'}, ${reason}: shows and says ${what}`, () => {
          const card = show(reason, step, k);
          expect(card.why.querySelector(picture)).toBeTruthy();
          const line =
            reason === 'later'
              ? LATER
              : 'We need this room for another building. Make the island bigger first!';
          expect(card.written()).toBe(k ? null : line);
          expect(card.heard()).toEqual([[{ id: `ui.build.${reason}` }, ...said]]);
          // Said now, not after what is being said.
          expect(audio.cancelSpeech).toHaveBeenCalledTimes(1);
        });
});

describe('a card that promises no more land', () => {
  it.each([
    ['unknown', ROAD, 'ui.build.noroom'],
    ['blocked', ROAD, 'ui.build.blocked'],
    // Every ring is open, or what opens the next one is not known yet.
    ['later', null, 'ui.build.noroom'],
  ] as const)('%s: no step is shown or said', (reason, growth, line) => {
    const card = show(reason, growth);
    expect(card.why.querySelector('[data-stone-chip]')).toBeNull();
    expect(card.heard()).toEqual([line]);
  });
});
