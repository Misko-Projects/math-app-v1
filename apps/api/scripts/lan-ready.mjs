#!/usr/bin/env node
// `pnpm preview:lan` runs this after migrating and before it opens the game to the home network.
// Until a family exists, `POST /api/setup` takes the first valid setup from anyone who can reach
// the server and makes them the island's parent. So the home-network server starts only once the
// island is set up, which a parent does on this computer first with `pnpm dev` (127.0.0.1 only).
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { envArgs, wrangler } from './db-local.mjs';

/** The number of families in `wrangler d1 execute --json` output, or null when it cannot be read. */
export function familyCount(output) {
  try {
    const rows = JSON.parse(output)?.[0]?.results;
    const n = rows?.[0]?.n;
    return typeof n === 'number' ? n : null;
  } catch {
    return null;
  }
}

export const NOT_SET_UP = [
  'preview:lan: this island is not set up yet, so it is not opened to the home network.',
  'preview:lan: run `pnpm dev`, open http://localhost:5173 on this computer and set up the family,',
  'preview:lan: then stop it (Ctrl+C) and run `pnpm preview:lan` again. See docs/SELF-HOSTING.md.',
].join('\n');

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = wrangler(
    [
      'd1',
      'execute',
      'DB',
      '--local',
      ...envArgs(),
      '--json',
      '--command',
      'SELECT COUNT(*) AS n FROM families',
    ],
    { capture: true },
  );
  const n = familyCount(out);
  if (n === null || n < 1) {
    console.error(NOT_SET_UP);
    process.exit(1);
  }
}
