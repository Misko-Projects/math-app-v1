// `vite build` leaves zod's JSON Schema converter out of the web app (02 §6b).
//
// The app checks data with zod and never turns a schema into JSON Schema. Only the API does, for
// the AI providers' output formats (07), and this plugin does not touch the API. But zod's classic
// schemas hand the converter to every schema they make, so tree-shaking cannot drop it: about 5 KB
// gzip in the initial JS. This edits that one zod module as it is bundled:
//
// - each schema type's `processJSONSchema` hook, which only the converter reads, goes;
// - the two functions behind `schema.toJSONSchema()` and `schema['~standard'].jsonSchema` throw.
//
// Checking data runs the same code as before. The build fails, instead of quietly bundling the
// converter again, when a new zod version no longer looks like this or when app code uses it.

const SCHEMAS = /\/node_modules\/zod\/v4\/classic\/schemas\.js$/;
const CONVERTER = /\/node_modules\/zod\/v4\/core\/to-json-schema\.js$/;

/** `inst._zod.processJSONSchema = (ctx, json, params) => processors.stringProcessor(inst, …);` */
const HOOK =
  /^[ \t]*inst\._zod\.processJSONSchema = \(ctx, json, params\) => processors\.\w+Processor\(inst, ctx, json, params\);$/gm;

const CONVERTER_IMPORT =
  'import { createStandardJSONSchemaMethod, createToJSONSchemaMethod } from "../core/to-json-schema.js";';

const REFUSAL =
  'const createToJSONSchemaMethod = () => () => { throw new Error("no JSON Schema converter in the web app (zod-json-schema.ts)"); }, createStandardJSONSchemaMethod = createToJSONSchemaMethod;';

type Chunk = { modules?: Record<string, { renderedLength: number }> };

/** The Vite plugin hooks used here, typed locally as in `third-party-licenses.ts`. */
export interface ZodPlugin {
  name: string;
  apply: 'build';
  transform(code: string, id: string): { code: string; map: null } | null;
  generateBundle(options: unknown, bundle: Record<string, Chunk>): void;
}

/** zod's `v4/classic/schemas.js` without its ways into the converter. Throws when it finds others. */
export function withoutJsonSchema(code: string): string {
  const out = code.replace(HOOK, '').replace(CONVERTER_IMPORT, REFUSAL);
  if (!out.includes(REFUSAL) || /to-json-schema|processJSONSchema|\w+Processor\b/.test(out)) {
    throw new Error(
      "zod's schemas reach its JSON Schema converter in a way apps/web/zod-json-schema.ts does not know. Adjust it to the installed zod version (02 §6b).",
    );
  }
  return out;
}

export function zodWithoutJsonSchema(): ZodPlugin {
  let applied = false;
  return {
    name: 'zod-without-json-schema',
    apply: 'build',
    transform(code, id) {
      if (!SCHEMAS.test(id)) return null;
      applied = true;
      // No line moves, so a source map stays right.
      return { code: withoutJsonSchema(code), map: null };
    },
    generateBundle(_options, bundle) {
      const bundled = Object.values(bundle).some((chunk) =>
        Object.entries(chunk.modules ?? {}).some(
          ([id, { renderedLength }]) => CONVERTER.test(id) && renderedLength > 0,
        ),
      );
      if (applied && !bundled) return;
      throw new Error(
        "zod's JSON Schema converter is in the web app's build, or zod has moved the file apps/web/zod-json-schema.ts edits (02 §6b).",
      );
    },
  };
}
