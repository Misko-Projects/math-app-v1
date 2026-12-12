import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

// dist/THIRD-PARTY-LICENSES.txt (LICENSES-ASSETS.md): every third-party package the bundle ships,
// with its own licence and notice files.

const WEB = fileURLToPath(new URL('../apps/web/', import.meta.url));

/**
 * apps/web/third-party-licenses.ts belongs to the web app's TypeScript project, so it is loaded
 * by path here (Vitest compiles it) and typed as much as this test uses.
 */
interface LicensesModule {
  THIRD_PARTY_FILE: string;
  packageDirOf(id: string): string | null;
  cssPackageImports(id: string): string[];
  readPackage(dir: string): { name: string };
  renderLicenses(
    packages: {
      name: string;
      version: string;
      license: string;
      files: { name: string; text: string }[];
    }[],
  ): string;
  thirdPartyLicenses(): { app: TestPlugin; sw: TestPlugin };
}
const {
  cssPackageImports,
  packageDirOf,
  readPackage,
  renderLicenses,
  THIRD_PARTY_FILE,
  thirdPartyLicenses,
} = (await import(pathToFileURL(join(WEB, 'third-party-licenses.ts')).href)) as LicensesModule;

/** The web app's own Vite (`scripts/` has none), typed as much as this test uses. */
interface TestPlugin {
  name: string;
  resolveId?(id: string): string | null;
  load?(id: string): string | null;
  generateBundle?(
    options: unknown,
    bundle: Record<string, { type: string; moduleIds?: readonly string[] }>,
  ): void;
}
async function viteBuild(config: Record<string, unknown>): Promise<void> {
  const path = createRequire(join(WEB, 'package.json')).resolve('vite');
  const vite = (await import(pathToFileURL(path).href)) as {
    build(config: Record<string, unknown>): Promise<unknown>;
  };
  await vite.build(config);
}

describe('packageDirOf', () => {
  it.each([
    [
      '/r/node_modules/.pnpm/dexie@4.4.7/node_modules/dexie/dist/dexie.mjs',
      '/r/node_modules/.pnpm/dexie@4.4.7/node_modules/dexie',
    ],
    [
      '/r/node_modules/.pnpm/@fontsource+andika@5.3.0/node_modules/@fontsource/andika/400.css?used',
      '/r/node_modules/.pnpm/@fontsource+andika@5.3.0/node_modules/@fontsource/andika',
    ],
    ['/r/node_modules/react/index.js', '/r/node_modules/react'],
    ['C:\\r\\node_modules\\zod\\index.js', 'C:/r/node_modules/zod'],
  ])('%s is in %s', (id, dir) => expect(packageDirOf(id)).toBe(dir));

  it.each([
    ['our own file', '/r/apps/web/src/main.tsx'],
    ['a workspace package', '/r/packages/ui/src/index.ts'],
    ['a virtual module', '\0vite/preload-helper.js'],
    ['the .pnpm folder itself', '/r/node_modules/.pnpm/x'],
  ])('%s is not a third-party package', (_, id) => expect(packageDirOf(id)).toBeNull());
});

describe('cssPackageImports', () => {
  it('finds Tailwind behind the game stylesheet’s @import "tailwindcss", and no workspace package', () => {
    const names = cssPackageImports(join(WEB, 'src/styles.css')).map((d) => readPackage(d).name);
    expect(names).toContain('tailwindcss');
    // `@import "@number-island/ui/theme.css"` is this repository's own package.
    expect(names.some((n) => n.startsWith('@number-island/'))).toBe(false);
  });

  it('reads only project stylesheets', () => {
    expect(cssPackageImports(join(WEB, 'src/main.tsx'))).toEqual([]);
    expect(cssPackageImports('\0virtual.css')).toEqual([]);
  });
});

describe('renderLicenses', () => {
  it('lists each package once, sorted, then its files', () => {
    const text = renderLicenses([
      {
        name: 'zz',
        version: '1.0.0',
        license: 'MIT',
        files: [{ name: 'LICENSE', text: 'Z text' }],
      },
      { name: 'aa', version: '2.0.0', license: 'ISC', files: [] },
    ]);
    expect(text.indexOf('- aa 2.0.0 (ISC)')).toBeLessThan(text.indexOf('- zz 1.0.0 (MIT)'));
    expect(text).toContain('--- LICENSE ---\nZ text');
    expect(text).toContain('aa ships no licence file; its package.json says "ISC"');
  });
});

describe('the build step', () => {
  it('lists every third-party package in the bundle, with Dexie’s NOTICE, and adds no JS', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'ni-licenses-'));
    // An entry that pulls in a runtime library with a NOTICE, React, and a font stylesheet.
    const entry: TestPlugin = {
      name: 'entry',
      resolveId: (id) => (id === 'virtual:entry' ? '\0entry' : null),
      load: (id) =>
        id === '\0entry'
          ? [
              "import Dexie from 'dexie';",
              "import { createRoot } from 'react-dom/client';",
              "import '@fontsource/andika/400.css';",
              'console.log(Dexie, createRoot);',
            ].join('\n')
          : null,
    };
    // Every module id in the output, collected independently of the plugin under test.
    const seen = new Set<string>();
    const witness: TestPlugin = {
      name: 'witness',
      generateBundle(_o, bundle) {
        for (const chunk of Object.values(bundle))
          if (chunk.type === 'chunk') for (const id of chunk.moduleIds ?? []) seen.add(id);
      },
    };
    const { app } = thirdPartyLicenses();
    await viteBuild({
      configFile: false,
      root: WEB,
      logLevel: 'silent',
      plugins: [entry, app, witness],
      build: { outDir, emptyOutDir: true, rollupOptions: { input: 'virtual:entry' } },
    });

    const text = readFileSync(join(outDir, THIRD_PARTY_FILE), 'utf8');
    const expected = new Set(
      [...seen].flatMap((id) => {
        const dir = packageDirOf(id);
        return dir ? [readPackage(dir).name] : [];
      }),
    );
    expect([...expected].sort()).toEqual(
      expect.arrayContaining(['@fontsource/andika', 'dexie', 'react-dom']),
    );
    for (const name of expected) expect(text, name).toMatch(new RegExp(`^- ${name} `, 'm'));
    // Dexie is Apache-2.0: its NOTICE ships with it.
    expect(text).toMatch(/^--- NOTICE ---$/m);
    expect(text).toContain('Dexie');
    // A text file beside the game: no JS chunk carries it.
    for (const f of readdirSync(join(outDir, 'assets')).filter((f) => f.endsWith('.js')))
      expect(readFileSync(join(outDir, 'assets', f), 'utf8')).not.toContain(
        'third-party software in this build',
      );
  });
});
