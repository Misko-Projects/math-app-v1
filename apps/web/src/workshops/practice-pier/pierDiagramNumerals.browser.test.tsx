// Refs #333. The numbers printed in a number line or a split rectangle, as drawn on the pier: big
// enough to read, clear of each other, every one there and on its own mark, before the answer,
// while it is typed, after a wrong try and after the right answer.
import * as engine from '@number-island/engine';
import type { GeneratedItem, ItemTemplate, StimulusSpec } from '@number-island/shared';
import { type AgeMode, planLine, UiProvider } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { PlayItemScreen } from '../play/PlayScreen';
import {
  content,
  findings,
  fitState,
  frame,
  itemOf,
  longestLine,
  measureScreen,
  pressPadKey,
  root,
  settle,
  setupFitHarness,
  setViewport,
  show,
  stageEl,
} from './pierFitHarness';

setupFitHarness();

/** The least a printed numeral is drawn at each screen, px (05 §11; 40 from the iPad up, #238). */
const FLOORS = { '960x600': 32, '800x1280': 32, '1180x820': 40, '1280x800': 40 } as const;
type Viewport = keyof typeof FLOORS;
const VIEWPORTS = Object.keys(FLOORS) as Viewport[];
const MODES = ['k', 'g1-up'] as const;
const TEMPLATES = ['CNT.11.t4', 'CNT.18.t2', 'MUL.20.t1', 'PV.06.t3'];
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** Clear space between two labels of one row, px. */
const CLEAR = 4;

type LineSpec = Extract<StimulusSpec, { kind: 'number-line' }>;
type AreaSpec = Extract<StimulusSpec, { kind: 'area-model' }>;

const tpl = (id: string) => content.store.graph.templates[id] as ItemTemplate;
const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

interface Numeral {
  text: string;
  px: number;
  /** The glyphs' own box on screen, not the line box. */
  ink: { left: number; right: number; top: number; bottom: number };
  x: number;
}

const pen = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;

/** A printed numeral as drawn: its size on screen and where its ink is. */
function numeral(el: Element): Numeral {
  const range = document.createRange();
  range.selectNodeContents(el);
  const box = el instanceof SVGElement ? el.getBoundingClientRect() : range.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const font = Number.parseFloat(cs.fontSize);
  const svg = el instanceof SVGElement ? el.ownerSVGElement : null;
  const scale = svg
    ? svg.getBoundingClientRect().width / svg.width.baseVal.value
    : el.getBoundingClientRect().height / (el as HTMLElement).offsetHeight;
  const px = font * scale;
  const text = (el.textContent ?? '').trim();
  pen.font = `${cs.fontWeight} ${px}px ${cs.fontFamily}`;
  const m = pen.measureText(text);
  const x = (box.left + box.right) / 2;
  const baseline = box.top + m.fontBoundingBoxAscent;
  const half = m.width / 2;
  return {
    text,
    px,
    x,
    ink: {
      left: x - half - m.actualBoundingBoxLeft,
      right: x - half + m.actualBoundingBoxRight,
      top: baseline - m.actualBoundingBoxAscent,
      bottom: baseline + m.actualBoundingBoxDescent,
    },
  };
}

const centre = (el: Element) => {
  const r = el.getBoundingClientRect();
  return (r.left + r.right) / 2;
};

/** What a line prints against what it was given, and each label against its own mark. */
function lineProblems(pic: Element, spec: LineSpec, marks: readonly Numeral[]): string[] {
  const out: string[] = [];
  const given = (spec.marks ?? []).flatMap((m) => (m.label === undefined ? [] : [m.label]));
  const drawn = marks.map((n) => n.text);
  if (drawn.join() !== given.join())
    out.push(`prints ${drawn.join(' ')}, given ${given.join(' ')}`);
  for (const [i, g] of [...pic.querySelectorAll('.ni-numberline__mark')].entries()) {
    const mark = g.querySelector('circle, .ni-numberline__pointer');
    const label = marks[i];
    if (mark && label && Math.abs(centre(mark) - label.x) > 1) {
      out.push(`"${label.text}" is ${(label.x - centre(mark)).toFixed(1)} px off its mark`);
    }
  }
  const name = pic.querySelector('[aria-label]')?.getAttribute('aria-label') ?? '';
  for (const g of given) if (!name.includes(g === '?' ? 'missing' : g)) out.push(`unnamed "${g}"`);
  return out;
}

