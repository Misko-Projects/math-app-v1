// Which request, if any, the island points at after the Build sheet closes (05 §6; Refs #284).
import type { PlannedRequest } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { cardInQuestion, helpersFor } from './helpFor';
import type { BuildCard, BuildCardState } from './rules';

const card = (id: string, state: BuildCardState, missing: Record<string, number> = {}) =>
  ({
    building: { id },
    state,
    needs: Object.entries(missing).map(([materialId, n]) => ({
      materialId,
      need: n + 1,
      have: 1,
      missing: n,
    })),
  }) as unknown as BuildCard;
const request = (id: string, materials: Record<string, number>) =>
  ({ id, reward: { materials } }) as unknown as PlannedRequest;

describe('helpersFor: the offered requests that make something a card still needs', () => {
  const cottage = card('cottage', 'short', { stone: 2, light: 0 });

  it('keeps the planner’s order and changes nothing', () => {
    const offered = [
      request('a', { plank: 4 }),
      request('b', { stone: 1 }),
      request('c', { plank: 1, stone: 3 }),
    ];
    const before = structuredClone(offered);
    expect(helpersFor(cottage, offered)).toEqual(['b', 'c']);
    expect(offered).toEqual(before);
  });
  it('a recommended request that helps comes first; one that does not is not named', () => {
    const offered = [
      request('a', { stone: 1 }),
      request('b', { light: 1 }),
      request('c', { stone: 1 }),
    ];
    expect(helpersFor(cottage, offered, 2)).toEqual(['c', 'a']);
    expect(helpersFor(cottage, offered, 1)).toEqual(['a', 'c']);
  });
  it('a material the card has enough of is no help, nor is an empty or missing reward', () => {
    expect(helpersFor(cottage, [request('a', { light: 5 })])).toEqual([]);
    expect(helpersFor(cottage, [request('a', { stone: 0 }), request('b', {})])).toEqual([]);
    expect(helpersFor(cottage, null)).toEqual([]);
  });
  it('only a short card has helpers', () => {
    const offered = [request('a', { stone: 1 })];
    for (const state of ['ready', 'no-room', 'locked'] as const)
      expect(helpersFor(card('x', state, { stone: 2 }), offered)).toEqual([]);
    expect(helpersFor(null, offered)).toEqual([]);
  });
});

describe('cardInQuestion: which short card counts when several are short', () => {
  const [ready, one, two, locked] = [
    card('ready', 'ready'),
    card('one', 'short', { stone: 1 }),
    card('two', 'short', { plank: 1 }),
    card('locked', 'locked', { gem: 1 }),
  ] as const;
  const cards = [ready, one, two, locked];

  it('the one the child last asked about, wherever the sheet is now', () => {
    expect(cardInQuestion(cards, [locked], 'two')).toBe(two);
  });
  it('else the first short card on the page that was showing', () => {
    expect(cardInQuestion(cards, [one, two], null)).toBe(one);
    expect(cardInQuestion(cards, [ready, two], null)).toBe(two);
  });
  it('asked about a card that is not short (any more): the page decides', () => {
    expect(cardInQuestion(cards, [one], 'ready')).toBe(one);
    expect(cardInQuestion(cards, [locked], 'gone')).toBeNull();
  });
  it('no short card on the page: none', () => {
    expect(cardInQuestion(cards, [ready, locked], null)).toBeNull();
    expect(cardInQuestion([], [], null)).toBeNull();
  });
});
