// Workshop dressing (02 §5.6): how a themed workshop makes a question look like itself without
// touching the item. No widget lets its host choose what is drawn, so a workshop hands the widget a
// dressed copy of the item's config: the counted sprite swapped for the workshop's own. Dressing is
// render-only: the runner, the checker, the events and the seeds keep the template's item, and the
// widget's layout and rules see the same counts, groups and positions.
//
// One function dresses everything a child sees of an item: the widget, a hint's picture and the
// worked example of a lesson, so the lesson never shows shells where the question shows fireflies.
// A set drawn in two tones (coloured sub-groups, a part-whole picture) or with objects that must
// not be counted is never dressed: there the sprite's colour or kind is part of the maths. A
// template whose words name a sprite (prompt, hints, feedback, lesson lines) is never dressed
// either: a picture must not contradict what the child hears. Framework-free.

import type { ObjectSet, SpriteId, StimulusSpec, WidgetConfig } from '@number-island/shared';

export interface WidgetDressing {
  /** The sprite drawn for a template's sprite, or undefined to keep it. */
  sprite(sprite: SpriteId): SpriteId | undefined;
  /** Templates never dressed: their words name a sprite this dressing would replace. */
  undressed: ReadonlySet<string>;
}

/** A set whose sprite can change without changing the maths: one kind, one tone, all counted. */
function plainSet(set: ObjectSet): boolean {
  return set.groups === undefined && set.distractors === undefined;
}

function walk(value: unknown, dressing: WidgetDressing): unknown {
  if (Array.isArray(value)) {
    let changed = false;
    const out = value.map((v) => {
      const d = walk(v, dressing);
      if (d !== v) changed = true;
      return d;
    });
    return changed ? out : value;
  }
  if (value === null || typeof value !== 'object') return value;
  const obj = value as Record<string, unknown>;
  // An object set (tap-count's set, an `objects` stimulus, a numeral-pick card's picture).
  if (typeof obj.sprite === 'string' && typeof obj.count === 'number' && 'layout' in obj) {
    if (!plainSet(obj as unknown as ObjectSet)) return value;
    const sprite = dressing.sprite(obj.sprite);
    return sprite === undefined ? value : { ...obj, sprite };
  }
  // make-set's supply: every object it holds is the same sprite in the same tone.
  if (obj.format === 'make-set' && obj.source && typeof obj.source === 'object') {
    const source = obj.source as { sprite: SpriteId; supply: number };
    const sprite = dressing.sprite(source.sprite);
    return sprite === undefined ? value : { ...obj, source: { ...source, sprite } };
  }
  let changed = false;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const d = walk(v, dressing);
    if (d !== v) changed = true;
    out[k] = d;
  }
  return changed ? out : value;
}

/**
 * What a child sees of the template's `value` (its widget config, a hint's picture, a lesson
 * example's widget) in a workshop with this dressing. Returns `value` itself when nothing changes.
 */
export function dress<T extends WidgetConfig | StimulusSpec>(
  templateId: string,
  value: T,
  dressing: WidgetDressing | undefined,
): T {
  if (!dressing || dressing.undressed.has(templateId)) return value;
  return walk(value, dressing) as T;
}
