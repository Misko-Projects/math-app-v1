import type { WidgetConfig } from '@number-island/shared';
import { composeStories, type Meta, type StoryObj } from '@storybook/react-vite';
import { act, type ReactElement, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { clearAllMocks, expect } from 'storybook/test';
import type { WidgetRegistry } from './types';
import { WidgetHost } from './WidgetHost';

/**
 * Kindergarten mode shows no written word inside an activity (06 §3, #36): a kindergartner who is
 * ahead reaches grade 1–2 activities too. Every widget story is drawn again in kindergarten mode
 * (text labels off) and each word left on screen is listed; numerals and signs are not words.
 * A word that may stay is in `ALLOWED`, with its reason. The list may only shrink: a new word
 * fails, and so does a listed word that is no longer drawn.
 */
const modules = import.meta.glob<Record<string, unknown>>('./*/*.stories.tsx', { eager: true });

/**
 * Why a word stays. The numbered groups are what is left of #36's list: "grade" is the lowest
 * grade of a template that shows it; "said" is whether a kindergartner hears it today (the
 * prompt, or a tap).
 */
const WHY = {
  unit: 'A unit symbol (cm, in, ft, kg), written as a sign is, not a word to read.',
  story: 'Story scaffolding (gallery cell titles, a test harness button): never in the app.',
  g1: '1. clock-set elapsed card roles ("It starts at", "Add 45 minutes"): grade 3. Not said; the prompt says the start and the minutes. The other cards show a flag and a clock (#36).',
  g2: '2. money tags ("Buy it for", "They gave", "In the tray", "Found"): coin-pay grade 2, make-change grade 3. Not said (aria-hidden; the accessible name has it). Proposal: a picture per tag (price tag, purse, tray).',
  g4: '4. perimeter-walk target ("Make 12 squares inside / all the way around", "Not this one"): grade 3. Not said (aria-hidden). Proposal: a picture of squares inside or a loop around, and a crossed-out shape.',
  g7: '7. balance "Clue": grade 3, said on tap (speakOnTap, on for a kindergartner by default). The kit has no clue picture yet.',
  g8: '8. options that are the item itself (fraction names grade 3, numeral-pick ordinals, expanded-form number names grade 1, clock-read a.m./p.m. grade 2): reading them is the task, and each is said on tap (speakOnTap, on for a kindergartner by default).',
  g11: '11. area model "square meters", "square feet": grade 3. Not said. Proposal: the unit symbol (m², ft²).',
} as const;

/**
 * The words that may stay: in this story file (`widgets/<file>.stories.tsx`), in an element whose
 * first class (or tag) is `where`, exactly these texts (`null`: any text, still drawn somewhere).
 */
const ALLOWED: { file: string; where: string; words: string[] | null; why: string }[] = [
  { file: 'area-tiles/AreaTilesWidget', where: 'ni-atw__unit', words: ['cm'], why: WHY.unit },
  {
    file: 'clock-set/ClockSetWidget',
    where: 'ni-cset__cardlabel',
    words: ['Add 45 minutes', 'Add 719 minutes', 'Back 40 minutes', 'It ends at', 'It starts at'],
    why: WHY.g1,
  },
  {
    file: 'expanded-form/ExpandedFormWidget',
    where: 'SPAN',
    words: [
      'four thousand three hundred five',
      'three thousand forty-five',
      'three thousand four hundred fifty',
      'three thousand four hundred five',
    ],
    why: WHY.g8,
  },
  {
    file: 'make-change/MakeChangeWidget',
    where: 'ni-money__tag-label',
    words: ['Buy it for', 'They gave'],
    why: WHY.g2,
  },
  { file: 'kit/FeltSprites', where: 'story-cell__name', words: null, why: WHY.story },
  { file: 'kit/Kit', where: 'story-cell__name', words: null, why: WHY.story },
  {
    file: 'tap-count/TapCountWidget',
    where: 'BUTTON',
    words: ['Enable input (story harness)'],
    why: WHY.story,
  },
  { file: 'balance/BalanceWidget', where: 'ni-bal__tag', words: ['Clue'], why: WHY.g7 },
  {
    file: 'coin-pay/CoinPayWidget',
    where: 'ni-money__tag-label',
    words: ['Buy it for', 'Found', 'In the tray'],
    why: WHY.g2,
  },
  {
    file: 'measure-length/MeasureLengthWidget',
    where: 'ni-ruler__unit',
    words: ['cm', 'ft', 'in'],
    why: WHY.unit,
  },
  {
    file: 'measure-length/MeasureLengthWidget',
    where: 'ni-mlen__reference-label',
    words: ['1 cm', '1 ft', '1 in'],
    why: WHY.unit,
  },
  {
    file: 'measure-length/MeasureLengthWidget',
    where: 'ni-mlen__reading-unit',
    words: ['in'],
    why: WHY.unit,
  },
  {
    file: 'perimeter-walk/PerimeterWalkWidget',
    where: 'ni-pwalk__target-words',
    words: ['Make'],
    why: WHY.g4,
  },
  {
    file: 'perimeter-walk/PerimeterWalkWidget',
    where: 'ni-pwalk__target-phrase',
    words: ['all the way around', 'squares inside'],
    why: WHY.g4,
  },
  {
    file: 'perimeter-walk/PerimeterWalkWidget',
    where: 'ni-pwalk__not',
    words: ['Not this one'],
    why: WHY.g4,
  },
  {
    file: 'fraction-pick/FractionPickWidget',
    where: 'ni-fpick__word',
    words: ['one fourth', 'one half', 'three fourths'],
    why: WHY.g8,
  },
  { file: 'kit/ChartView', where: 'story-cell__name', words: null, why: WHY.story },
  {
    file: 'kit/AreaModel',
    where: 'ni-am__sq',
    words: ['square feet', 'square meters'],
    why: WHY.g11,
  },
  { file: 'kit/AreaModel', where: 'ni-am__unit', words: ['ft'], why: WHY.unit },
  { file: 'kit/ShapesGauges', where: 'ni-gauge__unit', words: ['kg'], why: WHY.unit },
  { file: 'number-pad/NumberPadWidget', where: 'ni-npw__unit', words: ['cm'], why: WHY.unit },
  {
    file: 'clock-read/ClockReadWidget',
    where: 'SPAN',
    words: ['10:45 pm', '11:45 pm', '12:15 pm', '12:45 pm'],
    why: WHY.g8,
  },
  {
    file: 'numeral-pick/NumeralPickWidget',
    where: 'SPAN',
    words: ['fifth', 'fourth', 'third'],
    why: WHY.g8,
  },
];

const WORD = /\p{L}{2,}/u;

/** The room a text takes. */
function roomOf(node: Text): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(node);
  return range.getBoundingClientRect();
}