/** The same for a split rectangle: its side, each part's value over it and what the part holds. */
function splitProblems(pic: Element, spec: AreaSpec): string[] {
  const out: string[] = [];
  const parts = spec.split?.parts ?? [];
  const over = [...pic.querySelectorAll('.ni-am__side[data-side="w"]')].map(numeral);
  if (over.map((n) => n.text).join(' ') !== parts.map(grouped).join(' ')) {
    out.push(`prints ${over.map((n) => n.text).join(' ')}, given ${parts.map(grouped).join(' ')}`);
  }
  const side = pic.querySelector('.ni-am__side[data-side="h"]')?.textContent;
  if (side !== String(spec.h)) out.push(`side ${side}, given ${spec.h}`);
  const { written = [], asked } = spec.split ?? {};
  const given = parts.map((p, i) =>
    written.includes(i) ? grouped(p * spec.h) : asked === i ? '?' : 'nothing',
  );
  const drawn = [...pic.querySelectorAll('.ni-am__part')];
  const held = drawn.map((part) => part.textContent?.trim() || 'nothing');
  if (held.join() !== given.join()) {
    out.push(`parts hold ${held.join(', ')}, given ${given.join(', ')}`);
  }
  for (const [i, part] of drawn.entries()) {
    const r = part.getBoundingClientRect();
    const n = over[i];
    if (!n) continue;
    // The parts lie inside the rectangle's 3 px felt edge, their values over its outer edge.
    if (Math.abs(centre(part) - n.x) > 3.5) out.push(`"${n.text}" is off its part`);
    if (n.ink.left < r.left || n.ink.right > r.right)
      out.push(`"${n.text}" is wider than its part`);
  }
  return out;
}

/** The pictures an item gives, in the order they are drawn. */
function pictures(item: GeneratedItem): (LineSpec | AreaSpec)[] {
  const w = item.widget;
  const given =
    w.format === 'number-pad'
      ? [w.stimulus]
      : w.format === 'order'
        ? w.items.map((it) => it.stimulus)
        : [];
  return given.filter(
    (s): s is LineSpec | AreaSpec => s?.kind === 'number-line' || s?.kind === 'area-model',
  );
}

const QUESTION = '.ni-npw__stimulus, .ni-ord__card .ni-ord__pic, .ni-ord__slot .ni-ord__pic';
const NUMERALS =
  '.ni-numberline__marklabel, .ni-numberline__numeral, .ni-am__side, .ni-am__part, .ni-am__area';

/** Every problem with the numbers `pics` print, drawn as `specs`. */
function numeralProblems(
  pics: readonly Element[],
  specs: readonly (LineSpec | AreaSpec)[],
  floor: number,
): string[] {
  const out: string[] = [];
  if (pics.length !== specs.length) out.push(`${pics.length} pictures of ${specs.length}`);
  const names = specs.map((s) =>
    s.kind === 'number-line' ? (s.marks ?? []).map((m) => m.label).join() : '',
  );
  for (const pic of pics) {
    const nums = [...pic.querySelectorAll(NUMERALS)]
      .filter((el) => el.textContent?.trim())
      .map(numeral);
    if (nums.length === 0) out.push('no numerals');
    // Cards move between the tray and the boxes: a card's line is found by the number it prints.
    const spec =
      specs.length === 1 ? specs[0] : specs[names.indexOf(nums.map((n) => n.text).join())];
    if (!spec) out.push(`no picture prints ${nums.map((n) => n.text).join(' ')}`);
    else if (spec.kind === 'number-line') out.push(...lineProblems(pic, spec, nums));
    else out.push(...splitProblems(pic, spec));
    // What frames the picture: its paper card, or the order card's face.
    const card = (
      pic.querySelector('.ni-stimulus') ??
      pic.closest('.ni-ord__card, [data-placed]') ??
      pic
    ).getBoundingClientRect();
    for (const [i, a] of nums.entries()) {
      if (a.px < floor - 0.05) out.push(`"${a.text}" drawn at ${a.px.toFixed(1)} px`);
      const inside = Math.min(
        a.ink.left - card.left,
        card.right - a.ink.right,
        a.ink.top - card.top,
        card.bottom - a.ink.bottom,
      );
      if (inside < 3) out.push(`"${a.text}" ${inside.toFixed(1)} px inside its card`);
      for (const b of nums.slice(i + 1)) {
        const across = Math.max(a.ink.left - b.ink.right, b.ink.left - a.ink.right);
        const down = Math.max(a.ink.top - b.ink.bottom, b.ink.top - a.ink.bottom);
        if (Math.max(across, down) < CLEAR) {
          out.push(`"${a.text}" ${Math.max(across, down).toFixed(1)} px from "${b.text}"`);
        }
      }
    }
  }
  return out;
}

