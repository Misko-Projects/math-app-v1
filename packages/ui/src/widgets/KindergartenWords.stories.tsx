import { composeStories, type Meta, type StoryObj } from '@storybook/react-vite';
import { act, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect } from 'storybook/test';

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
 * first class (or tag) is `where`, exactly these texts (`null`: any text, story scaffolding only).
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
    words: STORY_LINES(),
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
  { file: 'tap-count/TapCountWidget', where: 'BUTTON', words: null, why: WHY.story },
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

/** The story-problem stories' own lines (group 10): their stories tell them. */
function STORY_LINES(): string[] {
  return [
    'How many could be red, and how many white?',
    'How many lantern does nib have in all?',
    'How many shell are left?',
    'How many shell does nib have now?',
    'How many shell does nib have?',
    'nib finds 1 more shell.',
    'nib finds 6 more shell.',
    'nib gives away 7 shell.',
    'nib has 15 pebble.',
    'nib has 5 fewer pebble than shell.',
    'nib has 6 shell.',
    'nib has 7 shell. Some are red and some are white.',
    'nib has 9 red, 2 white and 3 blue lantern.',
    'nib has 9 shell.',
  ];
}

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

/** A composed story: drawn as a component, with its parameters. */
type Composed = { parameters?: { ui?: unknown } };

const meta = {
  title: 'Audits/Kindergarten words',
  tags: ['!visual', '!autodocs'],
  parameters: { ui: { bare: true } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** The widget stories in kindergarten mode, the files in `part` of `PARTS` (a part fits a test). */
const PARTS = 8;
const files = Object.keys(modules).sort();
const fileId = (file: string) => file.replace(/^\.\//, '').replace(/\.stories\.tsx$/, '');

function partStory(part: number): Story {
  return {
    render: () => <div data-testid="host" style={{ width: 1180, height: 820 }} />,
    play: async ({ canvasElement }) => {
      const host = canvasElement.querySelector<HTMLElement>('[data-testid="host"]') as HTMLElement;
      await document.fonts.ready;
      const found: string[] = [];
      /** Each allowed entry's words still drawn (`*` for an entry that takes any text). */
      const met = new Map<(typeof ALLOWED)[number], Set<string>>();
      const mine = files.filter((_, i) => i % PARTS === part);
      let drawn = 0;
      for (const file of mine) {
        const mod = modules[file] as Record<string, unknown>;
        // Each story as written, in kindergarten mode: its own text-label choice is dropped too,
        // so the mode decides (06 §3: K shows no words).
        const inK = (s: unknown) => {
          const o = s as { globals?: object; parameters?: { ui?: object } };
          const ui = { ...(o.parameters?.ui ?? {}), textLabels: undefined };
          return {
            ...o,
            globals: { ...o.globals, ageMode: 'k' },
            parameters: { ...o.parameters, ui },
          };
        };
        const csf = Object.fromEntries(
          Object.entries(mod).map(([k, v]) => [k, v && typeof v === 'object' ? inK(v) : v]),
        );
        const stories = composeStories(csf as Parameters<typeof composeStories>[0]);
        for (const [name, story] of Object.entries(stories) as [string, Composed][]) {
          const ui = (story.parameters?.ui ?? {}) as { bare?: boolean };
          if (ui.bare) continue;
          const box = document.createElement('div');
          host.append(box);
          const root = createRoot(box);
          try {
            await act(async () => {
              const Drawn = story as unknown as () => ReactElement;
              root.render(<Drawn />);
            });
            await frames(2);
            drawn += 1;
            for (const { text, where } of wordsIn(box)) {
              const entry = ALLOWED.find(
                (a) =>
                  a.file === fileId(file) &&
                  a.where === where &&
                  (a.words === null || a.words.includes(text)),
              );
              if (!entry) {
                found.push(`${fileId(file)} ${name}: "${text}" in ${where}`);
                continue;
              }
              const words = met.get(entry) ?? new Set<string>();
              words.add(entry.words === null ? '*' : text);
              met.set(entry, words);
            }
          } finally {
            act(() => root.unmount());
            box.remove();
          }
        }
      }
      // The list only shrinks: a listed word no story in this part draws any more must go.
      const stale = ALLOWED.filter((a) => mine.some((f) => fileId(f) === a.file)).flatMap((a) =>
        (a.words ?? ['*'])
          .filter((w) => !met.get(a)?.has(w))
          .map((w) => `listed but not drawn: ${a.file} "${w}" in ${a.where}`),
      );
      await expect(drawn).toBeGreaterThan(0);
      await expect([...found, ...stale]).toEqual([]);
    },
  };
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
