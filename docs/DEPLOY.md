# Deploying to Cloudflare

> **This recipe has been run once.** It was written from the configuration in this repository
> (`apps/api/wrangler.jsonc`) and spec 08 §1, §3 and §6, then followed on 2026-12-12 for two
> islands on one Cloudflare account on the Free plan. What that deploy found is in the steps below.
> Deploying is not part of v1. Still check everything in [What a first deploy must verify](#what-a-first-deploy-must-verify).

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

**The home-screen icon.** While Access stands in front of the game, a tablet asks for the icon
and the app manifest without the sign-in and gets a redirect, so the home screen shows a letter
instead of the island. These exact files must be reachable without sign-in: `/apple-touch-icon.png`,
`/icon-192.png`, `/icon-512.png`, `/icon-maskable-512.png`, `/icon-maskable.svg`, `/icon.svg` and
`/manifest.webmanifest`. They hold nothing private. Leave them out of Access with a bypass for
those [application paths](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/).
An icon already saved to a home screen keeps its letter: remove it and add it again.

## 1. Sign in and create the database

```sh
cd apps/api
pnpm exec wrangler login
pnpm exec wrangler d1 create number-island
```

`d1 create` prints the new database's id.

**Without a browser.** `wrangler login` opens a browser on the machine you run it on. Where there
is none, use an API token instead, as the first deploy did: put `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` in the environment of every `wrangler` command and skip `wrangler login`
([Wrangler's environment variables](https://developers.cloudflare.com/workers/wrangler/system-environment-variables/)).
Wrangler then writes no sign-in to disk. Make the token as in
[Create API token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/)
(the dashboard path there depends on which settings view your account shows). It must be able to:

- create and change Workers (the account's **Workers Scripts** permission, edit or write access);
- create and change D1 databases (the account's **D1** permission, edit or write access);
- change the zone's DNS and Workers routes, for the custom domain (the zone's **DNS** and
  **Workers Routes** permissions, edit or write access);
- only if you make the Access application of step 0 through the API rather than the dashboard:
  change Access applications and policies (**Access: Apps and Policies**, edit or write access).

The permission names are those in
[API token permissions](https://developers.cloudflare.com/fundamentals/api/reference/permissions/).
Keep the token out of the repository and out of your shell history, like the API keys of step 4.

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

**First look at the DNS records** of your domain in the Cloudflare dashboard. A domain moved from
another registrar often arrives with a parking record on the bare domain (and on `www`). On the
first deploy, a record already at the exact name of your address stopped the custom domain from
attaching until that record was deleted; wrangler then made its own. Delete only that blocking
record (such as the parking record), and leave mail records (`MX`, and the `TXT` records for mail)
alone, even at the same name.
See [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

Then from `apps/api`:

```sh
pnpm exec wrangler deploy --env=""
```

`--env=""` picks the top level of the file, the one meant here. Without it wrangler warns that the
file defines several environments and none was chosen.

**Keep earlier builds' files in each upload.** Cloudflare serves only the files of the newest
upload, and answers a file it no longer has with `index.html` (`not_found_handling`). A tablet
that opened the game before a deploy (a home-screen app often stays open for days) then asks for
its next part by the old hashed name, and the import fails: Cloudflare calls this
[version skew](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/).
So copy the hashed files of the last few weeks' builds (`assets/` and `content/` of
`apps/web/dist`) into the new `dist` before `wrangler deploy`; their names never collide. The app itself reloads once when a
part fails to import (`apps/web/src/app/moduleReload.ts`), which gets the new version and keeps
what the child has earned (`docs/spec/06-ux-and-accessibility.md` §8), but it ends the child's visit:
only the old files let a page that is already open keep working until then.

**If the schedule fails.** On an account that had never used Workers, the first deploy uploaded
the Worker and its custom domain, then failed to register the cron trigger with "You need a
workers.dev subdomain" (API error 10063). The daily AI cache purge would never have run. Open the
[**Workers & Pages**](https://dash.cloudflare.com/?to=/:account/workers-and-pages) page of the
dashboard once: that gives the account its `workers.dev` subdomain. The Worker keeps
`workers_dev: false` and serves nothing there. Then, from `apps/api`, register the schedule alone:

```sh
pnpm exec wrangler triggers deploy --env=""
```

Do the check from step 0 in a private window, then open `https://island.example.com`, sign in
through Access and run the setup wizard.

## 6. Plan notes

- **Password hashing and CPU time.** The parent passphrase and PIN are hashed with
  100,000 rounds of PBKDF2 (`PBKDF2_ITERATIONS` in `wrangler.jsonc`; 100,000 is also the highest
  the Workers runtime allows). The Workers Free plan's CPU limit per request may be too low for
  that. Either use Workers Paid, or lower `PBKDF2_ITERATIONS`. Stored hashes record their own
  count, so changing it later does not lock anyone out. On the first deploy, the passphrase
  sign-in worked on the Free plan with the default count (one family; this is what was seen, not
  a measurement).
- **The daily cron trigger** (above) counts as a scheduled Worker on your plan.
- **AI spending** is capped per family at `AI_MONTHLY_BUDGET_USD` (10 US dollars by default),
  on top of whatever limits you set at the AI providers.
- **Size.** A local dry run reports a Worker of about 650 KiB gzipped and about 5,300 asset files
  (mostly narration clips).

## 7. A second island on the same account

One deployment is one family. Another family gets its own island, kept fully apart: its own
Worker, database and address. The first deploy ran a second island this way, at
`second.example.com` below.

1. **Its Access application first.** Before its first deploy, make an Access application for
   `second.example.com` exactly as in step 0, with that family's own allow list.
2. **Its own configuration file** beside the first, in `apps/api`, for example
   `wrangler.second.jsonc`: a copy of your edited `wrangler.jsonc` with its own `name` (for
   example `number-island-second`), its own D1 `database_name` (for example
   `number-island-second`) and its own address in `routes`. Keep the same `vars`, `assets`,
   `workers_dev`, `preview_urls` and cron trigger. The copy still holds the first island's
   `database_id`: step 4 replaces it. The file holds your account's database id, so never
   commit it.
3. **`-c wrangler.second.jsonc` on every `wrangler` command** for that island, from `apps/api`.
   A command without `-c` acts on the first island. Create its database:

   ```sh
   pnpm exec wrangler d1 create number-island-second -c wrangler.second.jsonc
   ```

4. **Put the new database's id in the file before anything else.** Replace the copied
   `database_id` in the top-level `d1_databases` entry of `wrangler.second.jsonc` with the id
   that `d1 create` just printed. Until you do, the second Worker would use the first family's
   database. Then:

   ```sh
   pnpm exec wrangler d1 migrations apply number-island-second --remote -c wrangler.second.jsonc
   pnpm exec wrangler deploy --env="" -c wrangler.second.jsonc
   ```

   The same goes for `secret put` and `triggers deploy`: always with `-c wrangler.second.jsonc`.

5. **The same checks.** Look at the DNS records for `second.example.com` before its deploy, as in
   step 5, and do the check from step 0 at `https://second.example.com` before that family runs
   the setup wizard.

The Free plan bounds how many islands one account holds. Its limits per account are 10 D1
databases ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/)), 5 cron triggers
and 100 Workers ([Workers limits](https://developers.cloudflare.com/workers/platform/limits/#account-plan-limits)).
Each island uses one of each, so the cron triggers run out first, at five islands.

## What a first deploy must verify

- The address serves the game (not only `/api/health`), and a deep link such as `/parent` opens
  the app.
- `GET /api/health` answers, and its `ai` flags match the keys you added.
- Setup, parent login and the parent PIN work within the plan's CPU limit.
- The parent cookie is set with `Secure` over HTTPS, and login works from a tablet.
- A tablet pairs with a code, syncs, keeps the game for offline play, and installs as an app.
- The schedule `17 3 * * *` is listed for the Worker (dashboard: **Workers & Pages** > your Worker >
  **Settings** > **Triggers**). If it is missing, see "If the schedule fails" in step 5.
- The cron trigger runs once a day and deletes AI cache entries older than 30 days.
- Before the deploy, only the record that blocked the custom domain (such as a parking record) was
  deleted from the address's exact name, and mail records were left as they were.
- A second island's Worker is bound to its own database: the `database_id` in its configuration
  file is the one its own `d1 create` printed, not the first island's.
- After a second deploy with a new migration, the family's data is still there.
- A backup file saved before the deploy restores after it.
- Before setup, the address shows the Access sign-in page to anyone else, `POST /api/setup`
  cannot be reached without it, and the Worker has no `workers.dev` or preview address.
- The deployed files carry the third-party licence notices ([`../LICENSES-ASSETS.md`](../LICENSES-ASSETS.md)):
  after `pnpm build`, `apps/web/dist/THIRD-PARTY-LICENSES.txt` exists, and in a private browser
  window (signed in through Access while it is on) `https://island.example.com/THIRD-PARTY-LICENSES.txt`
  shows the notices.