/** The question on screen now: its layout, its targets and the numbers its pictures print. */
async function problemsNow(item: GeneratedItem, mode: AgeMode, viewport: Viewport) {
  const stage = await settle(item.templateId);
  if (!stage) return ['the widget did not render'];
  const pics = [...stage.querySelectorAll(QUESTION)];
  const out = [
    ...findings(measureScreen(stage, item, mode)),
    ...numeralProblems(pics, pictures(item), FLOORS[viewport]),
  ];
  // Never the answer: it is not printed, and a missing number is only ever called missing.
  if (item.widget.format === 'number-pad') {
    const values =
      item.answer.kind === 'number'
        ? [item.answer.value]
        : item.answer.kind === 'numbers'
          ? item.answer.values
          : [];
    const said = pics.map((p) =>
      [p.textContent, ...[...p.querySelectorAll('[aria-label]')].map((e) => e.ariaLabel)].join(' '),
    );
    // How many are missing is said as a number: not one of the picture's.
    const words = said
      .join(' ')
      .replace(/\d+ marks are missing/g, '')
      .replaceAll(',', '')
      .match(/\d+/g);
    for (const v of values) if (words?.includes(String(v))) out.push(`shows the answer ${v}`);
  }
  // Targets: 80 px in kindergarten, 64 from grade 1, 12 px apart (06 §4).
  const least = mode === 'k' ? 80 : 64;
  const controls = [
    ...stage.querySelectorAll<HTMLElement>(
      '.ni-npw button, .ni-ord__card, .ni-ord__slot:has(.ni-drop-target), .ni-ord__check button',
    ),
  ].map((el) => el.getBoundingClientRect());
  for (const [i, a] of controls.entries()) {
    const side = Math.min(a.width, a.height);
    if (side < least - 0.01) out.push(`target ${side.toFixed(1)} px`);
    for (const b of controls.slice(i + 1)) {
      const gap = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
      if (gap < 12 - 0.01) out.push(`targets ${gap.toFixed(1)} px apart`);
    }
  }
  return out;
}

/** The right answer, first box to last: numbers, or the values of the cards in order. */
function rightValues(item: GeneratedItem): number[] {
  const { answer, widget } = item;
  if (widget.format === 'order') {
    const up = widget.items.map((it) => it.value).sort((a, b) => a - b);
    return widget.direction === 'asc' ? up : up.reverse();
  }
  if (answer.kind === 'number') return [answer.value];
  return answer.kind === 'numbers' ? answer.values : [];
}

/** A wrong try of the same width: every number one off, or the first two cards swapped. */
function wrongValues(item: GeneratedItem): number[] {
  const right = rightValues(item);
  if (item.widget.format !== 'order') return right.map((v) => (v % 10 === 9 ? v - 1 : v + 1));
  const [first, second, ...rest] = right as [number, number, ...number[]];
  return [second, first, ...rest];
}

/**
 * Enters an answer as a child does, over what is there: digits that differ are rubbed out, placed
 * cards go back to the tray. Check is not pressed.
 */
async function enterAnswer(
  item: GeneratedItem,
  values: readonly number[] = rightValues(item),
  eachKey: () => Promise<void> = async () => {},
): Promise<void> {
  const { widget } = item;
  const all = (selector: string) => [...(stageEl()?.querySelectorAll<HTMLElement>(selector) ?? [])];
  if (widget.format === 'number-pad') {
    for (const [i, v] of values.entries()) {
      const digits = String(v);
      const typed = () => (all('.ni-npw__blank')[i]?.textContent ?? '').replace(/\D/g, '');
      const press = async (key: string) => {
        await pressPadKey(key);
        await eachKey();
      };
      all('.ni-npw__blank')[i]?.click();
      for (let left = typed().length; left > 0 && !digits.startsWith(typed()); left -= 1) {
        await press('back');
      }
      for (const digit of digits.slice(typed().length)) await press(digit);
    }
    return;
  }
  if (widget.format !== 'order') throw new Error(widget.format);
  const tap = async (selector: string) => {
    const el = all(selector)[0];
    if (!el) throw new Error(`nothing at ${selector}`);
    await userEvent.click(el);
  };
  for (const _ of all('button[data-placed]')) await tap('button[data-placed]');
  for (const [k, v] of values.entries()) {
    await tap(`[data-card="${widget.items.find((it) => it.value === v)?.id}"]`);
    await tap(`[data-slot-pad="${k}"]`);
  }
}

