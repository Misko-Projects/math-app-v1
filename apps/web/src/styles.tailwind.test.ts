// @vitest-environment node
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from '@tailwindcss/node';
import { Scanner, type SourceEntry } from '@tailwindcss/oxide';
import { describe, expect, it } from 'vitest';

/*
 * Every Tailwind utility packages/ui uses must be in the app's stylesheet. Tailwind scans the app
 * but skips packages/ui (the app reaches it through node_modules), so a utility only packages/ui
 * uses was silently missing in the app while Storybook drew it. styles.css names packages/ui with
 * `@source`; this test builds the stylesheet as @tailwindcss/vite does (compile, then scan the Vite
 * root and every @source) and fails, naming the classes, when a packages/ui utility is absent.
 */
const web = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const stylesPath = join(web, 'src', 'styles.css');
const uiSrc = resolve(web, '..', '..', 'packages', 'ui', 'src');

/** The class names of the CSS rules Tailwind emits for `candidates`, from a fresh compiler. */
async function classesFor(css: string, candidates: string[]): Promise<Set<string>> {
  const compiler = await compile(css, { base: dirname(stylesPath), onDependency: () => {} });
  const before = selectorClasses(compiler.build([]));
  const after = selectorClasses(compiler.build(candidates));
  return new Set([...after].filter((c) => !before.has(c)));
}

/** Class names in the selectors of `css` (rule preludes only, not declaration values). */
function selectorClasses(css: string): Set<string> {
  const preludes = [...css.matchAll(/(?<=^|[{};])\s*([^{};]+?)\s*\{/g)].map((m) => m[1] as string);
  return new Set(
    preludes
      .filter((p) => !p.startsWith('@'))
      .flatMap((p) => [...p.matchAll(/\.((?:[\w-]|\\.)+)/g)])
      .map((m) => (m[1] as string).replace(/\\/g, '')),
  );
}

/**
 * The utility classes packages/ui uses that the app's stylesheet (`css`) would not contain.
 * `uiExtra` stands for a class a packages/ui file might use (the test's own probe).
 */
async function missingFromApp(css: string, uiExtra: string[] = []): Promise<string[]> {
  const compiler = await compile(css, { base: dirname(stylesPath), onDependency: () => {} });
  // As @tailwindcss/vite 4.x: the Vite root unless `source(...)` says otherwise, then each @source.
  const root: SourceEntry[] =
    compiler.root === 'none'
      ? []
      : compiler.root === null
        ? [{ base: web, pattern: '**/*', negated: false }]
        : [{ ...compiler.root, negated: false }];
  const app = new Set(new Scanner({ sources: [...root, ...compiler.sources] }).scan());
  const ui = [
    ...new Scanner({ sources: [{ base: uiSrc, pattern: '**/*', negated: false }] }).scan(),
    ...uiExtra,
  ];
  const notScanned = ui.filter((c) => !app.has(c));
  return [...(await classesFor(css, notScanned))].sort();
}

describe('the app stylesheet has every Tailwind utility packages/ui uses', () => {
  const styles = readFileSync(stylesPath, 'utf8');

  it('no packages/ui utility is missing from the app build', async () => {
    expect(await missingFromApp(styles)).toEqual([]);
  });

  it('names a utility only packages/ui uses, and nothing the app already has', async () => {
    // Assembled at run time: the app scan reads this file too, so a literal would count as used.
    const probe = ['grid-cols-[7fr', '3fr]'].join('_');
    expect(await missingFromApp(styles, [probe, 'flex', 'not-a-utility'])).toEqual([probe]);
  });

  it('without the @source line, packages/ui utilities go missing (the state before #35)', async () => {
    const without = styles.replace(/^@source "\.\.\/\.\.\/\.\.\/packages\/ui\/src";$/m, '');
    expect(without).not.toBe(styles);
    expect((await missingFromApp(without)).length).toBeGreaterThan(0);
  });
});
