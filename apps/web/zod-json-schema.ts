// `vite build` leaves zod's JSON Schema converter out of the web app (02 §6b).
//
// The app checks data with zod and never turns a schema into JSON Schema. Only the API does, for
// the AI providers' output formats (07), and this plugin does not touch the API. But zod's classic
// schemas hand the converter to every schema they make, so tree-shaking cannot drop it: about 5 KB
// gzip in the initial JS. This edits that one zod module as it is bundled. Out go each schema
// type's `processJSONSchema` hook, which only the converter reads, and the two ways a schema offers
// to convert itself: `schema.toJSONSchema()` and `schema['~standard'].jsonSchema`.
//
// Checking data runs the same code as before. The build fails when a new zod version no longer
// looks like this, and when any code in the app asks for a conversion.

const SCHEMAS = /\/node_modules\/zod\/v4\/classic\/schemas\.js$/;
const CONVERTER = /\/node_modules\/zod\/v4\/core\/to-json-schema\.js$/;

/** What goes from `v4/classic/schemas.js`; each must be there. */
const WAYS_IN = [
  /^[ \t]*inst\._zod\.processJSONSchema = \(ctx, json, params\) => processors\.\w+Processor\(inst, ctx, json, params\);$/gm,
  /^import \{ createStandardJSONSchemaMethod, createToJSONSchemaMethod \} from "\.\.\/core\/to-json-schema\.js";$/gm,
  /^ {4}toJSONSchema\(params\) \{\n {8}return createToJSONSchemaMethod\(this, \{\}\)\(params\);\n {4}\},$/gm,
  /^ {12}jsonSchema: \{\n {16}input: createStandardJSONSchemaMethod\(this, "input"\),\n {16}output: createStandardJSONSchemaMethod\(this, "output"\),\n {12}\},$/gm,
];

/** A conversion asked of a schema, in built code: a minifier keeps the names of properties. */
const ASKED = /\b(?:toJSONSchema|jsonSchema)\b/;

type Output = { code?: string; modules?: Record<string, { renderedLength: number }> };

/** The Vite plugin hooks used here, typed locally as in `third-party-licenses.ts`. */
export interface ZodPlugin {
  name: string;
  apply: 'build';
  transform(code: string, id: string): { code: string; map: null } | null;
  generateBundle(options: unknown, bundle: Record<string, Output>): void;
}

/** zod's `v4/classic/schemas.js` without its ways into the converter. Throws when it finds others. */
export function withoutJsonSchema(code: string): string {
  let out = code;
  let known = true;
  for (const way of WAYS_IN) {
    const before = out;
    // The line breaks stay, so no line moves.
    out = out.replace(way, (found) => found.replace(/[^\n]+/g, ''));
    if (out === before) known = false;
  }
  if (!known || /JSONSchema|to-json-schema|jsonSchema:|\w+Processor\b/.test(out)) {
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
      return { code: withoutJsonSchema(code), map: null };
    },
    generateBundle(_options, bundle) {
      if (!applied) {
        throw new Error(
          'zod has moved the file apps/web/zod-json-schema.ts edits. Adjust it to the installed zod version (02 §6b).',
        );
      }
      for (const [file, { code = '', modules = {} }] of Object.entries(bundle)) {
        const converter = Object.entries(modules).some(
          ([id, { renderedLength }]) => CONVERTER.test(id) && renderedLength > 0,
        );
        if (converter || ASKED.test(code)) {
          throw new Error(
            `${file} turns a zod schema into JSON Schema, which the web app is built without (apps/web/zod-json-schema.ts, 02 §6b).`,
          );
        }
      }
    },
  };
}
