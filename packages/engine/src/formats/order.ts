// 03 §5.5 order. The child drags items into slots; the response lists the dropped items' values in
// slot order. `fixed` pre-places items (slot → id) that cannot move. Ops: `drag {id, slot}`,
// `highlight {id}` and the generic `answer {values}`.

import { orderConfigSchema, type WidgetConfigOf } from '@number-island/shared';
import { sharedScaleIssues } from './pictures';
import {
  argNumber,
  argNumbers,
  argString,
  digitCount,
  type FormatModel,
  type FormatState,
  UnsupportedOpError,
} from './types';

type Config = WidgetConfigOf<'order'>;

export interface OrderState extends FormatState<'order'> {
  slots: (string | null)[];
  highlighted: string | null;
}

/**
 * The cards whose number line has several places (03 §5, #333), which a card has no room for: three
 * 4-digit numbers side by side at 32 px take 230 px, and a card has 183. Such lines are shown in the
 * formats that give the line the whole width. The schema below refuses them, and so does
 * `generateItem`: content validation does not see every item a child can be given.
 */
export const crowdedLineCards = ({ items }: Pick<Config, 'items'>): number[] =>
  items.flatMap(({ stimulus: s }, k) =>
    s?.kind === 'number-line' && ((s.marks?.length ?? 0) > 1 || (s.jumps?.length ?? 0) > 0)
      ? [k]
      : [],
  );
export const CROWDED_LINE =
  'a number line on an order card shows at most one mark and no jumps (a card has no room for more at 32 px)';

const configSchema = orderConfigSchema.superRefine((c, ctx) => {
  if (c.items.length < 2) {
    ctx.addIssue({ code: 'custom', path: ['items'], message: 'order needs at least 2 items' });
  }
  // Place names fit hundreds, tens and ones: two or three single-digit cards.
  if (
    c.cue === 'places' &&
    (c.items.length > 3 ||
      c.items.some((i) => !Number.isInteger(i.value) || i.value < 0 || i.value > 9))
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['cue'],
      message: 'cue places needs 2 or 3 cards of one digit each',
    });
  }
  const ids = c.items.map((i) => i.id);
  if (new Set(ids).size !== ids.length) {
    ctx.addIssue({ code: 'custom', path: ['items'], message: 'item ids must be distinct' });
  }
  sharedScaleIssues(
    c.items.map((i) => i.stimulus),
    ctx,
    c.items.map((_, k) => ['items', k, 'stimulus']),
  );
  // A card is too small for a chart: its axis numerals cannot keep 32 px (05 §11) in a card's
  // picture box (about 110 × 60 px in the smallest area). Charts are compared side by side
  // (`compare`) or read in the bar-graph formats, never ordered as cards.
  c.items.forEach((item, k) => {
    if (item.stimulus?.kind === 'chart') {
      ctx.addIssue({
        code: 'custom',
        path: ['items', k, 'stimulus'],
        message: 'an order card cannot show a chart (its numerals would be under 32 px)',
      });
    }
  });
  // Nor has it room for a line with several places.
  for (const k of crowdedLineCards(c)) {
    ctx.addIssue({ code: 'custom', path: ['items', k, 'stimulus'], message: CROWDED_LINE });
  }
  for (const [slot, id] of Object.entries(c.fixed ?? {})) {
    const k = Number(slot);
    if (!Number.isInteger(k) || k < 0 || k >= c.items.length || !ids.includes(id)) {
      ctx.addIssue({
        code: 'custom',
        path: ['fixed', slot],
        message: 'fixed slot or id is invalid',
      });
    }
  }
});

function sortedGapRatio(values: number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const range = (v[v.length - 1] as number) - (v[0] as number);
  if (range <= 0) return 0;
  let gap = Number.POSITIVE_INFINITY;
  for (let i = 1; i < v.length; i += 1)
    gap = Math.min(gap, (v[i] as number) - (v[i - 1] as number));
  return gap / range;
}

export const order: FormatModel<'order', OrderState> = {
  format: 'order',
  configSchema,
  features: {
    items: { weight: 0.3, doc: 'item count − 3' },
    closeness: { weight: 0.5, doc: 'smallest gap ÷ range < 0.1' },
    desc: { weight: 0.3, doc: 'descending order' },
    magnitude: { weight: 0.3, doc: 'digits of the largest value − 1' },
  },
  featureValues(c: Config) {
    const values = c.items.map((i) => i.value);
    return {
      items: Math.max(0, c.items.length - 3),
      closeness: sortedGapRatio(values) < 0.1 ? 1 : 0,
      desc: c.direction === 'desc' ? 1 : 0,
      magnitude: Math.max(0, Math.max(...values.map(digitCount)) - 1),
    };
  },
  initialState(config) {
    const slots: (string | null)[] = config.items.map(() => null);
    for (const [slot, id] of Object.entries(config.fixed ?? {})) slots[Number(slot)] = id;
    return { config, slots, highlighted: null };
  },
  apply(s, a) {
    switch (a.op) {
      case 'drag': {
        const id = argString(a, 'id');
        const slot = argNumber(a, 'slot');
        if (id === undefined || slot === undefined || slot < 0 || slot >= s.slots.length) return s;
        if (!s.config.items.some((i) => i.id === id)) return s;
        const fixed = s.config.fixed ?? {};
        const fixedSlots = new Set(Object.keys(fixed).map(Number));
        // Fixed slots and fixed items never move.
        if (fixedSlots.has(slot) || Object.values(fixed).includes(id)) return s;
        // Moving an item frees its old slot; whatever occupied the target goes back to the tray.
        const slots = s.slots.map((x, i) => (x === id && !fixedSlots.has(i) ? null : x));
        slots[slot] = id;
        return { ...s, slots };
      }
      case 'highlight':
        return { ...s, highlighted: argString(a, 'id') ?? null };
      case 'answer': {
        // The generic answer op (03 §6.3): `{ values }` in slot order fills every open slot with
        // an item of that value. Fixed slots keep their item (their value must match); any other
        // shape leaves the state unchanged.
        const values = argNumbers(a, 'values');
        if (values === undefined || values.length !== s.slots.length) return s;
        const fixed = s.config.fixed ?? {};
        const fixedIds = new Set(Object.values(fixed));
        const free = s.config.items.filter((i) => !fixedIds.has(i.id));
        const slots: string[] = [];
        for (let k = 0; k < values.length; k++) {
          const pinned = fixed[k];
          const want = values[k] as number;
          if (pinned !== undefined) {
            if (s.config.items.find((i) => i.id === pinned)?.value !== want) return s;
            slots.push(pinned);
            continue;
          }
          const at = free.findIndex((i) => i.value === want);
          if (at < 0) return s;
          slots.push((free[at] as { id: string }).id);
          free.splice(at, 1);
        }
        return { ...s, slots };
      }
      default:
        throw new UnsupportedOpError('order', a.op);
    }
  },
  toResponse(s) {
    if (s.slots.some((x) => x === null)) return null;
    const byId = new Map(s.config.items.map((i) => [i.id, i.value]));
    return { kind: 'numbers', values: s.slots.map((id) => byId.get(id as string) as number) };
  },
};