const hasSize = (r: DOMRect) => r.width >= 2 && r.height >= 2;

/** Whether a text node is drawn where a child can see it. */
function seen(node: Text): boolean {
  const el = node.parentElement;
  if (!el) return false;
  if (getComputedStyle(el).visibility !== 'visible') return false;
  // A `display: contents` element has no box of its own: the one around it is drawn or not.
  let box = el;
  while (getComputedStyle(box).display === 'contents' && box.parentElement) box = box.parentElement;
  if (!box.checkVisibility({ opacityProperty: true })) return false;
  if (!hasSize(roomOf(node))) return false;
  // Clipped away for screen readers only (VisuallyHidden, .ni-visually-hidden).
  for (let e: HTMLElement | null = el; e; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)') return false;
  }
  return true;
}

/** A text on screen and where it is (its element's first class, or tag). */
type Word = { text: string; where: string };

/** The words drawn under `root` at this moment. */
function wordsIn(root: HTMLElement): Word[] {
  const out: Word[] = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    const text = n.data.trim();
    if (!WORD.test(text) || !seen(n)) continue;
    const el = n.parentElement as HTMLElement;
    out.push({ text, where: el.getAttribute('class')?.split(' ')[0] || el.tagName });
  }
  return out;
}

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (k: number) => (k <= 0 ? resolve() : requestAnimationFrame(() => step(k - 1)));
    step(n);
  });

