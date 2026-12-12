// `vite build` writes `dist/THIRD-PARTY-LICENSES.txt`: the licence and notice files of every
// third-party package whose code or files the build ships (LICENSES-ASSETS.md). It is a plain text
// file next to the game: no JS, not precached.
//
// The list comes from the bundle itself, not from package.json: every module id in every chunk of
// the app build and of the service-worker build (two builds, so two plugins sharing one list),
// mapped to the package directory under node_modules that holds it. CSS modules count too, so the
// fonts the stylesheets pull in are listed. Workspace packages are this repository's own (MIT,
// LICENSE). A bundled package with no licence file and no licence field fails the build.

import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/**
 * The few Vite plugin hooks used here, typed locally so that `scripts/` (which has no `vite`
 * dependency of its own) can type-check its test of this file. Assignable to Vite's `Plugin`.
 */
export interface LicensePlugin {
  name: string;
  apply: 'build';
  configResolved?(config: { root: string; build: { outDir: string } }): void;
  generateBundle(options: unknown, bundle: Record<string, ChunkLike>): void;
  writeBundle(): void;
}

export const THIRD_PARTY_FILE = 'THIRD-PARTY-LICENSES.txt';

/** Licence and notice files as packages ship them (LICENSE, LICENSE.md, LICENCE-MIT, NOTICE, COPYING…). */
const LICENSE_FILE = /^(licen[cs]e|notice|copying)([-._].*)?$/i;

/**
 * The package directory under node_modules that holds module `id`, or null for this repository's
 * own files and for virtual modules. pnpm nests packages (`node_modules/.pnpm/x/node_modules/name`),
 * so the last `node_modules/` segment wins.
 */
export function packageDirOf(id: string): string | null {
  const path = id.replace(/\\/g, '/').split('?')[0] ?? '';
  if (path.startsWith('\0')) return null;
  const at = path.lastIndexOf('/node_modules/');
  if (at === -1) return null;
  const rest = path.slice(at + '/node_modules/'.length).split('/');
  const take = rest[0]?.startsWith('@') ? 2 : 1;
  if (rest.length <= take || rest[0] === '.pnpm') return null;
  return path.slice(0, at) + '/node_modules/' + rest.slice(0, take).join('/');
}

/** A bare `@import` in a stylesheet: `@import "pkg";`, `@import 'pkg/x.css'`, `@import url("pkg")`. */
const CSS_BARE_IMPORT = /@import\s+(?:url\(\s*)?["']([^"'./][^"']*)["']/g;

/**
 * The node_modules package directories a project stylesheet (`id`, a `.css` file outside
 * node_modules) imports by bare name, found the way Node finds packages: the nearest
 * `node_modules/<name>` above the stylesheet. Third-party stylesheets are already listed by their
 * own module id; a name that resolves to nothing is skipped (its CSS plugin reports it).
 */
export function cssPackageImports(id: string): string[] {
  const path = id.split('?')[0] ?? '';
  if (!path.endsWith('.css') || path.startsWith('\0') || packageDirOf(path)) return [];
  if (!existsSync(path)) return [];
  const out: string[] = [];
  for (const m of readFileSync(path, 'utf8').matchAll(CSS_BARE_IMPORT)) {
    const parts = (m[1] ?? '').split('/');
    const name = parts[0]?.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? '');
    for (let dir = dirname(path); ; dir = dirname(dir)) {
      const candidate = join(dir, 'node_modules', name);
      if (existsSync(join(candidate, 'package.json'))) {
        const real = realpathSync(candidate).replace(/\\/g, '/');
        // A workspace package (this repository's own, linked into node_modules) is not third-party.
        if (packageDirOf(`${real}/x`)) out.push(packageDirOf(`${real}/x`) as string);
        break;
      }
      if (dirname(dir) === dir) break;
    }
  }
  return out;
}

export interface BundledPackage {
  name: string;
  version: string;
  license: string;
  /** Each licence or notice file: its name and text. */
  files: { name: string; text: string }[];
}

export function readPackage(dir: string): BundledPackage {
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
    name?: string;
    version?: string;
    license?: string | { type?: string };
  };
  const license = typeof pkg.license === 'string' ? pkg.license : (pkg.license?.type ?? '');
  const files = readdirSync(dir)
    .filter((f) => LICENSE_FILE.test(f))
    .sort()
    .map((name) => ({ name, text: readFileSync(join(dir, name), 'utf8').trim() }));
  const name = pkg.name ?? dir;
  if (files.length === 0 && !license)
    throw new Error(`${THIRD_PARTY_FILE}: ${name} is bundled but ships no licence file or field`);
  return { name, version: pkg.version ?? '', license, files };
}

export function renderLicenses(packages: BundledPackage[]): string {
  const sorted = [...packages].sort((a, b) =>
    a.name === b.name ? a.version.localeCompare(b.version) : a.name.localeCompare(b.name),
  );
  const out = [
    'Number Island: third-party software in this build',
    '',
    'The game ships code or files from the packages below. Each keeps its own licence; their',
    'licence and notice files follow, as each package ships them. The game itself is MIT',
    '(LICENSE); its art, sounds and curriculum are described in LICENSES-ASSETS.md.',
    '',
    ...sorted.map((p) => `- ${p.name} ${p.version} (${p.license || 'see below'})`),
    '',
  ];
  for (const p of sorted) {
    out.push('='.repeat(78), `${p.name} ${p.version}`, `License: ${p.license || 'see below'}`, '');
    if (p.files.length === 0)
      out.push(`(${p.name} ships no licence file; its package.json says "${p.license}".)`, '');
    for (const f of p.files) out.push(`--- ${f.name} ---`, f.text, '');
  }
  return `${out.join('\n')}\n`;
}

export interface ChunkLike {
  type: string;
  moduleIds?: readonly string[];
  modules?: Record<string, unknown>;
}

/**
 * Two plugins sharing one list: `app` for the app build, `sw` for the service-worker build
 * (vite-plugin-pwa's `injectManifest.buildPlugins.vite`). Each writes the file with everything
 * seen so far, so after both builds it lists both.
 */
export function thirdPartyLicenses(): { app: LicensePlugin; sw: LicensePlugin } {
  const dirs = new Set<string>();
  let outDir: string | null = null;

  const collect = (bundle: Record<string, ChunkLike>) => {
    for (const chunk of Object.values(bundle)) {
      if (chunk.type !== 'chunk') continue;
      const ids = chunk.moduleIds ?? Object.keys(chunk.modules ?? {});
      for (const id of ids) {
        const dir = packageDirOf(id);
        if (dir) dirs.add(dir);
        // A stylesheet's own `@import "package"` is expanded by its CSS plugin (Tailwind) and
        // leaves no module id of its own, so the stylesheet is read for them.
        for (const imported of cssPackageImports(id)) dirs.add(imported);
      }
    }
  };
  const write = () => {
    if (!outDir) return;
    const byKey = new Map<string, BundledPackage>();
    for (const dir of dirs) {
      const p = readPackage(dir);
      byKey.set(`${p.name}@${p.version}`, p);
    }
    writeFileSync(join(outDir, THIRD_PARTY_FILE), renderLicenses([...byKey.values()]));
  };

  const app: LicensePlugin = {
    name: 'number-island:third-party-licenses',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    generateBundle(_options, bundle) {
      collect(bundle);
    },
    writeBundle() {
      write();
    },
  };
  const sw: LicensePlugin = {
    name: 'number-island:third-party-licenses-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      collect(bundle);
    },
    writeBundle() {
      if (outDir && existsSync(outDir)) write();
    },
  };
  return { app, sw };
}
