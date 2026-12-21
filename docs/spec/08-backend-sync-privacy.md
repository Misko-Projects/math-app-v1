# 08: Backend, sync, auth, self-hosting and privacy

## 1. Shape

A single Hono app (`apps/api`) runs on Cloudflare Workers. It uses D1 via Drizzle and serves the built web app as static assets in production. Locally, `wrangler dev` runs it under Miniflare with local D1 storage. The API is optional for play. The client is offline-first and syncs when it can reach the API.

**Family addresses (Refs #219).** By default one family uses the deployment at any address, including on a LAN. Setting the non-secret Worker variable `FAMILY_ADDRESS_BASE` to a bare hostname such as `example.com` keeps that original family at the base. Each further family has one first-level address such as `rivers.example.com`. The name below the base is a unique lowercase DNS label of 1–63 ASCII letters, digits or internal hyphens. The names `www`, `api` and `admin` are reserved. The free-text family name stays independent. Each origin has its own browser storage, service worker and host-only cookie.

Setup still closes after the first family. Use additional families only as test fixtures until pairing codes and the other shared resources are isolated (Refs #220) and invited setup ships (Refs #221).

## 2. Routes (all under `/api`, JSON, Zod-validated with schemas in `packages/shared/src/api.ts`)

With a base configured, resolve the request URL's hostname once before route handlers. Match case-insensitively, ignore the port and disregard forwarded host headers. On an unknown, malformed, nested or unrelated host, **every API route** returns `403 unknown_family` with “No island at this address.” before validation, rate limits or writes. Only `POST /setup` at the empty base can bootstrap a deployment. The static app shell still loads. At a known address, login selects just that family's passphrase hash. The parent and device lookups require the same family before returning data, checking a PIN or recording any activity. A credential from another address gets the same `401 unauthorized` as an unknown credential.

One exception to whole-body validation: `POST /sync` is parsed with `syncRequestIngressSchema`. That is `syncRequestSchema` with each `events` entry left raw, and the array still capped at 500. Each raw entry is then validated on its own with `inboundEventEnvelopeSchema`, an invalid event is reported in the response's `rejected`, and the rest of the call goes ahead (§4, 02 §5.9 S1). `syncRequestSchema` stays strict and describes what a correct client sends.

| Method & path | Auth | Purpose |
|---|---|---|
| `GET /health` | none | `{ ok, version, contentVersion, ai: { feedback, vision, summary } }`. Includes `familyAddressing: true` only with a configured base. The `ai` flags show which features have keys configured (never the keys). Optional `aiModels` (02 F6) and `aiBudget: { monthlyUsd, left }` (02 F8: the monthly cap and whether any is left, never the amount spent). |
| `POST /setup` | none (only while no family exists) | Create the family, parent passphrase and PIN. Returns a parent session cookie and the first device's token. |
| `POST /auth/login` | none | Parent passphrase → session cookie (`HttpOnly; SameSite=Strict; Max-Age=43200`, plus `Secure` **if and only if the request arrived over HTTPS**, so login works over `pnpm dev:lan` HTTP on the tablet). Rate-limited to 5 attempts per 15 min per IP. |
| `POST /auth/logout` | parent | Revoke the session. |
| `POST /auth/pin` | device | Verify the parent PIN for the in-app parent gate → short-lived parent session (10 min). |
| `POST /devices/pair/start` | parent | `{ code (6 digits), expiresAt (+10 min) }` |
| `POST /devices/pair/complete` | none + code | `{ deviceId, deviceToken, familyId }`. Code is single-use; 5 tries max. |
| `GET /devices` · `DELETE /devices/:id` | parent | List / revoke devices |
| `POST /sync` | device (Bearer) | Push/pull events, settings and profiles (§4) |
| `POST /ai/feedback` | device | 07 §2. Calls a provider only while both the parent's consent (`POST /ai/consent`) and the synced `ai.feedback` switch are on. |
| `POST /ai/consent` | parent | Body `{ feedback, parentSummary, avatarPhoto }` (booleans): the parent's AI consent. It is kept on the server only and is not a settings document, so devices neither push nor pull it. Added in AI1 (#21); see 02 F7. |
| `POST /ai/avatar-from-photo` | parent | 07 §4 |
| `POST /ai/parent-summary` | parent | 07 §5 |
| `GET /export` · `POST /import` | parent | Full family backup (JSON) and restore |
| `DELETE /children/:id` | parent | Purge a child's profile and all their events everywhere (tombstone event propagated to devices) |

Errors use `{ error: { code, message } }` with stable `code` strings. Never return stack traces.

## 3. Auth model

- **Parent:** passphrase (≥ 10 chars) hashed with PBKDF2-SHA-256 via WebCrypto (iterations configurable up to a **maximum of 100k**, which is the workerd WebCrypto cap; default 100k). The Workers Free plan's CPU limit may require lowering it or using Workers Paid at deploy time; document this in DEPLOY.md. There is also a 4–6 digit **parent PIN** for quick in-app gating (hashed the same way, rate-limited).
- **Devices:** each paired device holds a random 32-byte `deviceToken` (stored hashed server-side; held in IndexedDB client-side) scoped to the family. Children never log in. The picture password is a **local** convenience lock (salted hash in Dexie), not a security boundary.
- **Same origin** for app and API (Vite proxy locally, a single Worker in prod), so cookies are first-party.
- **CSRF:** `SameSite=Strict` cookies plus require `Content-Type: application/json` on mutating routes.
- **Implementation notes (S01):**
  - The parent session cookie is `ni_parent` (`Path=/api`). Its value is 32 random bytes, and only its SHA-256 is stored (`parent_sessions.id_hash`). Device tokens are stored as SHA-256 (`devices.token_hash`). Pair codes are stored as SHA-256 (`pair_codes.code_hash`).
  - Passphrase and PIN hashes are self-describing (`pbkdf2-sha256$<iterations>$<salt>$<hash>`, 16-byte salt), so `PBKDF2_ITERATIONS` can change without invalidating stored hashes.
  - Every `POST` and `DELETE` requires `Content-Type: application/json`, even with an empty body. Otherwise the answer is `415 unsupported_media_type`.
  - Rate limits are fixed windows kept in D1 (`rate_limits`, keyed by a SHA-256 of the subject, so IPs are never stored):
    - login: 5 per 15 min per IP; a successful login clears that IP's count;
    - PIN: 5 per 15 min per device;
    - pairing: 10 per 15 min per IP, on top of each code's 5 tries (a wrong code counts against every live code, a success against none, decided in the same transaction as the claim);
    - setup: 10 per 15 min per IP;
    - AI feedback (`POST /ai/feedback`): 60 per 15 min and 400 per 24 h per device (`AI_FEEDBACK_DEVICE_LIMITS` in `apps/api/src/lib/rate-limit.ts`, #35). Only a call that would reach a provider counts: a cache hit, or a family with feedback off, is not counted and is not limited. The limit is checked before the budget reservation, so a limited call spends nothing, and the tablet plays its deterministic line (07 §2). Without it, one paired device could spend the family's monthly AI budget in a loop. With it, one device can still use the whole monthly budget over several days; the family's monthly budget (`AI_MONTHLY_BUDGET_USD`) bounds the total, and a share of the budget per device would need spend recorded per device.
    A limited request gets `429 rate_limited` with `Retry-After`.
  - The client IP is `CF-Connecting-IP`. When that peer is loopback (the Vite dev proxy), the API uses the last `X-Forwarded-For` hop instead, and treats `X-Forwarded-Proto: https` as HTTPS for the `Secure` flag (`pnpm dev:https`). The proxy sets `xfwd` and drops a client's own `CF-Connecting-IP` (`apps/web/dev-proxy.ts`), because `wrangler dev` passes that header through unchanged. `pnpm preview:lan` runs `wrangler dev` on the home network with no proxy in front, so no header names the real peer there: it sets the var `CLIENT_ADDRESS=shared`, under which every client is one rate-limit subject and no forwarded header is trusted (#35). On Cloudflare, `CF-Connecting-IP` is set by Cloudflare.
  - A device may not push events with `deviceId` equal to the family id (the server's pseudo-device, 02 §5.9 S2). Those are rejected as `forbidden`, except tombstone relays. Other device ids are accepted, because a re-paired device or a restored local log legitimately relays events recorded under an earlier device id.
  - Each pushed event's `type` plus `contentVersion` may take at most 1,024 UTF-8 bytes. A larger envelope is rejected per event as `payload_too_large`, because D1 would otherwise fail the whole batch on an oversized row.
  - A child counts as deleted exactly when the family's log holds its tombstone. Every write of events, settings and profiles re-checks that inside its own SQL statement, so a sync racing a parent's delete cannot bring the child back. Ids are compared case-insensitively, because the shared UUID grammar accepts either case.
  - `POST /import` is all or nothing:
    - tombstones must be server-authored (`childId: null`, `deviceId` = the backup's family id);
    - an event id already stored as a different event (another family, another type, or a tombstone for another child) is a `409 conflict`, and so are two different events under one id in the file (compared as canonical JSON). The stored-event check also runs inside the write transaction, so a conflict that lands concurrently rolls the whole import back;
    - the events, the purges of the children the backup tombstones, and the settings and profiles commit in one transaction. A purge applies only while that child's tombstone is stored.
  - Error codes map to stable statuses: `validation_failed`/`bad_request`/`pair_code_invalid` 400, `unauthorized`/`invalid_credentials`/`invalid_pin`/`device_revoked` 401, `forbidden`/`unknown_family` 403, `not_found` 404, `conflict`/`setup_closed` 409, `pair_code_expired` 410, `payload_too_large` 413, `unsupported_media_type` 415, `rate_limited` 429, `internal` 500.

## 4. Sync protocol

```
POST /api/sync
→ { cursor: string|null,
    events: EventEnvelope[] (≤ 500 per call; client loops),
    settings: { key, value, updatedAt }[],
    profiles: ChildProfile[] (with updatedAt) }
← { accepted: EventId[],                 // includes duplicates already present (and a deleted child's events, not stored)
    rejected: SyncRejection[],            // pushed events refused permanently, per event, ordered by index (02 §5.9 S1)
    clamped: { id, ts, clientTs? }[],     // stored time of accepted events stored with another ts/clientTs than pushed (02 §5.9 S3)
    events: EventEnvelope[],              // events since cursor from OTHER devices, ≤ 1000, ordered by server seq
    cursor: string,                       // opaque (server sequence)
    more: boolean,
    settings: (server LWW result), profiles: (server LWW result) }
```

- Server table `events` keeps a monotonically increasing `seq` (INTEGER PRIMARY KEY AUTOINCREMENT) plus a unique `id`. `INSERT OR IGNORE` makes pushes idempotent. Pull returns `seq > cursor`.
- The server validates every **envelope** strictly and the **payloads of known event types** strictly with the shared Zod schemas (unknown payload fields are stripped). Events of **unknown types** are accepted and stored opaquely, then relayed to other devices unchanged, for forward compatibility (02 §4.2). It rejects an unknown `familyId`, caps payload size (8 KB per event) and stamps `receivedAt`. Each pushed event is validated on its own: a refused event is listed in `rejected` with a stable code, and the rest of the call succeeds (02 §5.9 S1). It does **not** recompute projections; clients fold.
- Clients sync on app start, after each request completes, on wind-down, and every 60 s while online (with backoff on error). Sync never blocks gameplay.
- Device clocks may be wrong. Folds order by `ts` then `id`. Bounded skew: if `ts` is more than 24 h in the future, the server clamps it to `receivedAt` (stored as `ts`, original kept in the optional envelope field `clientTs`, 02 §4.2). The push response lists each clamped event's stored `ts` and `clientTs` in `clamped`, because the pull never returns a device its own events. The device replaces its local copy's times with them and rebuilds its projections, so it folds the same copy as every other device (02 §5.9 S3).
- Tombstones: a `child.deleted` event (envelope `childId: null`, `deviceId: familyId`, payload `{ childId }`) makes clients purge that child's local events and profile. The server deletes that child's stored events and keeps the tombstone. New tombstones are created only by `DELETE /children/:id`. `POST /import` replays and applies those in a backup, and `/sync` acknowledges a pushed `child.deleted` only when the server already holds a `child.deleted` event with the same id in that family, rejecting any other as `forbidden`. Events, settings and profiles pushed later for a deleted child are acknowledged but not stored (02 §5.9 S1, S2).

## 5. D1 schema (Drizzle; migrations in `apps/api/src/db/migrations`)

```
families(id, name, address_name UNIQUE NOT NULL DEFAULT '', created_at, setup_complete)
parent_credentials(family_id, passphrase_hash, pin_hash, updated_at)
parent_sessions(id_hash, family_id, expires_at, created_at)
devices(id, family_id, name, token_hash, created_at, last_seen_at, revoked_at)
pair_codes(code_hash, family_id, expires_at, attempts)
events(seq PK autoinc, id UNIQUE, family_id, child_id, device_id, ts, client_ts, type, payload_json, content_version, received_at)
  index (family_id, seq), (family_id, child_id, ts)
settings(family_id, key, value_json, updated_at)  PK(family_id, key)
profiles(id, family_id, data_json NULL, updated_at, deleted_at)   -- a deleted child keeps a purged row: data_json NULL, deleted_at set
ai_usage(family_id, day, feature, calls, input_units, output_units, est_cost_micros)  PK(family_id, day, feature)
ai_cache(key_hash PK, feature, value_json, created_at)   -- text results only; no images
rate_limits(bucket, key, window_start, count)  PK(bucket, key)   -- key = SHA-256 of the subject (§3)
```

`0001_family_address` adds the label in place. The empty string represents the base for both existing rows and first setup. The unique index permits only one base row. D1 checks the grammar in §1 on all other rows, so case variants cannot be stored.

S01 added `events.client_ts` (the device's original `ts` when the server clamped it, §4), the nullable `profiles.data_json`, and `rate_limits`. `pnpm dev`, `pnpm preview:full` and `pnpm preview:lan` apply pending migrations to the local D1 database before starting `wrangler dev`, so a fresh clone needs no manual step. `pnpm preview:lan` then refuses to start while the local database has no family (`apps/api/scripts/lan-ready.mjs`), so first setup happens on the computer and not from another device on the network (#35). `pnpm db:reset` recreates the local database, and `pnpm db:seed` adds a demo family (dev-only passphrase `island-dev-passphrase`, PIN `1234`). `pnpm --filter @number-island/api db:generate` writes a new migration after a schema change (`apps/api/src/db/schema.ts`).

## 6. Secrets and configuration

**Two addresses on one machine.** Run `pnpm exec vitest run --project api apps/api/test/family-address.test.ts` from the repo root. Its Workers-pool fixture sets `FAMILY_ADDRESS_BASE=localhost`, inserts two families in local D1 and calls the Worker at `http://rivers.localhost:8787` and `http://lake.localhost:8787` with separate passphrases, PINs, cookies and devices. No DNS edits or secrets are needed.

For a browser smoke test, use an isolated local database and the built app. From the repo root run the commands below, open `http://localhost:8787` in Chrome and complete first setup with test data. Opening `http://rivers.localhost:8787/api/health` shows the unclaimed-address response. The API tests above populate both named addresses only in their own database.

```sh
pnpm build
pnpm --filter @number-island/api exec wrangler d1 migrations apply DB --local --env preview --persist-to .wrangler/address-test
pnpm --filter @number-island/api exec wrangler dev --ip 127.0.0.1 --port 8787 --env preview --persist-to .wrangler/address-test --var FAMILY_ADDRESS_BASE:localhost
```

- **Single user-owned secrets file outside the repo:** `~/.config/math-app-v1/secrets.env` (mode 600), with keys `OPENAI_API_KEY` (feedback, summaries), `ANTHROPIC_API_KEY` (photo → avatar) and `GEMINI_API_KEY` (build-time narration only; never read by the API Worker). Its path can be overridden with `MATH_APP_SECRETS`.
- `pnpm secrets:link` writes `apps/api/.dev.vars` (gitignored) from that file so `wrangler dev` sees the keys. Build tools (`tools/narration`) read the same file. Worktrees run `pnpm secrets:link` after install.
- Production (later): `wrangler secret put OPENAI_API_KEY` and `ANTHROPIC_API_KEY`. The Worker never needs `GEMINI_API_KEY`.
- No secret is ever sent to the client, logged, committed, or included in error messages. CI runs with no secrets, so all AI paths must have mocks and deterministic fallbacks, and tests must not call providers.
- `apps/api/wrangler.jsonc` defines `vars`: `AI_MONTHLY_BUDGET_USD` (default 10), `AI_FEEDBACK_MODEL`, `AI_SUMMARY_MODEL`, `AI_VISION_MODEL` (07 §1), `PBKDF2_ITERATIONS`.

## 7. Self-hosting docs (deliverables)

- `README.md`: what it is, screenshots, quick start (clone, `pnpm i`, secrets file, `pnpm secrets:link`, `pnpm dev`, open on the tablet via `pnpm dev:lan`).
- `docs/SELF-HOSTING.md`: LAN play, installing the PWA on Android tablets, Amazon Kids profile notes, backups.
- `docs/DEPLOY.md` (prepared, not executed in v1): Cloudflare D1 create/migrate, secrets, deploy, custom domain, Workers plan notes.
- `docs/PRIVACY.md`: data inventory, AI data flows, retention, deletion; plus the operator note: "If you host this for children outside your own family, you become an operator under COPPA and similar laws."
- `LICENSE` (MIT) and `LICENSES-ASSETS.md` (fonts OFL, any CC0 audio/art, Achieve the Core CC0/CC BY attributions).

## 8. Privacy by design

- **Data inventory:** child first name (or nickname), birth year, grade, avatar attributes, gameplay events. **No** email, photos, voice or location for children. The parent passphrase is hashed.
- **AI data minimisation:** AI requests carry no names, ids or birth dates. They carry only an age band (`5-6`, `7-8`, …), skill/item data, the child's response and the misconception ids (07 §8). Photos for avatar mapping go to the vision provider in memory and are **never stored** on the server or device. Only the resulting attribute ids are kept.
- **No third-party scripts, fonts, analytics or crash reporters.** Errors are logged locally (the parent area shows a diagnostics page with recent errors and a "copy" button).
- **Retention:** events are kept until the parent deletes a child or the family. `ai_cache` entries are deleted after 30 days. Parent sessions expire. Pairing codes expire after 10 min.
- **Children's controls:** none that touch privacy. All AI and sharing settings are parent-only.

## 9. Testing (API)

- `@cloudflare/vitest-pool-workers` integration tests for every route: auth, rate limits, pairing, sync idempotency, cursor paging, clock-skew clamping, tombstones, export/import round trip.
- A contract test asserts that every route's request/response matches the `shared` Zod schemas. For `/sync`, requests built with `syncRequestSchema` must succeed, and the server parses them with `syncRequestIngressSchema` plus per-event validation (§2).
- AI routes are tested against **mock providers** (07 §9). There are no network calls in CI.