/**
 * Takes every movement in `box` that ends to its end (one that never ends stays: a pulse, or one
 * at speed 0), and says whether there was one: a word may be invisible until its entrance has
 * played, however slowly.
 */
function endMovements(box: HTMLElement): boolean {
  const playing = box
    .getAnimations({ subtree: true })
    .filter(
      (a) =>
        a.playState === 'running' &&
        a.playbackRate !== 0 &&
        a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY,
    );
  for (const a of playing) a.finish();
  return playing.length > 0;
}

/** Whether a picture holds anything: the browser's own box of what is drawn in it, templates not. */
function holdsAnything(svg: SVGSVGElement): boolean {
  const { width, height } = svg.getBBox();
  // A level or upright line has a length only.
  return width > 0 || height > 0;
}

/**
 * Whether nothing is drawn in `box` yet: no text, no button and no picture that holds anything. It
 * only keeps an empty or unfinished place from passing as "no words" (#395). Whether what is there
 * can be seen well is for the widgets' own tests. A frame with nothing in it is empty, and an `svg`
 * is a frame.
 */
function blank(box: HTMLElement): boolean {
  const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let n = texts.nextNode() as Text | null; n; n = texts.nextNode() as Text | null) {
    if (n.data.trim() !== '' && hasSize(roomOf(n))) return false;
  }
  const buttons = [...box.querySelectorAll('button')];
  if (buttons.some((el) => hasSize(el.getBoundingClientRect()))) return false;
  // The outermost svg has the box of all it draws; one in it may be a template that is not drawn.
  return ![...box.querySelectorAll<SVGSVGElement>('svg:not(svg svg)')].some(holdsAnything);
}

/** How long a story may take to be drawn and come to rest. It only ends a story that never does. */
const REST_MS = 10_000;

/**
 * Every word seen in `box` until its story is drawn and at rest: no widget's code is still on its
 * way (WidgetHost leaves its place empty meanwhile: nothing changes there, and nothing is drawn),
 * the letters have come, two frames bring no change (a widget that measures its room draws again
 * once it has), every movement has ended, and something is drawn. Movements are ended only in a
 * story that has stopped changing: a word that comes on screen before that and moves away again is
 * seen where it was. A story that never gets there fails with `name`.
 */
async function wordsAtRest(name: string, box: HTMLElement, within = REST_MS): Promise<Word[]> {
  const words = new Map<string, Word>();
  let changed = false;
  const watch = new MutationObserver(() => {
    changed = true;
  });
  watch.observe(box, { subtree: true, childList: true, attributes: true, characterData: true });
  const waitsFor = () => {
    if (box.querySelector('.ni-widget__loading')) return "for its widget's code";
    if (document.fonts.status !== 'loaded') return 'for its letters';
    if (changed) return 'to stop changing';
    if (endMovements(box)) return 'for its movements to end';
    return blank(box) ? 'to be drawn' : null;
  };
  const until = performance.now() + within;
  try {
    for (;;) {
      changed = false;
      await frames(2);
      // Seen at any look counts: a word that comes and goes before the rest is on screen too.
      for (const w of wordsIn(box)) words.set(`${w.where} ${w.text}`, w);
      // What `use` draws is not in the page's tree: a word in it could not be found.
      if (box.querySelector('use')) throw new Error(`${name}: draws with <use>, which hides words`);
      const waiting = waitsFor();
      if (waiting === null) return [...words.values()];
      if (performance.now() > until) throw new Error(`${name}: still waits ${waiting}`);
    }
  } finally {
    watch.disconnect();
  }
}

/** A composed story: drawn as a component, with its parameters and play. */
type Composed = {
  parameters?: { ui?: unknown };
  play?: (context: { canvasElement: HTMLElement }) => Promise<void>;
};

/** A story's (or its file's) own age mode, as written. */
const modeOf = (v: unknown) =>
  (v as { globals?: { ageMode?: string } } | undefined)?.globals?.ageMode;

