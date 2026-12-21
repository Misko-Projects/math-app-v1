import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The parts of the felt art guide (05 §11, packages/ui/src/art/README.md) that span packages: the
// two self-hosted fonts and their licence rows, the grain tile's size, and the glyphs on wood.

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
/** Tracked and new files under the app and the UI kit with one of these endings. */
const sources = (...endings: string[]) =>
  execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', 'apps/web', 'packages/ui'],
    { cwd: ROOT, encoding: 'utf8' },
  )
    .split('\n')
    .filter((f) => endings.some((e) => f.endsWith(e)));

const FONTS = [
  { family: 'Andika', pkg: '@fontsource/andika' },
  { family: 'Baloo 2', pkg: '@fontsource/baloo-2' },
] as const;

describe('fonts (05 §11): two families, self-hosted, licensed', () => {
  it('lists the installed version and licence of each font in LICENSES-ASSETS.md', () => {
    const rows = read('LICENSES-ASSETS.md').split('\n');
    for (const { family, pkg } of FONTS) {
      const installed = JSON.parse(read(`apps/web/node_modules/${pkg}/package.json`)) as {
        version: string;
      };
      const row = rows.find((r) => r.startsWith(`| ${family} |`));
      expect(row, family).toContain(`\`${pkg}\` ${installed.version} |`);
      expect(row, family).toContain('SIL Open Font License 1.1');
      expect(read(`apps/web/node_modules/${pkg}/LICENSE`), family).toContain(
        'SIL Open Font License, Version 1.1',
      );
    }
  });

  it('bundles only those families, Latin files only', () => {
    const imports = [...read('apps/web/src/main.tsx').matchAll(/import '(@fontsource[^']+)'/g)].map(
      (m) => m[1],
    );
    expect(imports.sort()).toEqual([
      '@fontsource/andika/latin-400.css',
      '@fontsource/andika/latin-700.css',
      '@fontsource/baloo-2/latin-700.css',
      '@fontsource/baloo-2/latin-800.css',
    ]);
  });

  it('asks for no remote font or stylesheet', () => {
    const files = sources('.css', '.html');
    expect(files.length).toBeGreaterThan(10);
    for (const f of files) {
      expect(read(f), f).not.toMatch(/@import\s+(url\()?["']?(https?:)?\/\//);
      expect(read(f), f).not.toMatch(/(url\(|href=)["']?(https?:)?\/\/[^"')]*font/i);
    }
  });
});

describe('felt (05 §11)', () => {
  it('keeps the one grain tile small: it is in every precache (02 §6)', () => {
    expect(statSync(join(ROOT, 'packages/ui/src/tokens/felt-grain.webp')).size).toBeLessThan(
      10 * 1024,
    );
  });

  it('draws no navy glyph on an enabled control: navy on wood is 3.9:1 (06 §7)', () => {
    const files = sources('.tsx');
    expect(files.length).toBeGreaterThan(100);
    for (const f of files) expect(read(f), f).not.toMatch(/Icon\s[^>]*tone="navy"/);
  });
});
