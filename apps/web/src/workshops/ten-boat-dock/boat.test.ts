// @vitest-environment node
// The Ten-Boat shows only what the item and the answer say (05 §4 W3): over every shipped template
// of the dock's four formats, a right answer (the engine's own) puts exactly ten aboard whenever
// the boat shows seats, and a too-few or too-many answer shows the seats the checker saw: the boat
// is full exactly when the checker says right.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type {
  GeneratedItem,
  ItemTemplate,
  NumberBondConfig,
  NumberPadConfig,
  RekenrekConfig,
  ResponseValue,
  TenframeFillConfig,
} from '@number-island/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { boatView, type Crossing, crew, crossing, SEATS } from './boat';
import { tenBoatDock } from './index';

const SEEDS = 12;
let templates: ItemTemplate[];

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the content does not compile');
  templates = compiled.templates.filter((t) =>
    (tenBoatDock.formats as readonly string[]).includes(t.format),
  );
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

const right = (item: GeneratedItem, r: ResponseValue) => engine.checkResponse(item, r).correct;

/** The child's answer off by `d`: a number one more or less, or one counter or bead more or less in the ten. */
function off(item: GeneratedItem, r: ResponseValue, d: 1 | -1): ResponseValue | null {
  if (r.kind === 'number') return { kind: 'number', value: r.value + d };
  if (r.kind !== 'state') return null;
  const w = item.widget;
  if (w.format === 'tenframe-fill' && Array.isArray(r.value.cells)) {
    const cells = (r.value.cells as number[][]).map((f) => [...f]);
    const first = cells[0] as number[];
    const i = d < 0 ? first.lastIndexOf(1) : first.indexOf(0);
    const j = d < 0 ? first.findLastIndex((x) => x !== 0) : i;
    if (j < 0) return null;
    first[j] = d < 0 ? 0 : 1;
    return { kind: 'state', value: { ...r.value, cells } };
  }
  if (w.format === 'rekenrek' && Array.isArray(r.value.rows)) {
    const [top, bottom] = r.value.rows as [number, number];
    const t = top + d;
    if (t < 0 || t > SEATS) return null;
    return { kind: 'state', value: { ...r.value, rows: [t, bottom] } };
  }
  return null;
}