const meta = {
  title: 'Audits/Kindergarten words',
  tags: ['!visual', '!autodocs'],
  parameters: { ui: { bare: true } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const files = Object.keys(modules).sort();
const fileId = (file: string) => file.replace(/^\.\//, '').replace(/\.stories\.tsx$/, '');

/**
 * A story file's stories, each in kindergarten mode: its own text-label choice is dropped too, so
 * the mode decides (06 §3: K shows no words).
 */
function inK(file: string): Record<string, Composed> {
  const mod = modules[file] as Record<string, unknown>;
  const k = (s: unknown) => {
    const o = s as { globals?: object; parameters?: { ui?: object } };
    const ui = { ...(o.parameters?.ui ?? {}), textLabels: undefined };
    return { ...o, globals: { ...o.globals, ageMode: 'k' }, parameters: { ...o.parameters, ui } };
  };
  const csf = Object.fromEntries(
    Object.entries(mod).map(([key, v]) => [key, v && typeof v === 'object' ? k(v) : v]),
  );
  return composeStories(csf as Parameters<typeof composeStories>[0]) as Record<string, Composed>;
}

/** The `ALLOWED` entry that lets `text` stay, if any. */
const allowedFor = (file: string, text: string, where: string) =>
  ALLOWED.find(
    (a) =>
      a.file === fileId(file) && a.where === where && (a.words === null || a.words.includes(text)),
  );

/**
 * Draws `story` into a fresh box under `host`, runs `then` on it and on the words seen until it was
 * at rest, and takes it away.
 */
async function drawn(
  host: HTMLElement,
  name: string,
  story: Composed,
  then: (words: Word[], box: HTMLElement) => Promise<void>,
  within?: number,
): Promise<void> {
  const box = document.createElement('div');
  host.append(box);
  const root = createRoot(box);
  // Each story starts with fresh spies, as in its own run.
  clearAllMocks();
  try {
    await act(async () => {
      const Drawn = story as unknown as () => ReactElement;
      root.render(<Drawn />);
    });
    await then(await wordsAtRest(name, box, within), box);
  } finally {
    act(() => root.unmount());
    box.remove();
  }
}

const hostStory = (play: (host: HTMLElement) => Promise<void>): Story => ({
  render: () => <div data-testid="host" style={{ width: 1180, height: 820 }} />,
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    await play(canvasElement.querySelector<HTMLElement>('[data-testid="host"]') as HTMLElement);
  },
});

/** The widget stories in kindergarten mode, the files in `part` of `PARTS` (a part fits a test). */
const PARTS = 8;

function partStory(part: number): Story {
  return hostStory(async (host) => {
    const found: string[] = [];
    /** Each allowed entry's words still drawn (`*` for an entry that takes any text). */
    const met = new Map<(typeof ALLOWED)[number], Set<string>>();
    const mine = files.filter((_, i) => i % PARTS === part);
    let count = 0;
    for (const file of mine) {
      for (const [name, story] of Object.entries(inK(file))) {
        if ((story.parameters?.ui as { bare?: boolean } | undefined)?.bare) continue;
        await drawn(host, `${fileId(file)} ${name}`, story, async (words) => {
          count += 1;
          for (const { text, where } of words) {
            const entry = allowedFor(file, text, where);
            if (!entry) {
              found.push(`${fileId(file)} ${name}: "${text}" in ${where}`);
              continue;
            }
            const drawnWords = met.get(entry) ?? new Set<string>();
            drawnWords.add(entry.words === null ? '*' : text);
            met.set(entry, drawnWords);
          }
        });
      }
    }
    // The list only shrinks: a listed word no story in this part draws any more must go.
    const stale = ALLOWED.filter((a) => mine.some((f) => fileId(f) === a.file)).flatMap((a) =>
      (a.words ?? ['*'])
        .filter((w) => !met.get(a)?.has(w))
        .map((w) => `listed but not drawn: ${a.file} "${w}" in ${a.where}`),
    );
    await expect(count).toBeGreaterThan(0);
    await expect([...found, ...stale]).toEqual([]);
  });
}

/** Every widget story in kindergarten mode, in eight parts: no visible word outside `ALLOWED`. */
export const NoWordsPart1 = partStory(0);
export const NoWordsPart2 = partStory(1);
export const NoWordsPart3 = partStory(2);
export const NoWordsPart4 = partStory(3);
export const NoWordsPart5 = partStory(4);
export const NoWordsPart6 = partStory(5);
export const NoWordsPart7 = partStory(6);
export const NoWordsPart8 = partStory(7);

/**
 * Kindergarten stories whose steps measure the story's own room (its viewport or area), which the
 * audit's one 1180×820 host is not: their first drawing is checked above, their steps are not
 * played here.
 */
const OWN_ROOM = new Set([
  'hundred-chart/HundredChartWidget FindK', // the cell mode follows the room
  'number-pad/NumberPadWidget TabletK', // hit-tests Check in the tablet area
]);

/**
 * The stories written for kindergarten that have steps (`file`, story name): their steps hold in
 * kindergarten mode, so each plays them here and what it draws after them is checked.
 */
const withSteps = files.flatMap((file) => {
  const mod = modules[file] as Record<string, unknown>;
  return Object.entries(mod)
    .filter(
      ([name, v]) =>
        name !== 'default' &&
        (modeOf(v) ?? modeOf(mod.default)) === 'k' &&
        typeof (v as { play?: unknown } | undefined)?.play === 'function' &&
        !OWN_ROOM.has(`${fileId(file)} ${name}`),
    )
    .map(([name]) => ({ file, name }));
});

/** The stories with steps in `STEP_PARTS` parts, story by story (a part fits a test). */
const STEP_PARTS = 24;

function stepsStory(part: number): Story {
  return hostStory(async (host) => {
    const found: string[] = [];
    const mine = withSteps.filter((_, i) => i % STEP_PARTS === part);
    for (const { file, name } of mine) {
      const story = inK(file)[name] as Composed;
      const id = `${fileId(file)} ${name}`;
      await drawn(host, id, story, async (_, box) => {
        await story.play?.({ canvasElement: box });
        for (const { text, where } of await wordsAtRest(`${id} (after its steps)`, box)) {
          if (!allowedFor(file, text, where)) {
            found.push(`${id} (after its steps): "${text}" in ${where}`);
          }
        }
      });
    }
    await expect(mine.length).toBeGreaterThan(0);
    await expect(found).toEqual([]);
  });
}

/**
 * The kindergarten stories again, after their own steps (taps, a full row, feedback): a word that
 * appears only after a child acts is found too.
 */
export const AfterStepsPart1 = stepsStory(0);
export const AfterStepsPart2 = stepsStory(1);
export const AfterStepsPart3 = stepsStory(2);
export const AfterStepsPart4 = stepsStory(3);
export const AfterStepsPart5 = stepsStory(4);
export const AfterStepsPart6 = stepsStory(5);
export const AfterStepsPart7 = stepsStory(6);
export const AfterStepsPart8 = stepsStory(7);
export const AfterStepsPart9 = stepsStory(8);
export const AfterStepsPart10 = stepsStory(9);
export const AfterStepsPart11 = stepsStory(10);
export const AfterStepsPart12 = stepsStory(11);
export const AfterStepsPart13 = stepsStory(12);
export const AfterStepsPart14 = stepsStory(13);
export const AfterStepsPart15 = stepsStory(14);
export const AfterStepsPart16 = stepsStory(15);
export const AfterStepsPart17 = stepsStory(16);
export const AfterStepsPart18 = stepsStory(17);
export const AfterStepsPart19 = stepsStory(18);
export const AfterStepsPart20 = stepsStory(19);
export const AfterStepsPart21 = stepsStory(20);
export const AfterStepsPart22 = stepsStory(21);
export const AfterStepsPart23 = stepsStory(22);
export const AfterStepsPart24 = stepsStory(23);

/** A story through the app's own widget host, whose widget shows `word` once `code` has come. */
const lateStory = (word: string, code: Promise<unknown>): Composed => {
  const registry: WidgetRegistry = {
    'make-set': () => code.then(() => ({ default: () => <p>{word}</p> })),
  };
  const config = { format: 'make-set' } as WidgetConfig;
  return (() => (
    <WidgetHost config={config} tier="concrete" onResponse={() => {}} registry={registry} />
  )) as Composed;
};

/**
 * The audit itself: it reads a story when it is drawn, however late that is. The widget's code is
 * held back for many frames (an empty place that does not change is not a drawn story).
 */
export const ReadsAStoryDrawnLate = hostStory(async (host) => {
  let come = () => {};
  const code = new Promise<void>((resolve) => {
    come = resolve;
  });
  let read: Word[] | null = null;
  const reading = drawn(host, 'a late story', lateStory('Late word', code), async (words) => {
    read = words;
  });
  await frames(20);
  await expect(read).toBeNull();
  come();
  await reading;
  await expect(read).toEqual([{ text: 'Late word', where: 'P' }]);
});

/** A word that is still invisible at first (it fades in after a while), and one that goes away. */
export const ReadsWordsThatComeAndGo = hostStory(async (host) => {
  const fade = 'ni-fade-in 200ms 300ms both';
  const story = (() => (
    <>
      <p style={{ animation: fade }}>Comes in</p>
      <p style={{ animation: `${fade} reverse` }}>Goes away</p>
    </>
  )) as Composed;
  let read: Word[] = [];
  await drawn(host, 'words that move', story, async (words) => {
    read = words;
  });
  await expect(read.map((w) => w.text).sort()).toEqual(['Comes in', 'Goes away']);
});

/** A word in a place that is shown on the third frame, and that fades away a while later. */
function ShownThenGone() {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    const show = async () => {
      await frames(1);
      if (live) place.current?.setAttribute('data-measured', '');
      await frames(2);
      if (live && place.current) place.current.style.visibility = 'visible';
    };
    void show();
    return () => {
      live = false;
    };
  }, []);
  return (
    <>
      <p>7</p>
      <div ref={place} style={{ visibility: 'hidden' }}>
        <p style={{ animation: 'ni-fade-in 200ms 300ms both reverse' }}>Shown then gone</p>
      </div>
    </>
  );
}