/** Presses Check: everything it sent. */
async function pressCheck(item: GeneratedItem): Promise<unknown[]> {
  fitState.responses.length = 0;
  const check = stageEl()?.querySelector('.ni-check');
  if (!check) throw new Error('no Check');
  await userEvent.click(check);
  await settle(item.templateId);
  return [...fitState.responses];
}

/** How far Check is drawn below its laid-out place, px (`.ni-btn:disabled` sits 4 px lower). */
const checkLift = (el: Element) => new DOMMatrix(getComputedStyle(el).transform).m42;

/** The same item on screen after the right answer, as the app shows it: the widget is locked. */
function showRight(item: GeneratedItem, mode: AgeMode): void {
  const { answer: _answer, ...presented } = item;
  root.render(
    <UiProvider
      ageMode={mode}
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      <PlayItemScreen
        item={presented}
        tier={item.tier}
        itemKey={fitState.shown}
        phase="feedback"
        cue={{ kind: 'right', say: 'fb.correct.1' }}
        line={{ say: 'fb.correct.1' }}
        progress={{ done: 1, total: 5 }}
        onLeave={() => {}}
        onNext={() => {}}
        onHint={() => {}}
        onReplayPrompt={() => {}}
        onClosePicture={() => {}}
        onResponse={() => {}}
        onInteract={() => {}}
      />
    </UiProvider>,
  );
}

describe.each(VIEWPORTS)('numbers printed in a diagram at %s (#333)', (viewport) => {
  it.each(MODES)(
    'read, stand clear and stay on their marks, seeds 1 to 9, %s mode',
    async (mode) => {
      await setViewport(viewport);
      const problems: string[] = [];
      for (const template of TEMPLATES) {
        for (const seed of SEEDS) {
          const item = itemOf({ template, seed });
          show(item, mode);
          for (const p of await problemsNow(item, mode, viewport)) {
            problems.push(`${template} seed ${seed}: ${p}`);
          }
        }
      }
      expect(problems).toEqual([]);
    },
  );
});

/** The most crowded items: three-digit ends one step apart, and the widest rectangle. */
const CROWDED: [string, string, Record<string, string | number>][] = [
  ['100 ? ? ? 104', 'CNT.18.t2', { start: 100, step: 1, dir: 1, length: 4 }],
  ['115 ? ? ? 119', 'CNT.18.t2', { start: 115, step: 1, dir: 1, length: 4 }],
  ['99 ? 101', 'CNT.18.t2', { start: 99, step: 1, dir: 1, length: 2 }],
  ['94 ? ? ?', 'CNT.11.t4', { start: 94, step: 2, dir: 1, length: 3 }],
  ['9 × 9,999', 'MUL.20.t1', { a: 9999, b: 9 }],
];

/** A question from its first drawing, through a wrong try, to the right answer: what goes wrong. */
async function wholeQuestion(item: GeneratedItem, mode: AgeMode): Promise<string[]> {
  const problems: string[] = [];
  const sent = (values: number[]) =>
    item.answer.kind === 'number'
      ? { kind: 'number', value: values[0] }
      : { kind: 'numbers', values };
  for (const viewport of ['960x600', '1180x820'] as const) {
    await setViewport(viewport);
    const note = async (state: string) => {
      for (const p of await problemsNow(item, mode, viewport)) {
        problems.push(`${viewport} ${state}: ${p}`);
      }
    };
    show(item, mode);
    await note('before');
    await enterAnswer(item, wrongValues(item));
    await note('wrong');
    expect(await pressCheck(item), 'the wrong try').toEqual([sent(wrongValues(item))]);
    show(item, mode, { line: longestLine(item) }, undefined, true);
    await note('look again');
    await enterAnswer(item);
    await note('corrected');
    expect(await pressCheck(item), 'the right answer').toEqual([sent(rightValues(item))]);
    showRight(item, mode);
    await note('right');
  }
  return problems;
}

