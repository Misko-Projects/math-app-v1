# Deploying to Cloudflare

> **Nobody has run this recipe.** It is written from the configuration in this repository
> (`apps/api/wrangler.jsonc`) and spec 08 §1, §3 and §6. Deploying is not part of v1. Expect to fix
> things on a first deploy, and check everything in [What a first deploy must verify](#what-a-first-deploy-must-verify).

A deployment is one Cloudflare Worker that serves the game and its API from one address, with a D1
database. One deployment is for one family: setup closes after the first family is created.

Why deploy at all: over HTTPS with a real certificate, tablets can keep the game for offline play
and install it as an app, which they cannot do over the home network today
([`SELF-HOSTING.md`](SELF-HOSTING.md)).

## What you need

- A Cloudflare account with a domain on it. This recipe serves the game only on your own
  address (`island.example.com` below), so that it can be private from the first deploy.
- This repository, installed as in the [README quick start](../README.md#quick-start).
- Every `wrangler` command below runs from `apps/api`, as `pnpm exec wrangler ...`.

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

## 0. Keep the address private until setup is done

Whoever finishes the setup wizard first owns the island: `POST /api/setup` asks for no proof that
the caller owns the Cloudflare account, and closes once a family exists. So nobody else may reach
the game between the first deploy and the end of setup. This recipe does that in three parts:

1. **Before any deploy,** create a
   [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/)
   application for `island.example.com` (your own address), allowing only your own sign-in. An
   Access application protects a hostname of your domain whether or not anything is served there
   yet.
2. **Serve nothing anywhere else:** step 2 turns off the Worker's `workers.dev` address and its
   preview addresses, and routes the Worker to `island.example.com` only.
3. **Check before setup:** after step 5, a private browser window opening
   `https://island.example.com` must get the Access sign-in page, not the game. Keep Access in
   place at least until the setup wizard has finished.

## 1. Sign in and create the database

```sh
cd apps/api
pnpm exec wrangler login
pnpm exec wrangler d1 create number-island
```

`d1 create` prints the new database's id.

## 2. Edit `apps/api/wrangler.jsonc` by hand

The top level of the file is what `wrangler deploy` uses. Today it has two gaps, and this recipe
adds a third change for step 0:

1. **The database id is a placeholder** (`00000000-0000-4000-8000-000000000000`, which local
   development uses). Replace it in the top-level `d1_databases` entry with the id from step 1:

   ```jsonc
   "database_id": "<your-database-id>",
   ```

2. **The game itself is not served.** Only `env.preview` lists the built web app. Without the
   lines below, a deploy uploads the API alone (a local `wrangler deploy --dry-run` reads no asset
   files; with `--env preview` it reads the whole `apps/web/dist`). Add this at the top level,
   next to `"main"`:

   ```jsonc
   "assets": {
     "directory": "../web/dist",
     "not_found_handling": "single-page-application",
     "run_worker_first": ["/api/*"]
   },
   ```

3. **Only your own address serves the Worker.** Add this at the top level too, with your
   address in place of `island.example.com`:

   ```jsonc
   "workers_dev": false,
   "preview_urls": false,
   "routes": [{ "pattern": "island.example.com", "custom_domain": true }],
   ```

Do not commit these edits to a shared copy: the database id belongs to your account.

## 3. Apply the database migrations

```sh
pnpm exec wrangler d1 migrations apply number-island --remote
```

## 4. Add the API keys (optional)

Only the keys for the AI features you want. The Worker never needs `GEMINI_API_KEY`.

```sh
pnpm exec wrangler secret put OPENAI_API_KEY
pnpm exec wrangler secret put ANTHROPIC_API_KEY
```

Each command asks for the value; paste it there, never on the command line.

## 5. Build and deploy

From the repository root:

```sh
pnpm build
```

Then from `apps/api`:

```sh
pnpm exec wrangler deploy
```

Wrangler warns that the file defines several environments and none was chosen: the top level is
the one meant here. Do the check from step 0 in a private window, then open
`https://island.example.com`, sign in through Access and run the setup wizard.

## 6. Plan notes

- **Password hashing and CPU time.** The parent passphrase and PIN are hashed with
  100,000 rounds of PBKDF2 (`PBKDF2_ITERATIONS` in `wrangler.jsonc`; 100,000 is also the highest
  the Workers runtime allows). The Workers Free plan's CPU limit per request may be too low for
  that. Either use Workers Paid, or lower `PBKDF2_ITERATIONS`. Stored hashes record their own
  count, so changing it later does not lock anyone out.
- **The daily cron trigger** (above) counts as a scheduled Worker on your plan.
- **AI spending** is capped per family at `AI_MONTHLY_BUDGET_USD` (10 US dollars by default),
  on top of whatever limits you set at the AI providers.
- **Size.** A local dry run reports a Worker of about 650 KiB gzipped and about 5,300 asset files
  (mostly narration clips).

## What a first deploy must verify

- The address serves the game (not only `/api/health`), and a deep link such as `/parent` opens
  the app.
- `GET /api/health` answers, and its `ai` flags match the keys you added.
- Setup, parent login and the parent PIN work within the plan's CPU limit.
- The parent cookie is set with `Secure` over HTTPS, and login works from a tablet.
- A tablet pairs with a code, syncs, keeps the game for offline play, and installs as an app.
- The cron trigger runs once a day and deletes AI cache entries older than 30 days.
- After a second deploy with a new migration, the family's data is still there.
- A backup file saved before the deploy restores after it.
- Before setup, the address shows the Access sign-in page to anyone else, `POST /api/setup`
  cannot be reached without it, and the Worker has no `workers.dev` or preview address.
- The deployed files carry the third-party licence notices ([`../LICENSES-ASSETS.md`](../LICENSES-ASSETS.md)):
  the build writes `/THIRD-PARTY-LICENSES.txt` into `apps/web/dist`, and
  `curl https://<your-domain>/THIRD-PARTY-LICENSES.txt` returns it. A browser that already has the
  game installed shows the game at that path instead, because the service worker answers page loads.