/** A movement is not taken to its end while the story still changes: its word would be gone. */
export const ReadsAWordBeforeItMovesAway = hostStory(async (host) => {
  let read: Word[] = [];
  const story = (() => <ShownThenGone />) as Composed;
  await drawn(host, 'a word shown late', story, async (words) => {
    read = words;
  });
  await expect(read.map((w) => w.text)).toEqual(['Shown then gone']);
});

/** Its word has a movement at speed 0. */
function StandingStill() {
  const word = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const still = word.current?.animate([{ opacity: 0.5 }, { opacity: 1 }], 1000);
    if (still) still.playbackRate = 0;
  }, []);
  return <p ref={word}>Stands still</p>;
}

/** A movement at speed 0 never ends (`finish()` throws on it), and does not stop the audit. */
export const ReadsAWordThatStandsStill = hostStory(async (host) => {
  let read: Word[] = [];
  const story = (() => <StandingStill />) as Composed;
  await drawn(host, 'a movement at speed 0', story, async (words) => {
    read = words;
  });
  await expect(read.map((w) => w.text)).toEqual(['Stands still']);
});

/** A word directly in a `display: contents` element (as UiProvider's root) is on screen. */
export const ReadsAWordInAnElementWithoutABox = hostStory(async (host) => {
  let read: Word[] = [];
  const story = (() => <span style={{ display: 'contents' }}>No box</span>) as Composed;
  await drawn(host, 'a word without a box', story, async (words) => {
    read = words;
  });
  await expect(read.map((w) => w.text)).toEqual(['No box']);
});