describe.each(MODES)('a crowded diagram through its whole question, %s mode (#333)', (mode) => {
  it.each(CROWDED)('%s: before, a wrong try, look again, right', async (_name, id, params) => {
    const item = engine.generateItemFromParams(tpl(id), params);
    expect(await wholeQuestion(item, mode)).toEqual([]);
  });

  it('order cards on a line: before, a wrong order, look again, right', async () => {
    const item = itemOf({ template: 'PV.06.t3', seed: 1 });
    expect(await wholeQuestion(item, mode)).toEqual([]);
  });
});

/** The same pictures with the keys beside them: the sentence stepped down, then as it always was. */
const KEYS_BESIDE: [string, number, AgeMode][] = [
  ['MUL.20.t1', 2, 'k'],
  ['MUL.19.t1', 2, 'k'],
  ['MUL.20.t1', 1, 'g1-up'],
  ['MUL.20.t1', 3, 'g1-up'],
  ['MUL.19.t1', 1, 'k'],
  ['CNT.18.t2', 2, 'g1-up'],
];

it('nothing moves under the child’s finger while a crowded answer is typed (#333)', async () => {
  await setViewport('960x600');
  const moved: string[] = [];
  const typed: [string, GeneratedItem, AgeMode][] = [
    ...CROWDED.map(([name, id, params]): [string, GeneratedItem, AgeMode] => [
      name,
      engine.generateItemFromParams(tpl(id), params),
      'k',
    ]),
    ...KEYS_BESIDE.map(([template, seed, mode]): [string, GeneratedItem, AgeMode] => [
      `${template} seed ${seed} ${mode}`,
      itemOf({ template, seed }),
      mode,
    ]),
  ];
  for (const [name, item, mode] of typed) {
    show(item, mode);
    await settle(item.templateId);
    // Where each part is laid out. Check rises when it can be pressed: that lift is its own, and is
    // checked by itself below.
    const layout = () =>
      [
        ...(stageEl()?.querySelectorAll('.ni-npw button, .ni-npw__stimulus, .ni-npw__text') ?? []),
      ].map((el) => {
        const r = el.getBoundingClientRect();
        const up = el.matches('.ni-check') ? checkLift(el) : 0;
        return [r.left, r.top - up, r.right, r.bottom - up];
      });
    const start = layout();
    let most = 0;
    const lifts: string[] = [];
    const note = async () => {
      for (const [i, now] of layout().entries()) {
        for (const [j, at] of now.entries()) {
          most = Math.max(most, Math.abs(at - (start[i]?.[j] ?? Number.NaN)));
        }
      }
      const check = stageEl()?.querySelector<HTMLButtonElement>('.ni-check');
      // The lift is animated: read it at rest.
      await frame();
      await Promise.allSettled((check?.getAnimations() ?? []).map((a) => a.finished));
      lifts.push(check ? `${check.disabled ? 'off' : 'on'} ${checkLift(check)}` : 'no Check');
    };
    await note();
    await enterAnswer(item, rightValues(item), note);
    if (!(most <= 1)) moved.push(`${name}: ${most.toFixed(1)} px`);
    // Off and 4 px low until the last digit of the last box, then on and level.
    const first = lifts.indexOf('on 0');
    const steady =
      first > 0 &&
      lifts.slice(0, first).every((l) => l === 'off 4') &&
      lifts.slice(first).every((l) => l === 'on 0');
    if (!steady) moved.push(`${name}: Check ${lifts.join(', ')}`);
  }
  expect(moved).toEqual([]);
});

/** Pictures that read only with the keys under the question, and the layout each settles in. */
const UNDER_KEYS: [string, number, AgeMode, string][] = [
  ['MUL.20.t1', 1, 'k', 'beside'],
  ['MUL.20.t1', 3, 'k', 'beside'],
  ['MUL.19.t1', 3, 'k', 'beside'],
  // Here it is the sentence, with its three boxes, that is too wide beside the keys.
  ['CNT.18.t2', 2, 'k', 'beside'],
  ['CNT.18.t2', 3, 'k', 'beside'],
  ['CNT.18.t2', 3, 'g1-up', 'row'],
];