describe('the Ten-Boat reads the item and the answer, never a guess', () => {
  it('every shipped template: a right answer is ten aboard; off by one shows the seats the checker saw', () => {
    const kinds: Record<Crossing['kind'], number> = { ten: 0, some: 0, other: 0 };
    let offChecked = 0;
    for (const t of templates) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const item = engine.generateItem(t, seed);
        const r = engine.itemExampleCorrect(item);
        expect(right(item, r), `${t.id} s${seed}: the engine's answer`).toBe(true);
        const c = crossing(item.widget, r);
        kinds[c.kind] += 1;
        if (c.kind === 'other') {
          expect(boatView(c, true)).toEqual({ seats: false, sails: true });
          expect(boatView(c, false)).toEqual({ seats: false, sails: false });
          continue;
        }
        expect(c.aboard, `${t.id} s${seed}: right is ten aboard`).toBe(SEATS);
        expect(boatView(c, true)).toMatchObject({ seats: true, sails: true, aboard: SEATS });
        if (c.kind === 'some' && !c.built) continue;
        for (const d of [-1, 1] as const) {
          const wrong = off(item, r, d);
          if (!wrong || right(item, wrong)) continue;
          const cw = crossing(item.widget, wrong);
          if (cw.kind === 'other') continue;
          offChecked += 1;
          expect(cw.aboard, `${t.id} s${seed} off ${d}`).toBe(SEATS + d);
          const view = boatView(cw, false);
          expect(view).toMatchObject({ seats: true, sails: false, aboard: SEATS + d });
        }
      }
    }
    // The dock really hosts items about ten, and items that are not.
    expect(kinds.ten).toBeGreaterThan(0);
    expect(kinds.some).toBeGreaterThan(0);
    expect(kinds.other).toBeGreaterThan(0);
    expect(offChecked).toBeGreaterThan(50);
  });

  it('per format: a right answer, a too-few and a too-many', () => {
    // number-bond 7 + ? = 10.
    const bond: NumberBondConfig = {
      format: 'number-bond',
      whole: 10,
      parts: [7, null],
      mode: 'missing-part',
      counters: false,
      nonZero: false,
    };
    const n = (value: number): ResponseValue => ({ kind: 'number', value });
    expect(boatView(crossing(bond, n(3)), true)).toEqual({
      seats: true,
      sails: true,
      aboard: 10,
      wait: 0,
    });
    expect(boatView(crossing(bond, n(1)), false)).toEqual({
      seats: true,
      sails: false,
      aboard: 8,
      wait: 0,
    });
    expect(boatView(crossing(bond, n(5)), false)).toEqual({
      seats: true,
      sails: false,
      aboard: 12,
      wait: 0,
    });
    // number-pad 6 + 4 = ?
    const pad: NumberPadConfig = {
      format: 'number-pad',
      stimulus: { kind: 'none' },
      expression: {
        tokens: [
          { t: 'num', v: 6 },
          { t: 'op', v: '+' },
          { t: 'num', v: 4 },
          { t: 'rel', v: '=' },
          { t: 'blank', id: 'x' },
        ],
      },
      blanks: [{ id: 'x', maxDigits: 2 }],
    };
    expect(boatView(crossing(pad, n(10)), true)).toMatchObject({ seats: true, aboard: 10 });
    expect(boatView(crossing(pad, n(9)), false)).toMatchObject({ seats: true, aboard: 9 });
    expect(boatView(crossing(pad, n(11)), false)).toMatchObject({ seats: true, aboard: 11 });
    // tenframe-fill: make ten in one frame from 6.
    const frame: TenframeFillConfig = {
      format: 'tenframe-fill',
      frames: 1,
      size: 10,
      prefilled: [{ frame: 0, color: 'a', count: 6 }],
      goal: 'make-ten',
      requireStandardFill: false,
      thenAsk: 'missing',
      skin: 'frame',
    };
    const cells = (k: number): ResponseValue => ({
      kind: 'state',
      value: { cells: [Array.from({ length: 10 }, (_, i) => (i < k ? 1 : 0))] },
    });
    expect(boatView(crossing(frame, cells(10)), true)).toMatchObject({ seats: true, aboard: 10 });
    expect(boatView(crossing(frame, cells(8)), false)).toMatchObject({ seats: true, aboard: 8 });
    // A full frame, then the number added said: 4 is right; 2 is the crew of six and two, so the
    // boat shows eight aboard and two seats empty; 5 is eleven, one who does not fit (R1 of #175).
    const said = (k: number, value: number): ResponseValue => ({
      kind: 'state',
      value: { cells: [Array.from({ length: 10 }, (_, i) => (i < k ? 1 : 0))], value },
    });
    expect(boatView(crossing(frame, said(10, 4)), true)).toMatchObject({ seats: true, aboard: 10 });
    expect(boatView(crossing(frame, said(10, 2)), false)).toMatchObject({ seats: true, aboard: 8 });
    expect(boatView(crossing(frame, said(10, 5)), false)).toMatchObject({
      seats: true,
      aboard: 11,
    });
    // The frame short of ten shows what was built, whatever was said.
    expect(boatView(crossing(frame, said(9, 4)), false)).toMatchObject({ seats: true, aboard: 9 });
    // The engine's checker agrees: right only with the full frame and the number added.
    const item = engine.generateItem(
      templates.find((t) => t.id === 'CPS.03.t1') as ItemTemplate,
      3,
    );
    const w = item.widget as TenframeFillConfig;
    const given = w.prefilled.reduce((n, p) => n + p.count, 0);
    for (const v of [SEATS - given - 1, SEATS - given, SEATS - given + 1]) {
      if (v < 0) continue;
      const r = said(10, v);
      const c = crossing(w, r);
      expect(c.kind === 'ten' && c.aboard === SEATS, `said ${v}`).toBe(right(item, r));
    }
    // Ten built, then the total said (thenAsk 'total'): 9 said is nine aboard, one seat empty,
    // in a ten-frame (6 + 4 = ?) and on a ten-bead rekenrek alike (R2 low of #175).
    const addFrame: TenframeFillConfig = {
      format: 'tenframe-fill',
      frames: 1,
      size: 10,
      prefilled: [{ frame: 0, color: 'a', count: 6 }],
      goal: 'add',
      a: 6,
      b: 4,
      requireStandardFill: false,
      thenAsk: 'total',
      skin: 'frame',
    };
    expect(boatView(crossing(addFrame, said(10, 10)), true)).toMatchObject({ aboard: 10 });
    expect(boatView(crossing(addFrame, said(10, 9)), false)).toMatchObject({
      seats: true,
      aboard: 9,
    });
    const rekTotal: RekenrekConfig = {
      format: 'rekenrek',
      rows: 2,
      preset: [6, 0],
      mode: 'add',
      target: 10,
      a: 6,
      b: 4,
      rowRule: 'any',
      thenAsk: 'total',
    };
    const rowsSaid = (a: number, b: number, value: number): ResponseValue => ({
      kind: 'state',
      value: { rows: [a, b], value },
    });
    expect(boatView(crossing(rekTotal, rowsSaid(10, 0, 10)), true)).toMatchObject({ aboard: 10 });
    expect(boatView(crossing(rekTotal, rowsSaid(6, 4, 9)), false)).toMatchObject({
      seats: true,
      aboard: 9,
    });
    // A frame holds ten: too many cannot be built in it.
    expect(boatView(crossing(frame, cells(10)), false)).toEqual({ seats: false, sails: false });
    // rekenrek 8 + 7, top row first: ten and some.
    const rek: RekenrekConfig = {
      format: 'rekenrek',
      rows: 2,
      preset: [8, 7],
      mode: 'make-ten',
      target: 15,
      rowRule: 'fill-top-first',
      thenAsk: null,
    };
    const rows = (a: number, b: number): ResponseValue => ({
      kind: 'state',
      value: { rows: [a, b] },
    });
    expect(boatView(crossing(rek, rows(10, 5)), true)).toEqual({
      seats: true,
      sails: true,
      aboard: 10,
      wait: 5,
    });
    expect(boatView(crossing(rek, rows(9, 6)), false)).toEqual({
      seats: true,
      sails: false,
      aboard: 9,
      wait: 6,
    });
    // Not about ten: no seats.
    const small: NumberBondConfig = { ...bond, whole: 6, parts: [2, null] };
    expect(boatView(crossing(small, n(4)), true)).toEqual({ seats: false, sails: true });
    expect(boatView(crossing(small, n(1)), false)).toEqual({ seats: false, sails: false });
  });

  it('ten and some: the ten given waves its extra from the pier; the ten asked shows its seats', () => {
    expect(crew(14, [10, null], 4)).toEqual({ kind: 'some', aboard: 10, wait: 4, built: false });
    expect(crew(14, [null, 4], 9)).toEqual({ kind: 'some', aboard: 9, wait: 4, built: true });
    expect(crew(null, [10, 3], 13)).toEqual({ kind: 'some', aboard: 10, wait: 3, built: false });
    expect(boatView(crew(14, [10, null], 5), false)).toEqual({ seats: false, sails: false });
    expect(crew(12, [5, null], 7)).toEqual({ kind: 'other' });
  });
});
