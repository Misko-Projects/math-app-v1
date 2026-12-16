// #240 (K27): the rules spoken-shown-no-slot.test.ts reads a prompt and a widget with: the numbers a
// prompt says, the numbers a card draws, and what each no-slot widget draws from its config.

import type { SpokenCard, WidgetConfig } from '@number-island/shared';

/** Every number a prompt says, as written ("6:55", "1.10", "-5", "587236"). */
export function saidNumbers(text: string): string[] {
  return [...text.matchAll(/\d{1,2}:\d\d|-?\$?\d[\d,]*(?:\.\d+)?/g)].map((m) =>
    m[0].replace(/[,$]/g, ''),
  );
}

/** The numbers a card draws, in the form saidNumbers reads them. */
export function cardNumbers(card: SpokenCard | undefined): string[] {
  if (!card) return [];
  return card.tokens.flatMap((k): string[] => {
    switch (k.t) {
      case 'num': {
        const n = k.places ? k.v.toFixed(k.places) : String(k.v);
        // The marked digit (#252) is drawn too ("the 2" in 825).
        const digits = String(Math.abs(k.v));
        return k.mark === undefined ? [n] : [n, digits[digits.length - 1 - k.mark] as string];
      }
      case 'move':
        return [String(Math.abs(k.v))];
      case 'money':
        return [k.style === 'cents' ? String(k.cents) : (k.cents / 100).toFixed(2)];
      case 'time':
        return [`${k.h}:${String(k.m).padStart(2, '0')}`];
      case 'count':
        return [String(k.v)];
      default:
        return [];
    }
  });
}

type Hto = { thousands?: number; hundreds?: number; tens?: number; ones?: number };
const hto = (x: Hto): number =>
  (x.thousands ?? 0) * 1000 + (x.hundreds ?? 0) * 100 + (x.tens ?? 0) * 10 + (x.ones ?? 0);
const all = (o: unknown, out: Set<string>): Set<string> => {
  if (typeof o === 'number') out.add(String(o));
  else if (typeof o === 'string' && /^-?\d+(\.\d+)?$/.test(o)) out.add(o);
  else if (Array.isArray(o)) for (const v of o) all(v, out);
  else if (o && typeof o === 'object') for (const v of Object.values(o)) all(v, out);
  return out;
};

/**
 * What a widget draws, read from its config, in a role a non-reader can use (audit group (a)):
 * the start a hopper stands on, the counters, beads, blocks and sets already there, a bond's whole
 * and parts, a chart's start flag, given terms and move arrows, a line's labelled numbers, written
 * expressions and number cards, a puzzle's sums and cards. Never the bare range of a chart or line.
 */
export function drawnNumbers(w: WidgetConfig): Set<string> {
  const d = new Set<string>();
  const add = (...vs: (number | undefined | null)[]) => {
    for (const v of vs) if (typeof v === 'number') d.add(String(v));
  };
  switch (w.format) {
    case 'number-line-jump':
      add(w.start);
      break;
    case 'number-line-place':
      add(w.min, w.max, ...(w.benchmarks ?? []));
      if (w.labelsEvery) for (let v = w.min; v <= w.max; v += w.labelsEvery) add(v);
      if (w.mode === 'closer') add(w.target);
      break;
    case 'hundred-chart': {
      add(w.from);
      if (w.mode === 'pattern' && w.patternStart !== undefined && w.patternStep !== undefined) {
        for (let k = 0; k < (w.patternShown ?? 0); k += 1) add(w.patternStart + k * w.patternStep);
      }
      const n = (dir: string) => (w.moves ?? []).filter((m) => m === dir).length;
      // Each move is an arrow above the chart: down/up a ten each, right/left a one each.
      for (const [dir, by] of [
        ['down', 10],
        ['up', 10],
        ['right', 1],
        ['left', 1],
      ] as const) {
        if (n(dir)) add(n(dir), n(dir) * by);
      }
      break;
    }
    case 'tenframe-fill': {
      const counts = w.prefilled.map((p) => p.count);
      // An empty frame draws 0.
      add(
        ...counts,
        counts.reduce((a, b) => a + b, 0),
      );
      break;
    }
    case 'rekenrek': {
      const beads = w.preset.filter((p) => p > 0);
      add(...beads);
      if (beads.length) add(beads.reduce((a, b) => a + b, 0));
      break;
    }
    case 'make-set':
      add(w.start);
      break;
    case 'base-ten-build':
      if (w.prebuilt) {
        add(hto(w.prebuilt));
        const p = w.prebuilt as Hto;
        add(
          p.thousands || undefined,
          p.hundreds || undefined,
          p.tens || undefined,
          p.ones || undefined,
        );
      }
      break;
    case 'base-ten-trade':
      add(hto(w.start));
      if (w.operation) add(hto(w.operation.operand));
      break;
    case 'expanded-form':
      for (const k of w.expression?.tokens ?? []) if (k.t === 'num') add(k.v);
      add(...(w.cards ?? []));
      break;
    case 'clock-set':
      if (w.prompt === 'elapsed') d.add(`${w.start.h}:${String(w.start.m).padStart(2, '0')}`);
      break;
    case 'number-bond':
      add(w.whole, ...w.parts);
      for (const pair of w.found ?? []) add(...pair);
      break;
    case 'puzzle-grid':
      for (const k of w.constraints ?? []) all(k, d);
      for (const p of w.palette ?? []) if (typeof p === 'number') add(p);
      break;
    case 'coin-pay':
      break;
    // #240's second part: formats that joined SPOKEN_CARD_FORMATS, and those still outside it.
    case 'area-tiles':
      if (w.sideLabels) add(w.region.w, w.region.h);
      break;
    case 'array-build':
      if (w.mode === 'read') add(w.rows, w.cols, (w.rows ?? 0) * (w.cols ?? 0));
      for (const pair of w.found ?? []) add(...pair);
      break;
    case 'equal-groups':
      // The containers are drawn; read mode draws every group full; sharing draws the pile.
      add(w.maxGroups);
      if (w.mode === 'read') add(w.groups, w.perGroup, w.groups * w.perGroup);
      if (w.unknown !== 'total') add(w.groups * w.perGroup);
      // Over the containers, a number beside its picture: how many in each (the task line,
      // EqualGroupsWidget `task`), unless the size is the question.
      if (w.mode !== 'read' && w.unknown !== 'size') add(w.perGroup);
      break;
    case 'equal-share':
      add(w.items, w.recipients);
      break;
    case 'fraction-line':
      add(0, w.max, w.denominator);
      break;
    case 'make-change':
      add(w.price, w.paid);
      break;
    case 'pattern-extend':
      all(w.sequence, d);
      all(w.table, d);
      break;
    case 'perimeter-walk':
      all(w.polygon.sides, d);
      // The fence tag beside the shape: the distance around, unless it is the question.
      if (w.mode !== 'total') add(w.perimeter);
      break;
    case 'bar-graph-build':
    case 'bar-graph-read':
      // The chart's axis labels, key and table.
      all(w.chart, d);
      break;
    default:
      break;
  }
  return d;
}
