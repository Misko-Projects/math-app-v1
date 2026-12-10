#!/usr/bin/env node
// `pnpm ai:smoke` (09 §1, 07 §9): the live AI smoke test with real keys. NEVER runs in CI.
//
//   pnpm ai:smoke [--max-usd 1.00] [--no-claude-text] [--claude-text-models a,b]
//                 [--vision-only | --summary-only]
//
// - 20 fixture feedback requests on the configured feedback provider (wrangler.jsonc vars, OpenAI
//   or Anthropic), 10 varied weekly summaries on the configured summary model (07 §5), one
//   vision request on a drawn test face (scripts/assets/smoke-drawn-face.png, not a photo), then
//   the 20 feedback requests on each Claude text alternative (07 §1).
// - Prints latency p50/p95 and the measured cost per model. Stops before any call that could take
//   the run past --max-usd (default 1.00), and at once on a provider usage-limit error.
// - Keys come from the environment or the user-owned secrets file (08 §6). A key is never printed.
//
// The provider code is the Worker's own (src/ai/*), bundled for Node with wrangler's esbuild.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv, secretsPath } from '../../../scripts/secrets-link.mjs';

const API_DIR = dirname(dirname(fileURLToPath(import.meta.url)));

if (process.env.CI) {
  console.error('ai:smoke: refusing to run in CI (it makes paid calls).');
  process.exit(1);
}

function parseArgs(argv) {
  const out = {
    maxUsd: 1,
    claudeText: ['claude-haiku-5-5', 'claude-opus-5-5'],
    visionOnly: false,
    summaryOnly: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--max-usd') out.maxUsd = Number(argv[++i]);
    else if (arg === '--no-claude-text') out.claudeText = [];
    else if (arg === '--vision-only') out.visionOnly = true;
    else if (arg === '--summary-only') out.summaryOnly = true;
    else if (arg === '--claude-text-models') {
      out.claudeText = String(argv[++i]).split(',').filter(Boolean);
    } else {
      console.error(`ai:smoke: unknown argument ${arg}`);
      process.exit(1);
    }
  }
  if (out.visionOnly && out.summaryOnly) {
    console.error('ai:smoke: --vision-only and --summary-only cannot be used together.');
    process.exit(1);
  }
  if (!Number.isFinite(out.maxUsd) || out.maxUsd <= 0) {
    console.error('ai:smoke: --max-usd must be a positive number of dollars.');
    process.exit(1);
  }
  return out;
}

function readKeys() {
  let file = new Map();
  try {
    file = parseEnv(readFileSync(secretsPath(), 'utf8'));
  } catch {
    // No secrets file: only the environment.
  }
  const pick = (name) => (process.env[name] || file.get(name) || '').trim() || null;
  return { openai: pick('OPENAI_API_KEY'), anthropic: pick('ANTHROPIC_API_KEY') };
}

/** The `vars` of wrangler.jsonc (comment lines stripped; no string in it contains `//`). */
function readVars() {
  const text = readFileSync(join(API_DIR, 'wrangler.jsonc'), 'utf8')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/,(\s*[}\]])/g, '$1');
  return JSON.parse(text).vars;
}

async function bundle() {
  const fromApi = createRequire(join(API_DIR, 'package.json'));
  const esbuild = createRequire(fromApi.resolve('wrangler/package.json'))('esbuild');
  const dir = mkdtempSync(join(tmpdir(), 'ai-smoke-'));
  const outfile = join(dir, 'ai-smoke-run.mjs');
  await esbuild.build({
    entryPoints: [join(API_DIR, 'scripts', 'ai-smoke-run.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outfile,
    logLevel: 'error',
  });
  return { dir, outfile };
}

const args = parseArgs(process.argv.slice(2));
const keys = readKeys();
const vars = readVars();
console.log(
  `ai:smoke: keys present: openai ${keys.openai ? 'yes' : 'no'}, anthropic ${keys.anthropic ? 'yes' : 'no'}; --max-usd $${args.maxUsd.toFixed(2)}`,
);

const { dir, outfile } = await bundle();
let exitCode = 0;
try {
  const { runSmoke } = await import(pathToFileURL(outfile).href);
  const result = await runSmoke({
    keys,
    config: {
      feedbackProvider: vars.AI_FEEDBACK_PROVIDER,
      feedbackModel: vars.AI_FEEDBACK_MODEL,
      feedbackFallback: vars.AI_FEEDBACK_FALLBACK_MODEL,
      summaryProvider: vars.AI_SUMMARY_PROVIDER,
      summaryModel: vars.AI_SUMMARY_MODEL,
      summaryFallback: vars.AI_SUMMARY_FALLBACK_MODEL,
      visionModel: vars.AI_VISION_MODEL,
    },
    anthropicTextModels: args.claudeText,
    visionOnly: args.visionOnly,
    summaryOnly: args.summaryOnly,
    maxUsd: args.maxUsd,
    image: new Uint8Array(readFileSync(join(API_DIR, 'scripts', 'assets', 'smoke-drawn-face.png'))),
    log: (line) => console.log(line),
  });
  if (result.stoppedForUsage) exitCode = 2;
} catch (error) {
  // Never print the error object: an SDK error can carry request details.
  console.error(`ai:smoke: failed (${error instanceof Error ? error.name : 'error'})`);
  exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(exitCode);
