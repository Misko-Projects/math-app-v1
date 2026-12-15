import { composeStories, type Meta, type StoryObj } from '@storybook/react-vite';
import { act, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect } from 'storybook/test';

/**
 * Kindergarten mode shows no written word inside an activity (06 §3, #36): a kindergartner who is
 * ahead reaches grade 1–2 activities too. Every widget story is drawn again in kindergarten mode
 * (text labels off) and each word left on screen is listed; numerals, signs and unit symbols are
 * not words. A word that may stay is in `ALLOWED`, with its reason.
 */
const modules = import.meta.glob<Record<string, unknown>>('./*/*.stories.tsx', { eager: true });

/** Words that may stay on screen in kindergarten mode: `story id pattern` → words, and why. */
const ALLOWED: { story: RegExp; words: RegExp; why: string }[] = [];

const WORD = /\p{L}{2,}/gu;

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

/** The words drawn under `root`, each with where it is (its element's class). */
function wordsIn(root: HTMLElement): string[] {
  const out: string[] = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    const text = n.data.trim();
    if (!text.match(WORD) || !seen(n)) continue;
    const where = n.parentElement?.getAttribute('class')?.split(' ')[0] ?? n.parentElement?.tagName;
    out.push(`"${text}" in ${where}`);
  }
  return out;
}

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (k: number) => (k <= 0 ? resolve() : requestAnimationFrame(() => step(k - 1)));
    step(n);
  });

type Composed = ReturnType<typeof composeStories>[string];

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

function partStory(part: number): Story {
  return {
    render: () => <div data-testid="host" style={{ width: 1180, height: 820 }} />,
    play: async ({ canvasElement }) => {
      const host = canvasElement.querySelector<HTMLElement>('[data-testid="host"]') as HTMLElement;
      await document.fonts.ready;
      const found: string[] = [];
      let drawn = 0;
      for (const file of files.filter((_, i) => i % PARTS === part)) {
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
          const id = `${file.replace(/^\.\//, '').replace(/\.stories\.tsx$/, '')} ${name}`;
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
            for (const w of wordsIn(box)) {
              const allowed = ALLOWED.some(
                (a) => a.story.test(id) && [...w.matchAll(WORD)].every((m) => a.words.test(m[0])),
              );
              if (!allowed) found.push(`${id}: ${w}`);
            }
          } finally {
            act(() => root.unmount());
            box.remove();
          }
        }
      }
      await expect(drawn).toBeGreaterThan(0);
      await expect(found).toEqual([]);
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
