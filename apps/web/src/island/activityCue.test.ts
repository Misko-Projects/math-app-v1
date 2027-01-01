// What a card says of its request's work (#363): always the format of items the request holds, and
// look-alike cards told apart whenever their items can.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import { ITEM_FORMATS, type ItemFormat, type PlannedRequest } from '@number-island/shared';
import { ACTIVITY_PICTURES } from '@number-island/ui/activity-art';
import { describe, expect, it } from 'vitest';
import { activityCues, activityName, requestFormats, SAME_CARD } from './activityCue';

const FORMATS: Record<string, ItemFormat> = {
  'ADD.01.t1': 'tenframe-fill',
  'ADD.01.t2': 'number-bond',
  'ADD.01.t3': 'rekenrek',
  'ADD.02.t1': 'number-pad',
  'ADD.02.t2': 'tenframe-fill',
};
const templates = Object.fromEntries(
  Object.entries(FORMATS).map(([id, format]) => [id, { format }]),
);
const gameData = {
  materials: [
    { id: 'plank', art: 'material/plank' },
    { id: 'gem', art: 'material/gem' },
  ],
  decor: [],
} as never;

const request = (id: string, items: string[], more: Partial<PlannedRequest> = {}) =>
  ({
    id,
    residentId: 'marlo',
    workshopId: 'ten-boat-dock',
    reward: { materials: { plank: 7 } },
    tasks: items.map((templateId) => ({
      templateId,
      skillId: templateId.slice(0, 6),
      seed: 1,
      context: 'practice',
      mode: 'item',
    })),
    ...more,
  }) as unknown as PlannedRequest;

const cues = (requests: PlannedRequest[], placement?: string) =>
  Object.fromEntries(activityCues(requests, templates, gameData, placement));

describe('requestFormats: the focus skill’s formats by use, then the others', () => {
  it('the format most of the focus skill’s items play in comes first', () => {
    expect(
      requestFormats(request('a', ['ADD.01.t1', 'ADD.01.t2', 'ADD.02.t1', 'ADD.01.t2']), templates),
    ).toEqual(['number-bond', 'tenframe-fill', 'number-pad']);
  });
  it('used as often: the one played first', () => {
    expect(requestFormats(request('a', ['ADD.01.t3', 'ADD.01.t1']), templates)).toEqual([
      'rekenrek',
      'tenframe-fill',
    ]);
  });
  it('a review never outweighs the focus skill, and an unknown template says nothing', () => {
    expect(
      requestFormats(request('a', ['ADD.01.t1', 'ADD.02.t1', 'ADD.02.t1', 'NO.99.t1']), templates),
    ).toEqual(['tenframe-fill', 'number-pad']);
    expect(requestFormats(request('a', []), templates)).toEqual([]);
  });
  it('a lesson says nothing: after a passed test-out it is never shown', () => {
    const lesson = request('a', ['ADD.02.t1', 'ADD.02.t2', 'ADD.02.t2']);
    lesson.tasks = lesson.tasks.map((t, i) => (i === 0 ? t : { ...t, mode: 'lesson' as const }));
    expect(requestFormats(lesson, templates)).toEqual(['number-pad']);
  });
});

