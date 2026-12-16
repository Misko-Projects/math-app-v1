import { composeStories, type Meta, type StoryObj } from '@storybook/react-vite';
import { act, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { clearAllMocks, expect } from 'storybook/test';

/**
 * Kindergarten mode shows no written word inside an activity (06 §3, #36): a kindergartner who is
 * ahead reaches grade 1–2 activities too. Every widget story is drawn again in kindergarten mode
 * (text labels off) and each word left on screen is listed; numerals and signs are not words.
 * A word that may stay is in `ALLOWED`, with its reason. The list may only shrink: a new word
 * fails, and so does a listed word that is no longer drawn.
 */
const modules = import.meta.glob<Record<string, unknown>>('./*/*.stories.tsx', { eager: true });

/**
 * Why a word stays. Groups 1–11 are one follow-up (#36): each needs a picture or a spoken cue
 * before it can go. "Grade" is the lowest grade of a template that shows it; "said" is whether a
 * kindergartner hears it today (the prompt, or a tap; `speakOnTap` is off by default).
 */
const WHY = {
  unit: 'A unit symbol (cm, in, ft, kg), written as a sign is, not a word to read.',
  story: 'Story scaffolding (gallery cell titles, a test harness button): never in the app.',
  g1: '1. clock-set card roles ("Make this time", "Your clock"; elapsed "It starts at", "Add 45 minutes"): grade 1 (elapsed 3). Not said; the prompt says the time. Proposal: a picture on each card (a flag on the target, a hand on yours).',
  g2: '2. money tags ("Buy it for", "They gave", "In the tray", "Found"): coin-pay grade 2, make-change grade 3. Not said (aria-hidden; the accessible name has it). Proposal: a picture per tag (price tag, purse, tray).',
  g3: '3. coin-count compare cards ("This one", "Same"): grade 2. Not said on tap. Proposal: a pointing hand on each side card and an equals sign on "Same".',
  g4: '4. perimeter-walk target ("Make 12 squares inside / all the way around", "Not this one"): grade 3. Not said (aria-hidden). Proposal: a picture of squares inside or a loop around, and a crossed-out shape.',
  g5: '5. measure-length reference labels ("1 centimeter", "1 inch", "1 foot"): grade 1. Not said (a tap says the pile unit only with speakOnTap). Proposal: the unit symbol (1 cm) in place of the word.',
  g6: '6. place names ("thousands", "hundreds", "tens", "ones"; order, puzzle-grid, number-pad place chart): grade 1. Not said. Proposal: the base-ten piece picture of each place.',
  g7: '7. pattern-extend "In"/"Out" (grade 2; the pair is said on tap), balance "Clue" (grade 3; said only with speakOnTap), array-build "Found already" (grade 2; not said). Proposal: arrow pictures into and out of the machine, a picture for the clue, none for "Found already" (the found arrays show it).',
  g8: '8. options that are words (fraction-pick yes/no grade 1 and fraction names grade 3, numeral-pick ordinals, expanded-form number names grade 1, clock-read a.m./p.m. grade 2): each said on tap. Proposal: is itself a reading item (yes/no as a tick and a cross).',
  g9: '9. shape-sort bin labels ("triangles", "3 corners", "heavier", "shells", …): kindergarten. Said when an empty-handed child taps the bin. Proposal: a picture on every bin (some have one already).',
  g10: '10. story-problem story lines: kindergarten (ADD.20.t3). Said (the story is read aloud line by line). Proposal: is itself a reading item in text mode; in kindergarten a picture of each line or the speaker alone.',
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
    words: [
      'Add 45 minutes',
      'Add 719 minutes',
      'Back 40 minutes',
      'It ends at',
      'It starts at',
      'Make this time',
      'Your clock',
    ],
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
  {
    file: 'order/OrderWidget',
    where: 'ni-ord__place',
    words: ['hundreds', 'ones', 'tens'],
    why: WHY.g6,
  },
  {
    file: 'story-problem/StoryProblemWidget',
    where: 'ni-story__line',
    // The lines are each item's own story, drawn as the telling reaches them: any line here.
    words: null,
    why: WHY.g10,
  },
  {
    file: 'array-build/ArrayBuildWidget',
    where: 'ni-abw__found-label',
    words: ['Found already'],
    why: WHY.g7,
  },
  { file: 'coin-count/CoinCountWidget', where: 'SPAN', words: ['Same', 'This one'], why: WHY.g3 },
  { file: 'kit/FeltSprites', where: 'story-cell__name', words: null, why: WHY.story },
  { file: 'kit/Kit', where: 'story-cell__name', words: null, why: WHY.story },
  {
    file: 'pattern-extend/PatternExtendWidget',
    where: 'ni-pattern__head',
    words: ['In', 'Out'],
    why: WHY.g7,
  },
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
    words: ['1 centimeter', '1 foot', '1 inch'],
    why: WHY.g5,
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
    words: ['no', 'one fourth', 'one half', 'three fourths', 'yes'],
    why: WHY.g8,
  },
  {
    file: 'puzzle-grid/PuzzleGridWidget',
    where: 'ni-pz__place',
    words: ['hundreds', 'ones', 'tens'],
    why: WHY.g6,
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
  {
    file: 'number-pad/NumberPadWidget',
    where: 'ni-pvc__name-text',
    words: ['hundreds', 'ones', 'tens', 'thousands'],
    why: WHY.g6,
  },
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
  {
    file: 'shape-sort/ShapeSortWidget',
    where: 'ni-ssort__label',
    words: [
      '3 corners',
      '6 corners',
      'cones',
      'crabs',
      'cubes',
      'fish',
      'heavier',
      'lighter',
      'rhombuses',
      'shells',
      'spheres',
      'triangles',
    ],
    why: WHY.g9,
  },
];

const WORD = /\p{L}{2,}/u;

/** Whether a text node is drawn where a child can see it. */
function seen(node: Text): boolean {
  const el = node.parentElement;
  if (!el) return false;
  if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  const range = document.createRange();
  range.selectNodeContents(node);
  const r = range.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  // Clipped away for screen readers only (VisuallyHidden, .ni-visually-hidden).
  for (let e: HTMLElement | null = el; e; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)') return false;
  }
  return true;
}

