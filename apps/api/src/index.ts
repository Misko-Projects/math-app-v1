import { type HealthResponse, healthResponseSchema } from '@number-island/shared';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { monthTotalMicros } from './ai/budget';
import { type AiFeature, featureStatus, monthlyBudgetMicros } from './ai/config';
import { purgeExpiredAiCache } from './ai/feedback/cache';
import { effectiveModel, modelStatus } from './ai/model-status';
import { resolveFamily } from './auth/address';
import { createDb, type Db } from './db/client';
import type { AppBindings, Env } from './env';
import { ApiError, errorBody } from './lib/errors';
import { aiRoutes } from './routes/ai';
import { authRoutes } from './routes/auth';
import { backupRoutes } from './routes/backup';
import { childRoutes } from './routes/children';
import { deviceRoutes } from './routes/devices';
import { syncRoutes } from './routes/sync';
import { API_VERSION, CONTENT_VERSION } from './version';

/**
 * Whether a feature can run (valid configuration and its provider's key; the family's switch is not
 * health's business) and the model it calls now (07 §1). Never exposes a key.
 */
async function aiHealth(db: Db, env: Env, feature: AiFeature) {
  const status = featureStatus(env, feature);
  if (!status.ok) return { available: false, model: null };
  const { model, fallbackModel } = status.config;
  try {
    return { available: true, model: await effectiveModel(modelStatus(db), model, fallbackModel) };
  } catch {
    return { available: true, model }; // health never fails on the model-status lookup
  }
}

/** The monthly cap and whether any of it is left (the amount spent is never sent). */
async function aiBudget(db: Db, env: Env, now: number) {
  const cap = monthlyBudgetMicros(env);
  let left = false;
  try {
    left = (await monthTotalMicros(db, now)) < cap;
  } catch {
    // unknown: reported as spent, so Settings never offers a switch that might not work
  }
  return { monthlyUsd: cap / 1_000_000, left };
}

export const app = new Hono<AppBindings>().basePath('/api');

app.use(async (c, next) => {
  c.set('now', Date.now());
  c.set('db', createDb(c.env.DB));
  await next();
  // API responses carry family data or credentials: never cache them.
  if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store');
});

app.use(resolveFamily);

app.get('/health', async (c) => {
  const db = c.get('db');
  const [feedback, vision, summary, budget] = await Promise.all([
    aiHealth(db, c.env, 'feedback'),
    aiHealth(db, c.env, 'vision'),
    aiHealth(db, c.env, 'summary'),
    aiBudget(db, c.env, c.get('now')),
  ]);
  const body: HealthResponse = healthResponseSchema.parse({
    ok: true,
    version: API_VERSION,
    contentVersion: CONTENT_VERSION,
    ...(c.env.FAMILY_ADDRESS_BASE?.trim() ? { familyAddressing: true } : {}),
    ai: { feedback: feedback.available, vision: vision.available, summary: summary.available },
    aiModels: { feedback: feedback.model, vision: vision.model, summary: summary.model },
    aiBudget: budget,
  });
  return c.json(body);
});

app.route('/', authRoutes);
app.route('/', deviceRoutes);
app.route('/', syncRoutes);
app.route('/', backupRoutes);
app.route('/', childRoutes);
app.route('/', aiRoutes);

app.notFound((c) => c.json(errorBody('not_found', 'Unknown API route.'), 404));

// Errors never leak stacks or internals (08 §2). Details go to the local console only.
app.onError((err, c) => {
  if (err instanceof ApiError) {
    for (const [name, value] of Object.entries(err.headers)) c.header(name, value);
    return c.json(errorBody(err.code, err.message), err.status);
  }
  if (err instanceof HTTPException) {
    // Hono's own validation layer (for example a body that is not valid JSON).
    if (err.status === 413) {
      return c.json(errorBody('payload_too_large', 'The request body is too large.'), 413);
    }
    if (err.status < 500) {
      return c.json(errorBody('bad_request', 'The request could not be read.'), 400);
    }
  }
  console.error('Unhandled API error:', err.name);
  return c.json(errorBody('internal', 'Something went wrong.'), 500);
});

/**
 * The daily `scheduled` run (wrangler `triggers.crons`): deletes expired `ai_cache` rows, so the
 * 30-day retention (08 §8) never waits for a later write. A failure is logged by name only.
 */
export async function scheduled(env: Env, now = Date.now()): Promise<number> {
  try {
    return await purgeExpiredAiCache(createDb(env.DB), now);
  } catch (err) {
    console.error('scheduled purge failed:', err instanceof Error ? err.name : 'unknown');
    return 0;
  }
}

export default {
  fetch: app.fetch,
  scheduled: (_controller, env, ctx) => {
    ctx.waitUntil(scheduled(env));
  },
} satisfies ExportedHandler<Env>;
