// The AI feedback table (07 §2, §8.0): what the server knows of the shipped content so it can read a
// feedback request without trusting the tablet's copy. Written by `pnpm ai:table` from the built
// content (`packages/content/dist`) to `apps/api/src/ai/feedback/content-table.gen.json`; a test
// (aiTable.test.ts) fails when the committed table is not what the content builds.
//
// - `skills` and `misconceptions`: names by id. The server sends its own, never the tablet's.
// - `phrases`: each phrase-bank line's words by id. The answer-leak guard reads these words.
// - `words`: every word the content can put in a request's text. That is every word of a shipped
//   prompt as the engine renders it, of a skill or misconception name, of a parameter (its name
//   and its string values), of an answer label (a choice id), of a story context, and a resident's
//   name (a story names the resident who asked). The server refuses a request with any other word.
//   It adds the math words and the number words itself.

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateItem, initContent } from '@number-island/engine';
import type {
  GameData,
  ItemTemplate,
  MisconceptionSpec,
  NarrationJson,
  Skill,
} from '@number-island/shared';

/** Where the API reads the table. */
export const AI_TABLE_FILE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../apps/api/src/ai/feedback/content-table.gen.json',
);

/** The rendered items the table reads: every template at these seeds, at its easiest, typical and hardest. */
export const AI_TABLE_SEEDS = 24;

export interface AiContentTable {
  contentVersion: string;
  skills: Record<string, string>;
  misconceptions: Record<string, string>;
  phrases: Record<string, string>;
  words: string[];
}

/**
 * Lower-case letter runs, a camelCase name split at its humps: how the server splits text into
 * words (`gateWords` in apps/api/src/ai/feedback/vocabulary.ts).
 */
export function letterWords(text: string): string[] {
  return (
    text
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .match(/\p{L}+/gu) ?? []
  );
}

function sorted<T>(entries: [string, T][]): Record<string, T> {
  return Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** The table, from the built `dist/` files (file name → text). */
export function aiContentTable(dist: Readonly<Record<string, string>>): AiContentTable {
  const read = <T>(name: string): T => {
    const text = dist[name];
    if (text === undefined) throw new Error(`${name} is missing: run \`pnpm content:build\` first`);
    return JSON.parse(text) as T;
  };
  const skills = read<Skill[]>('skills.json');
  const templates = read<ItemTemplate[]>('templates.json');
  const misconceptions = read<MisconceptionSpec[]>('misconceptions.json');
  const narration = read<NarrationJson>('narration.json');
  const contexts = read<unknown>('contexts.json');
  const game = read<GameData>('game.json');
  const manifest = read<{ contentVersion: string }>('manifest.json');

  const words = new Set<string>();
  const add = (value: unknown): void => {
    if (typeof value === 'string') for (const w of letterWords(value)) words.add(w);
    else if (Array.isArray(value)) for (const v of value) add(v);
    else if (value && typeof value === 'object') for (const v of Object.values(value)) add(v);
  };

  for (const s of skills) add(s.name);
  for (const m of misconceptions) add(m.name);
  add(contexts);
  for (const r of game.residents) add([r.id, r.name]);
  const lines = narration as Record<string, { text?: string } | undefined>;
  for (const t of templates) {
    // The prompt line's own words (its slots are filled by the rendered items below).
    add(lines[t.narration.prompt]?.text?.replace(/\{[^}]*\}/g, ' '));
    for (const [name, spec] of Object.entries(t.params ?? {})) {
      add(name);
      add(spec);
    }
  }

  initContent({ templates, narration, misconceptions } as never);
  for (const t of templates) {
    for (let seed = 1; seed <= AI_TABLE_SEEDS; seed += 1) {
      for (const target of [undefined, { difficulty: 0 }, { difficulty: 1 }]) {
        let item: ReturnType<typeof generateItem>;
        try {
          item = generateItem(t, seed, target);
        } catch {
          continue; // a template the engine cannot draw at this seed
        }
        add(item.prompt.text);
        // The item's params: a generator adds its own (their names and string values).
        for (const [name, v] of Object.entries(item.params)) {
          add(name);
          if (typeof v === 'string') add(v);
        }
        if (item.answer.kind === 'choice') add(item.answer.id);
      }
    }
  }

  const phrases: [string, string][] = [];
  for (const [key, line] of Object.entries(lines)) {
    if (key.startsWith('ph.') && line?.text) phrases.push([key, line.text]);
  }
  return {
    contentVersion: manifest.contentVersion,
    skills: sorted(skills.map((s) => [s.id, s.name])),
    misconceptions: sorted(misconceptions.map((m) => [m.id, m.name])),
    phrases: sorted(phrases),
    words: [...words].sort(),
  };
}

/** The committed file's exact text. */
export function aiContentTableText(table: AiContentTable): string {
  return `${JSON.stringify(table, null, 2)}\n`;
}
