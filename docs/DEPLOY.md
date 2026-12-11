# Deploying

Prepared, not executed in v1 (08 §9). This file grows as features land; the full Cloudflare steps
(D1, secrets, deploy, domain, plan notes) are still to come.

## Before every deploy

- **The AI content table must match the content you ship.** After any content change run
  `pnpm content:build && pnpm ai:table` and commit `apps/api/src/ai/feedback/content-table.gen.json`.
  CI's `verify` fails while it is stale; a server with an older table silently gives no AI hints
  or summaries for content it does not know.
- **The daily AI cache purge** runs from the cron trigger in `apps/api/wrangler.jsonc`
  (`17 3 * * *`, 03:17 UTC). It deletes cached AI replies older than 30 days; deploying the Worker
  with its wrangler config is all it needs.
- **A look from a photo** (#24) uses `AI_VISION_PROVIDER` (only `anthropic`; config validation
  rejects `openai`) and `AI_VISION_MODEL` in `apps/api/wrangler.jsonc`, and the Anthropic key. With
  no Anthropic key the parent sees that the feature needs one, and nothing else changes. It adds no
  table or migration: the suggestion travels as an `avatar.suggestion` event, which a tablet on an
  older build stores and ignores, so the server and the tablets can be updated in either order.
