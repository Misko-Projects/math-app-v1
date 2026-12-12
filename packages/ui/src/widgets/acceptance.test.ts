// The acceptance criteria of #12, #13 and #14, walked over every format (see acceptance.ts).
import { ITEM_FORMATS, type ItemFormat } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import {
  bindsDemo,
  declarations,
  FORMAT_TIERS,
  INPUT,
  metaTier,
  NO_DRAG,
  type Path,
  provesPath,
  provesSize,
  provesSpeech,
  SIZE_HELPERS,
  type Story,
  sizeHelpersIn,
  stories,
  storyTier,
  usesDragHook,
} from './acceptance';
import { widgetRegistry } from './registry';

const storySources = import.meta.glob<string>('./*/*.stories.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const supportSources = import.meta.glob<string>('../test-support/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const widgetSources = import.meta.glob<string>(['./*/*.tsx', '!./*/*.stories.tsx', '!./kit/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const folder = (path: string) => path.split('/')[1] ?? '';
const of = (sources: Record<string, string>, format: string) =>
  Object.entries(sources).filter(([p]) => folder(p) === format);

/** Every play story of a format, from all its stories files. */
function storiesOf(format: ItemFormat) {
  return of(storySources, format).flatMap(([path, src]) => {
    const fallback = metaTier(src);
    const sizeHelpers = sizeHelpersIn(src);
    const file = path.split('/').at(-1);
    return stories(src).map((s) => ({
      ...s,
      tier: storyTier(s, fallback),
      sizeHelpers,
      at: `${file} › ${s.name}`,
    }));
  });
}
const widgetSource = (format: ItemFormat) =>
  of(widgetSources, format)
    .map(([, src]) => src)
    .join('\n');

const PATHS: Path[] = ['touch-drag', 'tap', 'keyboard'];

describe('widget acceptance (#12, #13, #14): every format', () => {
  it('every ItemFormat is registered, and nothing else is', () => {
    expect(Object.keys(widgetRegistry).sort()).toEqual([...ITEM_FORMATS].sort());
    expect(Object.keys(FORMAT_TIERS).sort()).toEqual([...ITEM_FORMATS].sort());
  });

  it('each counted area helper measures target size and gaps', () => {
    for (const [module, helpers] of Object.entries(SIZE_HELPERS)) {
      const src = Object.entries(supportSources).find(
        ([p]) => /\/(\w+)\.tsx?$/.exec(p)?.[1] === module,
      )?.[1];
      expect(src, module).toBeDefined();
      for (const helper of helpers) {
        const fn = declarations(src ?? '').find((d) => d.name === helper);
        expect(fn?.text, `${module}.${helper}`).toMatch(/\bexpect(TargetSize|Controls)\(/);
      }
    }
  });

  it.for([...ITEM_FORMATS])('%s', async (format, { annotate }) => {
    const all = storiesOf(format);
    const play = all.filter((s) => s.hasPlay);
    const src = widgetSource(format);
    const missing: string[] = [];
    // Each rule is attributed to the first story that proves it (file › story).
    const proofs: string[] = [];
    const proven = (rule: string, by: (s: (typeof play)[number]) => boolean) => {
      const s = play.find(by);
      if (s) proofs.push(`${rule}: ${s.at}`);
      return s !== undefined;
    };

    if (play.length === 0) missing.push('no story with a play function');
    if (!bindsDemo(src)) missing.push('widget does not bind useWidgetDemo (demo mode)');
    for (const tier of FORMAT_TIERS[format]) {
      if (!proven(`tier ${tier}`, (s) => s.tier === tier))
        missing.push(`no play story at tier ${tier}`);
    }
    const noDrag = NO_DRAG[format];
    if (noDrag !== undefined && usesDragHook(src)) {
      missing.push('exempt from touch-drag but the widget uses useDragToTarget');
    }
    for (const path of PATHS) {
      if (path === 'touch-drag' && noDrag !== undefined) continue;
      if (!proven(path, (s) => provesPath(s, path))) {
        const driven = play.filter((s) => INPUT[path].test(s.body));
        const lacks = driven.length === 0 ? 'no story drives it' : 'none asserts both';
        missing.push(
          `${path}: no play story drives it and asserts onResponse and the trace (${lacks})`,
        );
      }
    }
    if (!proven('speech', provesSpeech)) missing.push('no play story asserts speech (audio.say*)');
    if (!proven('size', (s) => provesSize(s, s.sizeHelpers)))
      missing.push('no play story asserts the size rules');

    await annotate(proofs.join('\n'));
    expect(missing.join('; ')).toBe('');
  });
});

describe('widget acceptance: special criteria', () => {
  it('#13 puzzle-grid: mini-KenKen 3×3 and 4×4, magic square and missing-number grid', () => {
    const src = of(storySources, 'puzzle-grid')
      .map(([, s]) => s)
      .join('\n');
    const configs = [...src.matchAll(/^const (\w+): Config = \{([\s\S]*?)^\};/gm)].map((m) => ({
      name: m[1] ?? '',
      body: m[2] ?? '',
    }));
    const played = storiesOf('puzzle-grid').filter((s) => s.hasPlay);
    const variant = (v: string, rows?: number) =>
      configs.filter(
        (c) =>
          c.body.includes(`variant: '${v}'`) &&
          (rows === undefined || new RegExp(`\\brows: ${rows},`).test(c.body)),
      );
    const cases: [string, ReturnType<typeof variant>][] = [
      ['KenKen 3×3', variant('cage-sum', 3)],
      ['KenKen 4×4', variant('cage-sum', 4)],
      ['magic square', variant('magic-square')],
      ['missing-number grid', variant('missing-digit')],
    ];
    for (const [label, found] of cases) {
      const shown = found.some((c) =>
        played.some((s) => new RegExp(`config:\\s*${c.name}\\b`).test(s.own)),
      );
      expect(shown, label).toBe(true);
    }
  });
});

// One negative case per rule: a source that lacks the thing must fail.
describe('acceptance rules reject what they should', () => {
  const story = (play: string, extra = '') =>
    stories(
      `${extra}\nexport const S: Story = {\n  args: { tier: 'concrete' },\n  play: async ({ args }) => {\n${play.replace(/^/gm, '    ')}\n  },\n};\n`,
    )[0] as Story;

  it('a path needs the input, the response and the trace in the same story', () => {
    const full = `await userEvent.click(b);\nawait expect(args.onResponse).toHaveBeenCalledWith(r);\nawait expect(args.onInteract).toHaveBeenCalled();`;
    expect(provesPath(story(full), 'tap')).toBe(true);
    expect(provesPath(story(full.replace('userEvent.click(b)', 'noop()')), 'tap')).toBe(false);
    expect(
      provesPath(story(full.replace('onResponse).toHave', 'onResponse).not.toHave')), 'tap'),
    ).toBe(false);
    expect(provesPath(story(full.replace('onInteract', 'other')), 'tap')).toBe(false);
    // In another story: not this one.
    const two = stories(
      `export const A: Story = { play: async () => { await userEvent.click(b); } };\nexport const B: Story = { play: async ({ args }) => {\n await expect(args.onResponse).toHaveBeenCalled();\n await expect(args.onInteract).toHaveBeenCalled(); } };`,
    );
    expect(two.some((s) => provesPath(s, 'tap'))).toBe(false);
  });

  it('a helper the play function calls counts; a comment does not', () => {
    const helper = `async function press(el) {\n  await userEvent.keyboard('{Enter}');\n}\n`;
    const asserts = `await expect(args.onResponse).toHaveBeenCalled();\nawait expect(traceOf(args.onInteract)).toHaveLength(1);`;
    expect(provesPath(story(`await press(x);\n${asserts}`, helper), 'keyboard')).toBe(true);
    expect(
      provesPath(story(`// await userEvent.keyboard('{Enter}');\n${asserts}`), 'keyboard'),
    ).toBe(false);
  });

  it('a reader counts only when an expectation checks what it read', () => {
    const tap = `await userEvent.click(b);\nawait expect(args.onResponse).toHaveBeenCalled();\n`;
    // A bare read checks nothing.
    expect(provesPath(story(`${tap}traceOf(args.onInteract);`), 'tap')).toBe(false);
    expect(provesPath(story(`${tap}const t = traceOf(args.onInteract);`), 'tap')).toBe(false);
    // Read inside an expectation, or kept in a name an expectation uses.
    expect(
      provesPath(story(`${tap}await expect(traceOf(args.onInteract)).toEqual(x);`), 'tap'),
    ).toBe(true);
    expect(
      provesPath(
        story(`${tap}const t = traceOf(args.onInteract).map(f);\nawait expect(t).toEqual(x);`),
        'tap',
      ),
    ).toBe(true);
  });

  it('no call and no trace prove nothing; a nested matcher still counts', () => {
    const tap = `await userEvent.click(b);\nawait expect(args.onInteract).toHaveBeenCalled();\n`;
    const resp = (check: string) => provesPath(story(`${tap}${check}`), 'tap');
    expect(resp('await expect(args.onResponse).toHaveBeenCalledTimes(0);')).toBe(false);
    expect(resp('await expect(args.onResponse.mock.calls.length).toBeLessThan(1);')).toBe(false);
    expect(resp('await expect(lastState(args.onResponse)).toBeUndefined();')).toBe(false);
    expect(
      resp('await expect(args.onResponse).toHaveBeenCalledWith(expect.objectContaining(r));'),
    ).toBe(true);
    const click = `await userEvent.click(b);\nawait expect(args.onResponse).toHaveBeenCalled();\n`;
    const trace = (check: string) => provesPath(story(`${click}${check}`), 'tap');
    expect(trace('await expect(traceOf(args.onInteract)).toHaveLength(0);')).toBe(false);
    expect(trace('const t = traceOf(args.onInteract);\nawait expect(t).toEqual([]);')).toBe(false);
    expect(trace('await expectTraceOrdered(traceOf(args.onInteract), ["a"]);')).toBe(true);
  });

  it('touch-drag needs a touch input', () => {
    const asserts = `await expect(args.onResponse).toHaveBeenCalled();\nawait expect(args.onInteract).toHaveBeenCalled();`;
    expect(provesPath(story(`await pointerDrag(a, to, 'touch');\n${asserts}`), 'touch-drag')).toBe(
      true,
    );
    expect(provesPath(story(`await pointerDrag(a, to);\n${asserts}`), 'touch-drag')).toBe(false);
  });

  it('speech and size must be asserted in a play function', () => {
    expect(provesSpeech(story(`await expect(audio.say).toHaveBeenCalledWith('num.3');`))).toBe(
      true,
    );
    expect(provesSpeech(story(`await expect(audio.say).not.toHaveBeenCalled();`))).toBe(false);
    // A silence check is not proof of speech.
    expect(provesSpeech(story(`await expect(said(audio)).toEqual([]);`))).toBe(false);
    expect(provesSpeech(story(`await expect(audio.say).toHaveBeenCalledTimes(0);`))).toBe(false);
    // Fewer than one call is none, and an upper bound never proves a line was said (#35).
    expect(provesSpeech(story(`await expect(said(audio).length).toBeLessThan(1);`))).toBe(false);
    expect(provesSpeech(story(`await expect(said(audio).length).toBeLessThan(3);`))).toBe(false);
    expect(provesSpeech(story(`await expect(said(audio).length).toBeGreaterThan(0);`))).toBe(true);
    expect(provesSpeech(story(`await expect(said(audio)).toEqual(['num.3']);`))).toBe(true);
    expect(provesSpeech(story(`await expect(audio.say).toHaveBeenCalledTimes(1);`))).toBe(true);
    expect(provesSpeech(story(`/* expect(audio.say).toHaveBeenCalled() */`))).toBe(false);
    expect(provesSize(story(`await expectTargetSize(b, 'k');`))).toBe(true);
    expect(provesSize(story(`const s = 'expectTargetSize';`))).toBe(false);
    // Where a tap lands is not a size.
    expect(provesSize(story(`await expectHit(button);`))).toBe(false);
    // Gaps alone leave the controls' size unmeasured (#35).
    expect(provesSize(story(`await expectTargetGaps([a, b]);`))).toBe(false);
    expect(provesSize(story(`await expectTarget(handle, 'k', 'the handle');`))).toBe(true);
    expect(provesSize(story(`await expectControls(root, 'k');`))).toBe(true);
    const noPlay = stories(
      `export const S: Story = { args: { x: expectTargetSize(b) } };`,
    )[0] as Story;
    expect(provesSize(noPlay)).toBe(false);
    // An area helper counts only when imported from a module that measures targets.
    const fits = story(`await expectFitsArea(box, parts);`);
    const counted = `import {\n  expectFitsArea,\n} from '../../test-support/chartArea';`;
    const notCounted = `import { expectFitsArea } from '../../test-support/areaStory';`;
    expect(provesSize(fits, sizeHelpersIn(counted))).toBe(true);
    expect(provesSize(fits, sizeHelpersIn(notCounted))).toBe(false);
  });

  it('a story without its own tier takes the meta default', () => {
    const src = `const meta = {\n  args: { tier: 'pictorial' },\n} satisfies Meta;\nexport default meta;\nexport const S: Story = { play: async () => {} };\nexport const T: Story = { args: { tier: 'abstract' }, play: async () => {} };\n`;
    const [s, t] = stories(src) as [Story, Story];
    expect(storyTier(s, metaTier(src))).toBe('pictorial');
    expect(storyTier(t, metaTier(src))).toBe('abstract');
  });

  it('an exempt format may not use the drag hook; demo needs the binding', () => {
    expect(usesDragHook('const d = useDragToTarget({ items });')).toBe(true);
    expect(usesDragHook('// useDragToTarget( is not used')).toBe(false);
    expect(bindsDemo('useWidgetDemo(demo, { ops: [] });')).toBe(true);
    expect(bindsDemo('import { useWidgetDemo } from "../demo";')).toBe(false);
  });
});
