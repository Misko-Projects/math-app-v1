import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

type Chunks = Record<string, { modules: Record<string, { renderedLength: number }> }>;
/** The web app's plugin, loaded by path as in `third-party-licenses.test.ts`. */
interface PluginModule {
  withoutJsonSchema(code: string): string;
  zodWithoutJsonSchema(): {
    apply: string;
    transform(code: string, id: string): { code: string } | null;
    generateBundle(options: unknown, bundle: Chunks): void;
  };
}
const { withoutJsonSchema, zodWithoutJsonSchema } = (await import(
  new URL('../apps/web/zod-json-schema.ts', import.meta.url).href
)) as PluginModule;

// The zod the app bundles: its schemas live in packages/shared.
const fromShared = createRequire(
  fileURLToPath(new URL('../packages/shared/package.json', import.meta.url)),
);
const zodDir = dirname(fromShared.resolve('zod/package.json'));
const schemasFile = join(zodDir, 'v4/classic/schemas.js');
const source = readFileSync(schemasFile, 'utf8');
const SCHEMAS_ID = '/repo/node_modules/.pnpm/zod@4/node_modules/zod/v4/classic/schemas.js';
const CONVERTER_ID = '/repo/node_modules/.pnpm/zod@4/node_modules/zod/v4/core/to-json-schema.js';

describe('withoutJsonSchema on the installed zod', () => {
  const edited = withoutJsonSchema(source);

  it('takes out every way into the converter and moves no line', () => {
    expect(source).toMatch(/processors\.objectProcessor\(/);
    expect(edited).not.toMatch(/processJSONSchema|to-json-schema/);
    expect(edited.split('\n')).toHaveLength(source.split('\n').length);
  });

  it('changes nothing but the hooks and the converter import', () => {
    const before = source.split('\n');
    const changed = edited
      .split('\n')
      .flatMap((line, i) => (line === before[i] ? [] : [before[i]]));
    const others = changed.filter((line) => !line?.includes('inst._zod.processJSONSchema = '));
    expect(others).toEqual([expect.stringContaining('from "../core/to-json-schema.js"')]);
  });

  it('refuses a zod that reaches the converter in another way', () => {
    const hook = 'inst._zod.processJSONSchema = processors.stringProcessor.bind(inst);';
    expect(() => withoutJsonSchema(`${source}\n${hook}`)).toThrow(/does not know/);
    expect(() => withoutJsonSchema('export const nothing = 1;')).toThrow(/does not know/);
  });
});

describe('the edited zod checks data as the installed one does', () => {
  type Zod = typeof import('../packages/shared/node_modules/zod/index.js');
  let dir: string;
  let real: Zod;
  let edited: Zod;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'zod-json-schema-'));
    // The edited module beside the installed ones: its relative imports become file addresses.
    const file = join(dir, 'schemas.mjs');
    writeFileSync(
      file,
      withoutJsonSchema(source).replace(
        /from "(\.[^"]+)"/g,
        (_, path: string) => `from "${new URL(path, pathToFileURL(schemasFile)).href}"`,
      ),
    );
    real = (await import(pathToFileURL(schemasFile).href)) as Zod;
    edited = (await import(pathToFileURL(file).href)) as Zod;
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  /** One schema of every kind the app's packages use, built by either zod. */
  const schemaOf = (z: Zod) =>
    z.object({
      id: z
        .string()
        .min(2)
        .max(5)
        .regex(/^[a-z]+$/),
      count: z.number().int().min(0).max(20).default(3),
      mode: z.enum(['K', 'grade']),
      tags: z
        .array(z.union([z.literal('a'), z.number()]))
        .max(2)
        .optional(),
      by: z.record(z.string(), z.boolean()).nullable(),
      part: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('x'), pair: z.tuple([z.number(), z.number()]) }),
        z.strictObject({ kind: z.literal('y'), any: z.unknown() }),
      ]),
      even: z.number().refine((n) => n % 2 === 0, 'odd'),
      upper: z.string().transform((s) => s.toUpperCase()),
    });

  const good = {
    id: 'abc',
    mode: 'K',
    tags: ['a', 2],
    by: { on: true },
    part: { kind: 'x', pair: [1, 2] },
    even: 4,
    upper: 'up',
    extra: 'dropped',
  };

  it.each([
    ['a good value', good],
    ['wrong values', { ...good, id: 'A', count: 21.5, mode: 'z', tags: ['b', 1, 2], even: 3 }],
    ['wrong shapes', { ...good, by: { on: 1 }, part: { kind: 'y', any: 1, more: 2 }, upper: null }],
    ['an unknown kind', { ...good, part: { kind: 'z' } }],
    ['nothing', undefined],
  ])('%s', (_name, value) => {
    const a = schemaOf(real).safeParse(value);
    const b = schemaOf(edited).safeParse(value);
    expect({ ok: b.success, data: b.data, issues: b.error?.issues }).toEqual({
      ok: a.success,
      data: a.data,
      issues: a.error?.issues,
    });
  });

  it('answers the length and range of a schema, and throws when asked for JSON Schema', () => {
    const name = edited.string().min(2).max(5);
    expect([name.minLength, name.maxLength]).toEqual([2, 5]);
    expect(edited.number().max(9).maxValue).toBe(9);
    expect(() => real.string().toJSONSchema()).not.toThrow();
    expect(() => name.toJSONSchema()).toThrow(/no JSON Schema converter/);
  });
});

describe('zodWithoutJsonSchema', () => {
  const chunk = (id: string, renderedLength: number) => ({
    'index.js': { modules: { [id]: { renderedLength } } },
  });

  it('edits only that module, and only when building', () => {
    const plugin = zodWithoutJsonSchema();
    expect(plugin.apply).toBe('build');
    expect(plugin.transform('export const a = 1;', '/repo/apps/web/src/main.tsx')).toBeNull();
    expect(plugin.transform(source, SCHEMAS_ID)?.code).toBe(withoutJsonSchema(source));
    expect(() => plugin.generateBundle({}, chunk(CONVERTER_ID, 0))).not.toThrow();
  });

  it('fails the build when the converter is in it after all', () => {
    const plugin = zodWithoutJsonSchema();
    plugin.transform(source, SCHEMAS_ID);
    expect(() => plugin.generateBundle({}, chunk(CONVERTER_ID, 900))).toThrow(/converter is in/);
  });

  it('fails the build when it never saw the module', () => {
    expect(() => zodWithoutJsonSchema().generateBundle({}, chunk(SCHEMAS_ID, 900))).toThrow(
      /moved the file/,
    );
  });
});