/** A story drawn without words is drawn: the audit takes it, and reads no word. */
export const TakesAStoryDrawnWithoutWords = hostStory(async (host) => {
  const wordless: Record<string, () => ReactElement> = {
    'a numeral without a box': () => <span style={{ display: 'contents' }}>7</span>,
    'a picture of one level line': () => (
      <svg width={40} height={40} aria-hidden="true">
        <line x1={4} x2={36} y1={20} y2={20} stroke="black" strokeWidth={4} />
      </svg>
    ),
    'a picture in a picture': () => (
      <svg width={40} height={40} aria-hidden="true">
        <svg width={20} height={20} aria-hidden="true">
          <circle cx={10} cy={10} r={8} />
        </svg>
      </svg>
    ),
    'a button without a text': () => (
      <button type="button" aria-label="Go on" style={{ width: 96, height: 96 }} />
    ),
  };
  const taken: string[] = [];
  for (const [name, story] of Object.entries(wordless)) {
    await drawn(host, name, story as Composed, async (words) => {
      taken.push(name);
      await expect(words).toEqual([]);
    });
  }
  await expect(taken).toEqual(Object.keys(wordless));
});

/** A word drawn with `use` cannot be found, so the audit refuses a story with one, by its name. */
export const RefusesAStoryDrawnWithUse = hostStory(async (host) => {
  const reused: Record<string, () => ReactElement> = {
    'a word drawn with use': () => (
      <>
        <svg style={{ display: 'none' }} aria-hidden="true">
          <symbol id="audit-badge">
            <text x={4} y={24}>
              Again
            </text>
          </symbol>
        </svg>
        <svg width={100} height={40} aria-hidden="true">
          <use href="#audit-badge" />
        </svg>
      </>
    ),
    'a picture drawn with use': () => (
      <svg width={40} height={40} aria-hidden="true">
        <defs>
          <circle id="audit-dot" cx={20} cy={20} r={8} />
        </defs>
        <use href="#audit-dot" />
      </svg>
    ),
  };
  for (const [name, story] of Object.entries(reused)) {
    await expect(drawn(host, name, story as Composed, async () => {})).rejects.toThrow(
      `${name}: draws with <use>, which hides words`,
    );
  }
});

