// Prints the params each seed 1–9 draws for the given template ids (built content).
import { readFileSync } from 'node:fs';
import { generateItem, initContent } from '../engine/src/index.ts';

const dist = process.argv[2] as string;
const load = (f: string) => JSON.parse(readFileSync(`${dist}/${f}`, 'utf8'));
const templates = load('templates.json');
initContent({
  templates: templates.templates ?? templates,
  narration: load('narration.json'),
  misconceptions: (load('misconceptions.json').misconceptions ?? load('misconceptions.json')) as never,
} as never);
const list = (templates.templates ?? templates) as { id: string }[];
for (const id of process.argv.slice(3)) {
  const t = list.find((x) => x.id === id);
  if (!t) continue;
  for (let seed = 1; seed <= 9; seed += 1) {
    const item = generateItem(t as never, seed);
    const p = item.params as Record<string, unknown>;
    const keep = ['w', 'h', 'nw', 'nh', 'shape', 'mode', 'keep', 'n', 's1', 's2', 's3', 's4', 's5', 'missing', 'w2', 'h2', 'result'];
    console.log(id, seed, JSON.stringify(Object.fromEntries(keep.filter((k) => k in p).map((k) => [k, p[k]]))));
  }
}