it('the keys stay in one place from the first drawing to the right answer (#333)', async () => {
  await setViewport('960x600');
  const jumps: string[] = [];
  for (const [template, seed, mode, settled] of UNDER_KEYS) {
    const item = itemOf({ template, seed });
    const before = stageEl()?.querySelector('.ni-npw') ?? null;
    // Every frame of this question's pad: its layout, its height and where its first key is.
    const drawn: { ask: string; height: number; left: number; top: number }[] = [];
    let on = true;
    const watch = () => {
      if (!on) return;
      const pad = stageEl()?.querySelector<HTMLElement>('.ni-npw');
      const key = pad?.querySelector('.ni-pad__key')?.getBoundingClientRect();
      if (pad && pad !== before && key) {
        const ask = pad.dataset.ask ?? '';
        drawn.push({ ask, height: pad.offsetHeight, left: key.left, top: key.top });
      }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    show(item, mode);
    await settle(template);
    await enterAnswer(item);
    showRight(item, mode);
    await settle(template);
    on = false;
    const span = (of: 'height' | 'left' | 'top') => {
      const all = drawn.map((d) => d[of]);
      return Math.max(...all) - Math.min(...all);
    };
    const layouts = drawn.map((d) => d.ask).filter((a, i, all) => a !== all[i - 1]);
    const far = Math.max(span('left'), span('top'));
    const seen = `${template} seed ${seed} ${mode}: ${layouts.join(' > ')}, keys ${far.toFixed(1)} px`;
    const places = drawn
      .map((d) => `${d.top.toFixed(1)} in ${d.height}`)
      .filter((p, i, all) => p !== all[i - 1]);
    console.info(`i333 keys ${seen}, ${drawn.length} frames: ${places.join(' > ')}`);
    // At most the few pixels the feedback takes from the room, never to another place.
    if (layouts.join() !== settled || !(far <= 8)) jumps.push(seen);
  }
  expect(jumps).toEqual([]);
});

it('a hint’s own line and rectangle read at the smallest screen (#333)', async () => {
  await setViewport('960x600');
  const problems: string[] = [];
  for (const [name, id, params] of CROWDED) {
    const item = engine.generateItemFromParams(tpl(id), params);
    const given = item.hints.flatMap((h) => {
      const o = h.overlay;
      return o?.kind === 'number-line' || o?.kind === 'area-model' ? [o] : [];
    });
    for (const picture of given) {
      show(item, 'k', { picture });
      let card: Element | null = null;
      for (let i = 0; i < 120 && !card?.querySelector('.ni-stimulus'); i += 1) {
        await new Promise(requestAnimationFrame);
        card = document.querySelector('[data-testid="pier-hint-picture"]');
      }
      await settle(id);
      const pic = card?.querySelector('.ni-stimulus')?.parentElement;
      if (!pic) problems.push(`${name}: no hint picture`);
      else for (const p of numeralProblems([pic], [picture], 32)) problems.push(`${name}: ${p}`);
    }
  }
  expect(problems).toEqual([]);
});

it('labels take two rows only in a room too narrow for one (#333)', async () => {
  const id = 'CNT.18.t2';
  const item = engine.generateItemFromParams(tpl(id), { start: 100, step: 1, dir: 1, length: 4 });
  const seen: { width: number; rows: number; problems: string[] }[] = [];
  // Below the 960 px minimum on purpose, where one row runs out of room. Under 862 px the pad stacks
  // its keys under the question (`STACK_BELOW_W`), which no room this low can hold.
  const widths = [960, 958, 956, 954, 952, 950, 940, 930, 920, 910, 900, 890, 880, 870];
  for (const width of widths) {
    await setViewport(`${width}x600`);
    show(item, 'k');
    const stage = await settle(id);
    const pics = [...(stage?.querySelectorAll(QUESTION) ?? [])];
    const tops = [...(stage?.querySelectorAll('.ni-numberline__marklabel') ?? [])].map(
      (el) => el.getAttribute('y') ?? '',
    );
    seen.push({
      width,
      rows: new Set(tops).size,
      problems: numeralProblems(pics, pictures(item), 32),
    });
  }
  console.info(`i333 rows ${JSON.stringify(seen)}`);
  expect(seen[0]?.rows).toBe(1);
  const firstTwo = seen.findIndex((s) => s.rows === 2);
  expect(firstTwo).toBeGreaterThan(0);
  // Every width reads, on both sides of the change, and it changes once.
  expect(seen.filter((s) => s.problems.length > 0)).toEqual([]);
  expect(seen.slice(firstTwo).every((s) => s.rows === 2)).toBe(true);
});