/** Counts for ever, a number a frame. */
function Ticking() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setN(n + 1));
    return () => cancelAnimationFrame(frame);
  }, [n]);
  return <p>{n}</p>;
}

/** A story that is never drawn, or never comes to rest, fails with its name. */
export const AStoryNeverDrawnFails = hostStory(async (host) => {
  const nothing = async () => {};
  const never = lateStory('Never', new Promise(() => {}));
  await expect(drawn(host, 'a story without code', never, nothing, 300)).rejects.toThrow(
    "a story without code: still waits for its widget's code",
  );
  await expect(
    drawn(host, 'an empty story', (() => null) as Composed, nothing, 300),
  ).rejects.toThrow('an empty story: still waits to be drawn');
  // In the page, but without anything drawn.
  const unseen: Record<string, () => ReactElement> = {
    'an empty frame': () => <div style={{ width: 400, height: 300 }} />,
    'a word that is not rendered': () => <p style={{ display: 'none' }}>Hidden</p>,
    'an empty picture': () => <svg width={40} height={40} aria-hidden="true" />,
    'a picture with only a template': () => (
      <svg width={40} height={40} aria-hidden="true">
        <defs>
          <rect width={40} height={40} />
        </defs>
      </svg>
    ),
    'a picture with a picture as its template': () => (
      <svg width={40} height={40} aria-hidden="true">
        <defs>
          <svg width={40} height={40} aria-hidden="true">
            <circle cx={20} cy={20} r={8} />
          </svg>
        </defs>
      </svg>
    ),
    'a picture with only a symbol': () => (
      <svg width={40} height={40} aria-hidden="true">
        <symbol id="audit-unused">
          <rect width={40} height={40} />
        </symbol>
      </svg>
    ),
    'a picture with a shape that is not rendered': () => (
      <svg width={40} height={40} aria-hidden="true">
        <rect width={40} height={40} style={{ display: 'none' }} />
      </svg>
    ),
    'an empty picture in a picture': () => (
      <svg width={40} height={40} aria-hidden="true">
        <svg width={20} height={20} aria-hidden="true" />
      </svg>
    ),
  };
  for (const [name, story] of Object.entries(unseen)) {
    await expect(drawn(host, name, story as Composed, nothing, 300)).rejects.toThrow(
      `${name}: still waits to be drawn`,
    );
  }
  const ticking = (() => <Ticking />) as Composed;
  await expect(drawn(host, 'a restless story', ticking, nothing, 300)).rejects.toThrow(
    'a restless story: still waits to stop changing',
  );
});