describe('activityCues: look-alikes told apart, honestly', () => {
  it('the same friend, thing, count and place with different work: different cues', () => {
    expect(
      cues([
        request('a', ['ADD.01.t1', 'ADD.01.t1']),
        request('b', ['ADD.01.t2']),
        request('c', ['ADD.01.t3']),
      ]),
    ).toEqual({
      a: { format: 'tenframe-fill', same: false },
      b: { format: 'number-bond', same: false },
      c: { format: 'rekenrek', same: false },
    });
  });
  it('mostly the same work: each takes a format only it holds', () => {
    expect(
      cues([
        request('a', ['ADD.01.t1', 'ADD.01.t1', 'ADD.01.t2']),
        request('b', ['ADD.01.t1', 'ADD.01.t1', 'ADD.01.t3']),
        request('c', ['ADD.01.t1']),
      ]),
    ).toEqual({
      a: { format: 'number-bond', same: false },
      b: { format: 'rekenrek', same: false },
      c: { format: 'tenframe-fill', same: false },
    });
  });
  it('no format is one card’s alone: shared out, so all three still differ', () => {
    expect(
      cues([
        request('a', ['ADD.01.t1', 'ADD.01.t1', 'ADD.01.t2']),
        request('b', ['ADD.01.t1', 'ADD.01.t1', 'ADD.01.t3']),
        request('c', ['ADD.01.t1', 'ADD.01.t1', 'ADD.01.t2', 'ADD.01.t3']),
      ]),
    ).toEqual({
      a: { format: 'tenframe-fill', same: false },
      b: { format: 'rekenrek', same: false },
      c: { format: 'number-bond', same: false },
    });
  });
  it('two really the same and one other: the two share a cue, never the other one', () => {
    const mixed = ['ADD.01.t1', 'ADD.01.t1', 'ADD.01.t2'];
    expect(cues([request('a', mixed), request('b', mixed), request('c', ['ADD.01.t1'])])).toEqual({
      a: { format: 'number-bond', same: true },
      b: { format: 'number-bond', same: true },
      c: { format: 'tenframe-fill', same: false },
    });
  });
  it('three cards of any formats: different offers say the same only where nothing else is left', () => {
    const items = ['ADD.01.t1', 'ADD.01.t2', 'ADD.01.t3'];
    const offers = [1, 2, 3, 4, 5, 6, 7].map((bits) => items.filter((_, i) => bits & (1 << i)));
    /** Pairs of different offers that say the same. */
    const wrong = (held: string[][], said: (string | undefined)[]) =>
      [
        [0, 1],
        [0, 2],
        [1, 2],
      ].filter(
        ([i, j]) =>
          said[i as number] === said[j as number] &&
          String(held[i as number]) !== String(held[j as number]),
      ).length;
    for (const a of offers)
      for (const b of offers)
        for (const c of offers) {
          const held = [a, b, c];
          const said = cues(held.map((h, i) => request(`r${i}`, h)));
          const least = Math.min(
            ...a.flatMap((x) => b.flatMap((y) => c.map((z) => wrong(held, [x, y, z])))),
          );
          const got = wrong(
            held,
            held.map((_, i) => said[`r${i}`]?.format),
          );
          expect(got, held.map(String).join(' | ')).toBe(least);
        }
  });
  it('more look-alikes than formats: only the ones that say the same are marked', () => {
    const all = Object.values(
      cues([
        request('a', ['ADD.01.t1', 'ADD.01.t1', 'ADD.01.t2']),
        request('b', ['ADD.01.t1']),
        request('c', ['ADD.01.t2']),
      ]),
    );
    expect(all.map((c) => c.same)).toEqual([true, true, false]);
  });
  it('really the same offer: both stay, and both say so', () => {
    expect(cues([request('a', ['ADD.01.t1']), request('b', ['ADD.02.t2'])])).toEqual({
      a: { format: 'tenframe-fill', same: true },
      b: { format: 'tenframe-fill', same: true },
    });
  });
  it('cards that look different keep their main work and are not the same', () => {
    const other = [
      request('b', ['ADD.01.t1', 'ADD.01.t1', 'ADD.01.t2'], { workshopId: 'market' }),
      request('c', ['ADD.01.t1'], { residentId: 'mavi' }),
      request('d', ['ADD.01.t1'], { reward: { materials: { plank: 6 } } } as never),
      request('e', ['ADD.01.t1'], { reward: { materials: { gem: 7 } } } as never),
    ];
    const all = Object.values(cues([request('a', ['ADD.01.t1']), ...other]));
    expect(all).toEqual(Array(5).fill({ format: 'tenframe-fill', same: false }));
  });
  it('a strand’s mini-placement plays its own items: no cue, and no twin of it', () => {
    expect(cues([request('a', ['ADD.01.t1']), request('b', ['ADD.01.t1'])], 'a')).toEqual({
      b: { format: 'tenframe-fill', same: false },
    });
  });
});

describe('every format has its picture and its words', () => {
  it('39 pictures, 39 different lines, and the line for a twin', () => {
    const narration: Record<string, { text: string }> =
      compileContent(readContentFiles()).content?.narration ?? {};
    expect(Object.keys(ACTIVITY_PICTURES).sort()).toEqual([...ITEM_FORMATS].sort());
    const said = ITEM_FORMATS.map((f) => narration[activityName(f)]?.text);
    expect(said.every(Boolean)).toBe(true);
    expect(new Set(said).size).toBe(ITEM_FORMATS.length);
    expect(narration[SAME_CARD]?.text).toBeTruthy();
  });
});