/** The words drawn under `root`: each text and where it is (its element's first class, or tag). */
function wordsIn(root: HTMLElement): { text: string; where: string }[] {
  const out: { text: string; where: string }[] = [];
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
 * Waits until `box` stops changing (two frames with no change, at most six frames): a widget that
 * measures its room draws again once it has, and that drawing is the one a child sees.
 */
async function settled(box: HTMLElement): Promise<void> {
  let changed = true;
  const watch = new MutationObserver(() => {
    changed = true;
  });
  watch.observe(box, { subtree: true, childList: true, attributes: true, characterData: true });
  for (let i = 0; i < 3 && changed; i += 1) {
    changed = false;
    await frames(2);
  }
  watch.disconnect();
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

/** Draws `story` into a fresh box under `host`, runs `then` on it, and takes it away. */
async function drawn(
  host: HTMLElement,
  story: Composed,
  then: (box: HTMLElement) => Promise<void>,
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
    await settled(box);
    await then(box);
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
        await drawn(host, story, async (box) => {
          count += 1;
          for (const { text, where } of wordsIn(box)) {
            const entry = allowedFor(file, text, where);
            if (!entry) {
              found.push(`${fileId(file)} ${name}: "${text}" in ${where}`);
              continue;
            }
            const words = met.get(entry) ?? new Set<string>();
            words.add(entry.words === null ? '*' : text);
            met.set(entry, words);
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
      await drawn(host, story, async (box) => {
        await story.play?.({ canvasElement: box });
        await settled(box);
        for (const { text, where } of wordsIn(box)) {
          if (!allowedFor(file, text, where)) {
            found.push(`${fileId(file)} ${name} (after its steps): "${text}" in ${where}`);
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
