import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The commands a family runs (README, docs/SELF-HOSTING.md): the ones that serve the game keep
// one local database, so switching between them never shows an empty island.

const readScripts = (path: string) =>
  (
    JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as {
      scripts: Record<string, string>;
    }
  ).scripts;
const root = readScripts('../package.json');
const api = readScripts('../apps/api/package.json');

/** The `wrangler dev` part of an API script. */
const wrangler = (script: string) => /wrangler dev (.*)$/.exec(script)?.[1] ?? '';
const flag = (args: string, name: string) =>
  new RegExp(`--${name}[ =](\\S+)`).exec(args)?.[1] ?? null;

describe('preview:lan', () => {
  it('builds the game, then serves the preview Worker on every interface at 8787', () => {
    expect(root['preview:lan']).toBe(
      'pnpm --filter @number-island/web build && pnpm --filter @number-island/api preview:lan',
    );
    const args = wrangler(api['preview:lan'] ?? '');
    expect(flag(args, 'ip')).toBe('0.0.0.0');
    expect(flag(args, 'port')).toBe('8787');
    expect(flag(args, 'env')).toBe('preview');
    // No proxy in front: the API trusts no client-sent address and counts all clients together.
    expect(flag(args, 'var')).toBe('CLIENT_ADDRESS:shared');
  });

  it('only preview:lan and dev:lan reach the home network; the rest stay on this computer', () => {
    expect(flag(wrangler(api.dev ?? ''), 'ip')).toBe('127.0.0.1');
    expect(flag(wrangler(api.preview ?? ''), 'ip')).toBe('127.0.0.1');
    expect(flag(wrangler(api['preview:e2e'] ?? ''), 'ip')).toBe('127.0.0.1');
  });

  it('keeps the same database as dev and preview:full: migrated first, no other store', () => {
    for (const name of ['dev', 'preview', 'preview:lan']) {
      const script = api[name] ?? '';
      expect(script, name).toMatch(
        /^node scripts\/db-migrate\.mjs( --env preview)? && (node scripts\/lan-ready\.mjs --env preview && )?wrangler dev /,
      );
      // The default store, apps/api/.wrangler/state; only the e2e server keeps its own.
      expect(script, name).not.toContain('--persist-to');
    }
    expect(api['preview:lan']?.split(' && ')[0]).toBe(api.preview?.split(' && ')[0]);
    const lanFromPreview = (api.preview ?? '')
      .replace(' && wrangler dev', ' && node scripts/lan-ready.mjs --env preview && wrangler dev')
      .replace('--ip 127.0.0.1', '--ip 0.0.0.0');
    expect(api['preview:lan']).toBe(`${lanFromPreview} --var CLIENT_ADDRESS:shared`);
    expect(api['preview:e2e']).toContain('--persist-to .wrangler/e2e');
  });

  it('opens to the home network only once the island is set up (lan-ready.mjs)', async () => {
    const { familyCount, NOT_SET_UP } = (await import(
      new URL('../apps/api/scripts/lan-ready.mjs', import.meta.url).href
    )) as { familyCount(output: string): number | null; NOT_SET_UP: string };
    expect(familyCount('[{"results":[{"n":1}],"success":true}]')).toBe(1);
    expect(familyCount('[{"results":[{"n":0}],"success":true}]')).toBe(0);
    expect(familyCount('not json')).toBeNull();
    expect(familyCount('[]')).toBeNull();
    expect(NOT_SET_UP).toContain('pnpm dev');
  });
});
