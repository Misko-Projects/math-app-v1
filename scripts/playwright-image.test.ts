import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// CI's browser jobs run in one Playwright image, pinned by tag and digest (PLAYWRIGHT_IMAGE in
// ci.yml). Its browsers are the ones the lockfile's Playwright expects only when the versions match.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p: string[]) => readFileSync(join(root, ...p), 'utf8');
const ci = read('.github', 'workflows', 'ci.yml');
const lock = read('pnpm-lock.yaml');
const visualUpdate = read('scripts', 'visual-update.mjs');

const IMAGE = /mcr\.microsoft\.com\/playwright:v\d[^\s'"`]*/g;
const PINNED = /^mcr\.microsoft\.com\/playwright:v(\d+\.\d+\.\d+)-noble@sha256:[0-9a-f]{64}$/;

function lockVersions(name: string): string[] {
  const re = new RegExp(`^ {2}'?${name.replace(/[/@]/g, '\\$&')}@(\\d+\\.\\d+\\.\\d+)'?:`, 'gm');
  return [...new Set([...lock.matchAll(re)].map((m) => m[1] as string))];
}

describe('the pinned Playwright image', () => {
  const declared = ci.match(/^ {2}PLAYWRIGHT_IMAGE: (\S+)$/m)?.[1] ?? '';

  it('is declared once in ci.yml, by tag and digest', () => {
    expect(declared).toMatch(PINNED);
  });

  it('every job of ci.yml and scripts/visual-update.mjs use that same image', () => {
    const used = [...ci.matchAll(IMAGE), ...visualUpdate.matchAll(IMAGE)].map((m) => m[0]);
    expect(used.length).toBeGreaterThanOrEqual(4);
    expect(new Set(used)).toEqual(new Set([declared]));
    expect(ci.match(/^ {6}image: (\S+)$/gm)).toHaveLength(3);
  });

  it('matches the one Playwright version in pnpm-lock.yaml', () => {
    const version = PINNED.exec(declared)?.[1];
    expect(lockVersions('playwright')).toEqual([version]);
    expect(lockVersions('@playwright/test')).toEqual([version]);
  });

  it('no job installs browsers or their apt packages any more', () => {
    expect(ci).not.toMatch(/playwright install/);
    expect(ci).not.toMatch(/ms-playwright/);
  });
});
