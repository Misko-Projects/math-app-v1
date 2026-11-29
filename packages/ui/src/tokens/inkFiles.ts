/**
 * Which files the ink-furniture guard scans (slice 11): the child-facing code in packages/ui/src
 * and apps/web/src. Left out, each for a reason:
 * - apps/web/src/parent: the grown-ups' area may keep ink furniture (the owner's decision);
 * - packages/ui/src/audio/lab: the Audio Lab, a developer tool no child sees;
 * - stories, tests and test support: they draw nothing a child sees;
 * - the guard's own files.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { type InkHit, scanCss, scanTsx } from './inkScan';

export const SCANNED_ROOTS = ['packages/ui/src', 'apps/web/src'] as const;

const LEFT_OUT = [
  /^apps\/web\/src\/parent\//,
  /^packages\/ui\/src\/audio\/lab\//,
  /\.(?:stories|test|spec|browser\.test)\.tsx?$/,
  /\/test-support\//,
  /^packages\/ui\/src\/tokens\/ink(?:Scan|Files|Allowlist)\.ts$/,
];

function walk(dir: string, out: string[]): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(?:css|tsx|ts)$/.test(name)) out.push(path);
  }
  return out;
}

/** Every ink edge in the scanned files of the repository at `repoRoot`. */
export function scanRepo(repoRoot: string): { files: number; hits: InkHit[] } {
  const hits: InkHit[] = [];
  let files = 0;
  for (const root of SCANNED_ROOTS) {
    for (const path of walk(join(repoRoot, root), [])) {
      const file = relative(repoRoot, path).split('\\').join('/');
      if (LEFT_OUT.some((re) => re.test(file))) continue;
      files += 1;
      const source = readFileSync(path, 'utf8');
      hits.push(...(file.endsWith('.css') ? scanCss(file, source) : scanTsx(file, source)));
    }
  }
  return { files, hits };
}
