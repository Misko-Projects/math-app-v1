// `pnpm ai:table`: writes the AI feedback table (./aiTable.ts) from the built content. Run it after
// `pnpm content:build` whenever the content changes; aiTable.test.ts fails until it is current.

import { writeFileSync } from 'node:fs';
import { readDist } from '@number-island/content/node';
import { AI_TABLE_FILE, aiContentTable, aiContentTableText } from './aiTable';

function main(): number {
  const dist = readDist();
  if (!dist) {
    console.error('packages/content/dist is missing: run `pnpm content:build` first');
    return 1;
  }
  const table = aiContentTable(dist);
  const text = aiContentTableText(table);
  writeFileSync(AI_TABLE_FILE, text);
  console.log(
    `ai:table ok: ${table.words.length} words, ${Object.keys(table.skills).length} skills, ` +
      `${Object.keys(table.misconceptions).length} misconceptions, ` +
      `${Object.keys(table.phrases).length} phrases, ${(text.length / 1024).toFixed(1)} KB ` +
      `→ apps/api/src/ai/feedback/content-table.gen.json`,
  );
  return 0;
}

process.exitCode = main();
