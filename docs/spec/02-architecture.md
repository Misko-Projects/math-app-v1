# 02: Architecture and shared contracts

## 1. Stack (pinned majors; use the latest minor at scaffold time)

| Concern | Choice |
|---|---|
| Runtime / package manager | Node 24 LTS, **pnpm 10** workspaces |
| Language | TypeScript 5.x, `strict: true`, `noUncheckedIndexedAccess: true` |
| Web app | React 19, Vite (current major), React Router 7 (library mode), **Tailwind CSS v4** plus CSS variables for design tokens |
| State | Zustand for ephemeral UI state; **Dexie 4** (`useLiveQuery`) for persisted state |
| Animation | **Motion** (`motion/react`) for DOM/SVG; **PixiJS v8**, lazy-loaded, only for particle-heavy mini-games and celebrations |
| Drag/tap interactions | A shared pointer-events primitive in `packages/ui` (`useDragToTarget`, `useTapToPlace`); no DnD library |
| PWA | `vite-plugin-pwa` (Workbox `injectManifest`); app shell, content and the narration manifest precached; narration clips warmed into their own cache after launch (§6) |
| API | **Hono** on **Cloudflare Workers**, **D1** with **Drizzle ORM**; local via `wrangler dev` (Miniflare, local D1) |
| Validation | **Zod 4** for content schemas, API DTOs and stored settings |
| Unit tests | **Vitest** (+ `@cloudflare/vitest-pool-workers` for the API), **fast-check** for property tests |
| Component dev | **Storybook** (React + Vite) for widgets, avatar and art kit |
| E2E | **Playwright**: Chromium desktop plus an Android-tablet emulation (`Galaxy Tab S9` / custom 1280×800 @2x, touch) |
| Lint/format | **Biome** (lint + format) |
| CI | GitHub Actions: required jobs `verify`, `e2e`, `bundle-size`; non-required `visual` and `nightly` (09 §2) |
| Fonts | Self-hosted via `@fontsource`: **Andika** (body; designed for early readers) and **Baloo 2** (display). Both SIL OFL. |

Nothing loads from a CDN at runtime. No third-party analytics, ads or tracking SDKs, ever.

## 2. Repository layout

```
apps/
  web/                  React PWA: child game + parent area
    src/app/            routes, providers, layout, session lifecycle
    src/island/         island hub, map, building, residents, festivals
    src/workshops/<id>/ one folder per workshop (module contract §5.6)
    src/parent/         parent gate, dashboard, settings, setup wizard
    src/data/           Dexie db, repositories, sync client, event folding
    src/audio/          AudioManager wiring, narration lookup
    src/sw.ts           service worker
  api/                  Hono Worker: auth, pairing, sync, AI proxy, static assets in prod
    src/routes/  src/db/ (drizzle schema + migrations)  src/ai/ (providers)  wrangler.jsonc
packages/
  shared/               ALL cross-package types + Zod schemas: ids, events, content types (Skill, ItemTemplate,
                        ItemFormat, WidgetConfig, AnswerSpec, ResponseValue…), GameData, settings, API DTOs,
                        numberClips (narration number composition)
  content/              YAML sources + compiler → dist/*.json (skills, templates, narration, graph, game…)
    src/compile/  skills/<strand>.yaml  templates/<strand>.yaml  misconceptions/*.yaml  narration/*.yaml  game/*.yaml
  engine/               pure TS, no DOM, no React: rng, generators, checking, learner model,
                        scheduler, placement, session planner, island economy rules
                        (two entries: /shell for the app's initial JS, the full entry lazily; §6a)
  ui/                   design tokens, primitives, math widgets, avatar renderer, art kit (SVG), sfx
tools/
  narration/            extract narration lines → render (07 §3) → apps/web/public/audio/ + manifest.json
  content-check/        `pnpm content:build` (compile + template-stats.json, 03 §9.1) and the engine-dependent content validators V13–V15, V22, V25 (03 §9.2)
  content-draft/        (optional) LLM-assisted drafting helpers with human review
e2e/                    Playwright specs + fixtures
docs/                   research/, spec/, build/
```

Dependency direction (enforced with Biome `noRestrictedImports` or a lint script): `shared` ← `content` ← `engine` ← `ui` ← `web`; `shared`, `engine` ← `api`; `shared`, `content`, `engine` ← `tools/*`; `shared`, `engine` ← `e2e` (a spec regenerates an item from the template and seed on screen, so it knows the answer it enters in the real widget; #26). (`content` imports only `shared`; `engine` reads compiled content data through `shared` types and never imports content's compiler.) `shared`, `content` and `engine` must never import React, Dexie or browser globals. The engine also runs in the API (for server-side validation) and in tests.

## 3. Runtime topology

**Local (v1 target):**
- `pnpm dev` starts Vite (`:5173`) and `wrangler dev` (`:8787`). Vite proxies `/api/*` → `:8787`, so the browser sees one origin.
- `pnpm dev:lan` binds to `0.0.0.0` so a tablet on the home Wi-Fi can open `http://<laptop-ip>:5173`. Service workers need a secure context: document both `chrome://flags/#unsafely-treat-insecure-origin-as-secure` for LAN testing and the `pnpm dev:https` option (self-signed via `@vitejs/plugin-basic-ssl`).
- `pnpm preview:full` builds the web app and serves it **from the Worker** (`wrangler dev` with static assets) to rehearse the production topology.

**Later (deploy):** one Worker serves static assets plus `/api`, D1 is bound, secrets come from `wrangler secret`. Same origin, so there are no third-party cookie issues.

**Offline:** the app is fully playable with no API: content, audio (once warmed, §6) and engine are local, and progress goes into Dexie. Sync, AI feedback, photo-to-avatar and parent summaries need the API. Each degrades gracefully (§08, §07).

## 4. Data model: one family event log

All durable state that kids create is an **append-only event log**. Projections (skill states, island, inventory, collection) are pure folds over it. Sync is a set union of events, so it never conflicts. Mutable *settings* are the only exception: small documents resolved last-writer-wins by `updatedAt`.

### 4.1 Ids

- `EventId`: UUIDv7 (time-ordered; `uuidv7` package).
- `ChildId`, `DeviceId`, `FamilyId`: UUIDv7.
- `SkillId`: `^[A-Z]{2,4}\.\d{2}$` (e.g. `CPS.03`); never reused.
- `TemplateId`: `${SkillId}.t${n}` (e.g. `CPS.03.t2`).
- `MisconceptionId`: `MC.kebab-case`.
- `StrategyId`: `strategy.kebab-case` (`^strategy\.[a-z0-9]+(-[a-z0-9]+)*$`, e.g. `strategy.made-ten`): a desirable strategy that `detectStrategies` praises (§5.2, 03 §5.7). It is never a `MisconceptionId`. v1 has three, `STRATEGY_IDS`: `strategy.counted-on`, `strategy.made-ten`, `strategy.used-doubles`.
- `WorkshopId`, `MaterialId`, `BuildingId`, `ResidentId`, `DecorId`: kebab-case strings defined in content/game data.

### 4.2 Event envelope (`packages/shared/src/events.ts`)

```ts
export interface EventEnvelope<T extends EventType = EventType> {
  id: EventId;            // uuidv7
  familyId: FamilyId;
  childId: ChildId | null; // null for family-level events (island shared actions by parent, settings)
  deviceId: DeviceId;
  ts: number;             // ms epoch, device clock (server may clamp, 08 §4)
  clientTs?: number;      // set by the server only when it clamped ts; original device time
  type: T;
  v: 1;                   // payload schema version
  payload: EventPayloads[T];
  contentVersion: string; // packages/content build hash
}

export type EventType =
  | 'session.started' | 'session.ended'
  | 'attempt'                    // one response to one item (see AttemptPayload)
  | 'hint.used'
  | 'lesson.step'                // worked/faded example progress
  | 'placement.probe'            // placement answers (also emit 'attempt')
  | 'placement.completed'        // initial or per-strand placement finished (posterior persisted)
  | 'skill.override'             // parent marks mastered / reset (audited)
  | 'placement.reset'            // parent starts the child's placement again (#23 slice 5)
  | 'request.accepted' | 'request.completed'
  | 'material.produced' | 'material.spent'
  | 'building.placed' | 'building.upgraded' | 'decor.placed' | 'decor.moved' | 'decor.removed'
  | 'island.named' | 'road.extended'
  | 'resident.arrived' | 'collection.unlocked'
  | 'festival.started' | 'festival.completed' | 'festival.item'
  | 'gift.left' | 'gift.opened'
  | 'milestone.defined' | 'milestone.reached' | 'milestone.removed'
  | 'goal.progress'
  | 'avatar.updated'
  | 'avatar.suggestion'          // a look from a photo, waiting for the child (#24, F10)
  | 'ai.feedback.shown'          // the AI line text itself stays in the local aiLog
  | 'child.deleted';             // tombstone (08 §4)

// Payload shapes for every type are in §5.8 (EventPayloads).

export interface AttemptPayload {
  sessionId: string;
  skillId: SkillId;
  templateId: TemplateId;
  seed: number;
  params: Record<string, number | string | boolean>;
  format: ItemFormat;
  tier: 'concrete' | 'pictorial' | 'abstract';
  representation: Representation; // template's representation (explicit or the format default); 04 §3 counts these
  response: ResponseValue;        // see §5.2
  correct: boolean;
  partialCredit: number;          // 0..1, written by the TaskRunner: 1 correct, 0.5 correct with hints, 0 wrong
  latencyMs: number;              // from item ready (prompt narration finished) to submit (same definition as 03 §3.1)
  hintsUsed: number;
  attemptNo: number;              // 1 = first try on this item
  misconceptionIds: MisconceptionId[]; // checkResponse matches ∪ detectProcessMisconceptions
  context: 'lesson' | 'practice' | 'review' | 'warmup' | 'placement' | 'challenge' | 'transfer-probe';
  workshopId: WorkshopId | null;
}
```

Payload schemas live next to the types as Zod schemas (`eventSchemas[type]`, §5.8). **Forward compatibility:** readers (client folds and the server) must ignore unknown event types and unknown payload fields. The server validates the **envelope** strictly and the **payloads of known types** strictly (unknown fields are stripped); events of unknown types are stored opaquely (payload ≤ 8 KB) and relayed to other devices unchanged (08 §4).

### 4.3 Projections (folds), all in `packages/engine`

- `foldSkillStates(events, graph, now) → Map<SkillId, SkillState>` (04 §2)
- `foldIsland(events, gameData) → IslandState` (buildings, decor positions (LWW by ts then id), residents, road, projects, festival state)
- `foldInventory(events) → InventoryState`: family-wide Storehouse. **Buildings are never un-built**: in fold order (`ts`, then `id`) a `building.placed` applies unless its plots are already built on (see "Island" below), a standing building is never removed, and `building.upgraded` only raises a level. The inventory projection clamps each material at 0, so a concurrent sibling spend can at worst make a build "free", never negative or reverted.
- `foldCollection(events, gameData) → CollectionState`; `foldGoals(events, settings) → WeeklyGoalState`

All projection types are defined in §5.8.

Folds must be **deterministic, order-independent given the same set** (sort by `ts`, then `id`) and incrementally updatable (`applyEvent(state, e)`). The client caches projections in Dexie and rebuilds from scratch when `contentVersion` or the engine fold version changes.

**Learner fold as implemented (E02, 2026-11-18).** No `packages/shared` type changes. `foldSkillStates(events, graph, now, opts?)` takes an optional `opts: { childId?, isK?, params? }`: the family log holds every child's events, so `childId` names the child (it may be omitted only when the events hold one child), and `isK` selects the K columns of 04 (expected latency and fluency × 1.5). Transitions are event-driven, so `now` does not change the fold; statuses at `now` come from `LearnerModel.status`. The engine also exports `foldLearnerState(events, graph, opts) → LearnerState` (what the planner reads), `applyLearnerEvent(model, state, e)` (the incremental step), `buildSkillGraph(...)` (builds the §5.8 `SkillGraph` from `skills.json`, `templates.json`, `graph.json` and `template-stats.json`), and `createEloFireModel(graph, { childId, isK })` (the `LearnerModel`, bound to one graph and child, because `apply` receives neither). Events the learner fold reads: `attempt`, `placement.probe`, `placement.completed`, `skill.override`, `session.started`, and a `child.deleted` for the child. A tombstone is permanent: the child's projection stays empty whatever the timestamps of its other events. Child ids are compared case-insensitively (08 §4). **Event time:** folds order and time events by `ts`, which the server bounds (08 §4). `clientTs` is never used for ordering, because a device can set it. Every fold keeps each event id once, preferring the server's clamped copy (the one with `clientTs`). The incremental step applies each id once, as the client store keyed by id guarantees. When the client replaces a stored event with a copy whose `ts` differs, it rebuilds the projections. ~~Known gap: the sync response never returned a clamped copy to its originating device.~~ Resolved by D01 (§5.9 S3): the pull never returns a device its own events, so the push response echoes the stored time of every event the server stored with another `ts` or `clientTs` than pushed (`SyncResponse.clamped`, §5.9 S3). The origin device replaces its local copy's `ts` and `clientTs` with it, and then folds the same copy every other device pulls.

**Grade-prior placement (Refs #26, 2026-11-25).** No payload changes; one fold rule: a `placement.completed` with `items: 0` (a prior) assumes only skills the child's events never touched (no skill state yet), so a copy another device wrote offline never undoes an attempt, a failed week-one verification or a reset. Until the placement adventure exists, the app writes one zero-probe initial `placement.completed` per child and grade: the engine's `gradePriorPlacement({ graph, child, state, placementId })`, which is `startPlacement` (strand null) stopped before any probe, so its posterior is the 04 §5 grade prior (`items: 0`, reason `'budget'`: a budget of no items). Skills the child has attempts on are left out of its posterior and assumed list. Its `placementId` is `grade-prior:<grade>` with a `+` when the child works above grade (`grade-prior:2+`). The app (`apps/web/src/data/gradePlacement.ts`) writes it when profiles are saved and before each island plan, whenever the child's latest `grade-prior:` placement (fold order) is not for the profile's current grade: a new child, an existing child on their next visit, and a child whose grade or "working above grade" changed on any device. After a changed grade, untried skills get the new prior and newly assumed skills are seeded; skills already practiced or assumed keep their state (04 §5 week-one verification demotes a wrong assumption), and skills with attempts keep theirs. Two devices may both write the same placement while offline: the fold applies the same posterior twice, and the second copy assumes nothing (each of its skills already has a state), so the devices converge, also when the child practised or failed a verification in between. A measured initial placement written later supersedes the prior's posterior in the fold.

**The placement adventure beside the grade prior (Refs #26 slice 26a, 2026-12-02).** No payload changes. The adventure's `placementId` is `adventure:<childId>` (lower case; never the `grade-prior:` prefix): one initial placement per child and per placement reset (`adventure:<childId>:<resetId>` after a `placement.reset`, see "Start placement again" below), so two tablets that both start it start the same one. Which placement events a fold of a child's learner state counts is decided in one function, `countedLearnerEvents` (`apps/web/src/data/placementEvents.ts`), and every fold of learner state in the app goes through it: the skills projection's full fold, its incremental path, and the adventure's start and resume.
- *One measured placement.* Only the first measured initial `placement.completed` in fold order counts; a second one (two offline tablets that each completed) is left out, so posteriors are never mixed, and the probes of the placement it completed leave the learner fold (a probe another tablet wrote later would otherwise mark the finished placement in progress again).
- *Projection.* Until the child has a measured initial `placement.completed` (strand null, `items` > 0, not `grade-prior:`), the grade prior counts as above. Once one exists, every `grade-prior:` event of the child is left out, in whichever order the events were written or synced (a prior synced in later, or written earlier and arriving late, changes nothing): the measured posterior and its `assumed` list are the child's starting level, and skills the prior had assumed are no longer assumed unless the measured placement assumed them. A `placement.completed`, and any `placement.probe` for a child whose log holds a measured completion, refolds the child's skills row from the log in the same transaction that writes it (`reconcile`), so the cache always equals a full fold (tested over several arrival orders) and no reader sees a half state; the projection version moved to 4, so every cache refolds once.
- *Writing the prior.* `ensureGradePlacement` writes nothing once a measured initial placement exists: the prior is frozen. A parent's later grade change still changes everything else it changes (kindergarten mode, labels, the planner's grade); only the starting level stays what the adventure found. "Start placement again" (#23 slice 5) restarts it.
- *Start placement again (#23 slice 5, 2026-12-06).* `placement.reset { resetId }`, the child on the envelope, written once by a confirmed parent action (Settings). The child's newest reset in fold order (`ts`, then id) is a cut line, decided in `sinceReset` (`placementEvents.ts`) and nowhere else: every event of that child at or before it leaves the learner fold (`attempt`, `session.started`, `placement.probe`, `placement.completed` of the adventure, of strand checks and of the grade prior), except `skill.override`, which the parent wrote as a statement and which keeps its place in fold order (a skill marked as learned is on the practiced track, so the new placement leaves it). Every rule above then runs on what is left, so the child is where a new child of that grade is: `ensureGradePlacement` reads the cut and writes a new prior; the adventure's id is `adventure:<childId>:<resetId>` and a strand check's is `strand:<childId>:<resetId>:<STRAND>`, so "only the first counts" and "a strand check pays once" hold per reset. A probe or completion written after the cut under an adventure or strand id of an earlier reset (a tablet that kept the old screen open) is out of the cut too: it can neither resume nor finish the new adventure. The device note that the invitation was shown today names its adventure id, so a reset's adventure is invited the same day. A strand check completed before the cut but never shelled is still recovered from the whole log (the goals fold never sees the cut), and the island runs that recovery for a child with a reset even before the new adventure ends (`strandStep`; no strand work is offered then). `hasMeasuredPlacement` and `measuredPlacementAt` (the planner's week-one check) read the cut. A child with a pending reset is offered the adventure the next time it plays, even with `skipPlacement`, and is never a newcomer again (no naming, no first build, no cargo floor). The skills projection refolds a child's row whole when a reset comes in, and on any probe for a child whose log holds a reset; an event from before the cut that arrives later sorts before the row's last event and refolds it too. Other children's events, and the island, inventory, collection and goals folds never see the cut: badges, residents, milestones, festivals, shells and gifts stay. Unlock facts (buildings, residents, milestone triggers, the parent's Gifts page count) read, per child, the highest of the cut picture and the picture of each earlier placement epoch, frozen at the reset that ended it (the log up to the first reset, then from each reset to the next: `earlierEpochs`, so a later answer never takes back what an earlier placement reached; `countedLearnerEvents(…, 'ever')`, `DataStore.everSkillStates`, `loadFamilyLearners`), so nothing earned locks again, by any number of resets; a mastery card shows only for a skill with no badge older than its `masteredAt`. Two resets: the newest wins. An older build stores and relays the event and ignores it: it plans from the old picture until it updates, and its attempts written after the reset are real answers that count in the new picture (its placement probes under the old id do not, as above). A log without a reset folds exactly as before.
- *The adventure's own start.* The adventure starts and resumes from the child's log without any `grade-prior:` event, because a skill the prior assumed is on the practiced track and the runner never probes those.
- *One probe, one transaction.* `DataStore.appendBatch(events, { childId })` writes several events of one child in one Dexie transaction (all or none; listeners after the commit). A probe writes its `attempt` (context `placement`, `workshopId` null, `hintsUsed` 0, `attemptNo` 1, `partialCredit` 1 or 0, a skip as `{ kind: 'skip' }`) and its `placement.probe`; the probe that stops the placement also writes the `placement.completed` (`completePlacement`). A second submission of the same probe is refused by the engine's seed check before anything is written, and an answer to a box the log already holds (another tab or paired tablet) is refused inside the write's own transaction (`appendBatch`'s `guard`, which also gets the one timestamp every event of the batch carries); the screen then rebuilds the run.
- *Mini-sessions are local days.* The run is never stored: it is rebuilt with `resumePlacement` from the log (`replayEvents`), given one `session.started` at the start of each local calendar day (the device's time zone) that has a session or a probe (a day whose first event is a probe, as when an app session ran past midnight, gets a start for the replay just before it), and each probe seed once (the first in fold order: after an offline fork the run may take later boxes from either tablet, each one the child's real answer; following one tablet's history exactly would need each probe to name its predecessor, a recorded follow-up). So one mini-session is one day for every grade; Home, a closed tab or a wind-down the same day continue the same mini-session; an answer whose batch is written on a later day than the one the open run was rebuilt on is not written (the runner's `dayOf` check, inside the transaction, on the batch's timestamp): the screen rebuilds the run, which opens the new day's mini-session (also before today's first event reaches the log), and the same box comes back. The first box of each mini-session says "Not learned it yet? Tap the little plant." after its whole telling (a story's lines included), and on every box the same line follows the prompt each time the child hears it again from the bubble, so a child can hear what the sprout key is for from any box without tapping it. Before writing, the runner refuses a probe the log already holds (another paired tablet answered the same open box) and the screen rebuilds the run. A frustration stop is not in the probe events (the engine follow-up is recorded), so the device notes its day in `localStorage` (`ni.placement.rested.<child>`) as soon as the stopping answer is written, before the beat; the next day's first session ends it anyway.
- *Who is offered it.* A child whose log has no measured initial placement: the invitation shows at the first entry of a local day (device note `ni.placement.invite.<child>`) until the first probe is answered; from then on the adventure comes before the island on each day until it stops; Home always leaves to the island. `ChildProfile.skipPlacement` (below) turns it off.

**The first run as one journey (Refs #26 slice 26b, 2026-12-03).** No payload changes. One pure function decides a child's next first-run step, `firstRunStep` (`apps/web/src/island/firstRun.ts`): `guide` (no `guide`), `character` (no `avatarMade`), then nothing more for a `skipPlacement` profile, then `name`, `boxes`, `build` or `none`; `ChildHomePage` asks it and nothing else decides the step.
- *Newcomer.* A child whose first attempt in fold order has `context: 'placement'`, or who has none. Only a newcomer gets `name` (the island has no name and the game data offers names) and `build`; a child with earlier attempts gets the adventure and its boxes' materials only. Home on a first-run step leaves to the island for that visit; the next visit picks up at the same step from the log.
- *The island's name.* Unchanged events (`island.named`, `nameIsland`): the step opens the island with the name sheet open; once the welcome has been said the adventure opens. A sibling is welcomed by name on the island (`welcomeDue`). The step is read again when the character is made, and a name synced from another tablet before the sheet has opened ends the step at once; once the sheet is open it stays until the child picks (the name that came first stands, the welcome is said on the island later) or closes it.
- *The boxes' materials.* `placementCargo(events, placementId, rule)` (`apps/web/src/placement/cargo.ts`): one unit per box of the placement (each seed once; right, wrong and skipped alike), dealt in turns from the first home's recipe, most-needed material first (Shell Cottage level 1: stone, light, stone, light, stone, light, stone, stone); for a newcomer who has built nothing, at least the first build's recipe once a box is sorted. It is paid as `material.produced { sessionId, requestId: <placementId>, workshopId: null, materials }` holding what is still owed (the cargo less every earlier payment with that `requestId` and `workshopId` null), read again inside the write's transaction (`appendBatch`'s guard); `ChildHomePage` pays whenever it reads the step. A payment that synced in is seen and not paid again; two tablets paying the same boxes while both offline can each pay them (the inventory's clamp is the merged guard).
- *The first build.* `firstBuildTarget(gameData, island)`: the game data's first home free from the start (Shell Cottage) at its next level (level 1 brings Hobb, level 2 Lark), only a level whose recipe uses the materials the boxes give (level 1's stone and light): none at level 2 (level 3 needs planks) or 3. `build` while the child is a newcomer, has sorted a box and has written no `building.placed` or `building.upgraded`; it is written by the merged build actions, which refuse a level that is already built. After the construction step the resident stands at the home (and on a card in the request column with their own line) for at least 4 s, the guide says the day is done, then the session ends with reason `wind-down` and the sunset recaps the cargo and the home (`useMovedIn`; each line waits for quiet, `whenQuiet` looking again at every audio event and every 250 ms). The moment is not a stored step (decided, 26b look check): Home or a reload during the construction or the moment leaves the island as usual, and that day ends at the session budget as any day does.

**Per-strand mini-placement and day-0 verification (Refs #26 slice 26c, 2026-12-03).** No payload changes.
- *When.* A strand waits for its mini-placement while the child has a measured initial placement and no `placement.probe` of any placement on a skill of the strand, no `attempt` outside a placement (`context` ≠ `placement`) on one, and no completed placement of that strand: `strandToPlace(events, graph, childId, strand)` (`apps/web/src/placement/strand.ts`). A child without a measured placement (the grade prior only, or `skipPlacement`) gets none. The fold's `LearnerState.placement.strandsPlaced` cannot decide it: every initial completion, the grade prior included, lists every strand of its posterior.
- *Which request.* After each island plan, the first request with a task on a skill off the practiced track in such a strand is the mini-placement (`findMiniPlacement`), when the runner (`startPlacement` with the strand: one mini-session of ≤ `miniMax` items) has something to ask; otherwise the request stays ordinary and nothing is written. The request's card, resident and materials are the plan's; its items are probes, played with the adventure's runner and probe view on the pier's question screen (no boxes, no beach; the sprout key in the hint's place). It ends when the runner stops (1–6 items: the runner's 4-item minimum applies only while a candidate remains), at Home or Back, or at the wind-down after the current item.
- *Id and writes.* `placementId` is `strand:<childId>:<STRAND>` (child id lower case): one per child and strand on every tablet, never an `adventure:` or `grade-prior:` id, so the first-run rules (`isNewcomer`, `hasMeasuredPlacement`, `hasSortedBox`, which counts only `adventure:` probes) and the cargo never see it. Each answer writes attempt + probe (+ completion) in one `appendBatch`, as the adventure. Ending writes, in one guarded transaction, the completion when the last answer did not write it and one `material.produced { requestId: placementId, workshopId: null, materials: <the card's reward> }` when none exists for that id: the same whatever the length and the answers, never twice. Ended before its first answer, it writes nothing and is offered again. A placement whose probes are in the log without its completion (a reload) is completed from its probes before the next plan (`settleStrandPlacements`); such an interrupted request pays nothing, as an ordinary request interrupted by a reload.
- *Paid once on every tablet.* `countedFamilyEvents` (same file) keeps, for the family's inventory fold, only the first `material.produced` per `strand:` `requestId` in fold order; such a payment refolds the inventory row whole when it comes in (the projection version moved to 5, so every cache refolds once), so two offline tablets that both ended the same mini-placement pay once after sync. Left before any answer (also before its screen has loaded), the request goes back to the island at once and writes nothing. The end waits for an answer still being written, and its guard counts the answered items, so a late answer is in the completion.
- *Counting.* `countedLearnerEvents`: for each `strand:` id only its first completion in fold order counts (a second tablet's copy is left out), and its probes leave the fold once it has completed. The initial-placement rules are unchanged. Probes refold the skills row as before (the child has a measured placement), so the cache equals a full fold (tested over several arrival orders).
- *Day 0 for a child with nothing new (engine planner).* Within 7 days of the measured initial placement (`PlanOptions.placedAt`, the app's `measuredPlacementAt`; `verifyEarlyDays`), when no frontier skill is among the session's focus skills (the top `concurrent` of the new-skill pool, i.e. only fact-fluency practice) and no remediation is queued, the unverified assumed skills (assumed, `n` = 0) join the due list now, deepest first, at most `concurrent` of them, as ordinary reviews beside the fluency practice (04 §5 week-one verification). Otherwise the plan is unchanged.

**Projections as implemented (E02, 2026-11-18).** No `packages/shared` type changes. Each projection exports `initX`, the incremental `applyXEvent` and the full `foldX`: `foldIsland(events, gameData)`, `foldInventory(events)`, `foldCollection(events, gameData)` and `foldGoals(events, settings)`. `settings` is `Record<ChildId, { weeklyGoal }>`, and a child without settings gets a target of 6. Ids are opaque, so records are read by own key only (an id such as `constructor` is an ordinary id). Readings the spec left open:
- **Tombstones (08 §4):** every fold handles a tombstone in order, so the full fold equals the incremental one. Events before the tombstone apply as usual. At the tombstone, the child's personal data is dropped: `producedByChild`, its `projects.byChild` counts, `badges` and its weekly goal. Its `placedBy` attributions become `null`. The shared island it helped build stays (buildings are never un-built), and from then on the child's events are ignored. Per-child maps (`producedByChild`, `projects.byChild`, `badges`, the goals' `byChild`) are keyed by the lower-case child id, and goal settings match child ids case-insensitively (when several spellings of one child are present, the lower-case key wins, then the smallest key). Known gap (08 §4 and the sync API, not folds): the server purge deletes every event of the child, including its shared-island events, so a device that rebuilds from the purged log loses those buildings. Keeping shared-island events with their attribution removed is a purge-rule decision, recorded as a follow-up.
- **Island:**
  - A building instance is placed once (a later `building.placed` for the same instance is ignored). Upgrades only raise its level, and an upgrade whose clock ran ahead of the placement applies when the placement arrives.
  - **Two buildings never share a plot (I01 part 3, 2026-11-23).** A `building.placed` whose footprint (from `GameData`; a building the data lacks covers one plot) overlaps a standing building does not apply. The app only offers free plots, so this happens when two devices placed on the same plots while offline: the first placement by `ts`, then `id`, stands on every device once they have synced, and a device that showed the later one stops showing it when the earlier event arrives. The later placement is kept as *displaced* in the fold's private `_displaced` (instance id → building id, plot, `placedBy`, `ts`), read with the engine's `displacedPlacements(state)`, until a later `building.placed` of the same instance on free plots applies (the app's instance id is the building id, so this is the child building it again); a pending upgrade of it then applies as for any placement. Nobody lives in a displaced home: a `resident.arrived` whose `homeInstanceId` is displaced at that point does not apply, and a resident already in the projection with that home (an arrival that sorted before the placement, written by a device with an earlier clock) is removed when the placement is displaced. The resident arrives when the home is built again (the app settles residents after every build). Its `material.spent` stands: the inventory fold does not read the island, materials are clamped at 0 and never refunded, so the child pays again to build elsewhere. `foldCollection` is unchanged and still grants a displaced placement's level unlocks. A tombstone drops the deleted child's displaced placements. The island screen tells the child whose placement was displaced once per device, in one spoken line (`ui.island.displaced`), on their next visit.
  - `decor.moved` updates `pos` and `ts` (LWW by ts then id), and a move after removal is ignored.
  - A resident keeps its first arrival.
  - `projects` sums `material.spent` with `purpose.kind: 'project'` (ref = building id).
  - `roadLength` starts at 0 and keeps its maximum.
  - `ringsUnlocked` counts the leading rings whose `unlock` holds over island facts (built building levels, road length, resident count). Rules that need learner facts (`skill`, `skillKind`, `minGrade`, `masteredCount`) are false there, so v1 rings use island facts. Rings never re-lock.
  - `festival.daysOfPlaySinceLast` counts distinct UTC days with a `session.started` (any child) since the last counted `festival.completed`. A session later on the completion's own day counts as the first.
  - **The weekly event counts once (#25 slice 3).** With c occurrences completed, the first `festival.started` of occurrence c + 1 by (ts, id) makes it `active` (`occurrence`, `done: []`); a start of c + 2 that sorts before c + 1 completes waits and becomes active when c + 1 completes; other starts are ignored. A `festival.item` counts when its `occurrence` is the active one, its `itemId` was not counted yet and `done` has fewer than 10 entries: its `childId` is appended to `done` (badge order; a tombstoned child's entries become `null`). An item of the occurrence still to start (its start sorts later: the tablet that wrote the item has a clock behind the one that started it) waits and counts, by the same rule, when that start arrives. The first `festival.completed` of occurrence c + 1 counts (completed + 1, `active` null, days of play restart); later copies are ignored. A start or completion without `occurrence` (logs written before it, or a copy an older build stored after stripping the field it does not know) counts as follows: a start is occurrence c + 1, and a completion ends whatever is active and is ignored when nothing is. The shared rule is `packages/engine/src/folds/festival.ts`. Several tablets may therefore each start, add to and complete the same occurrence offline; after sync every device agrees on one start, at most 10 items, one completion and one reward. The app (`apps/web/src/festival/`) starts occurrence c + 1 when nothing is active and `daysOfPlaySinceLast` reached its entry's `everyDaysOfPlay` (entries in data order, cycling), and writes the completion once the fold shows 10 (after a turn, on the event's scene, or on the next island open). The start and the completion are family events (`childId` null), so deleting a child never removes them.
  - A gift is pending from `gift.left` until `gift.opened`, in either order. A gift left for one child stops waiting at that child's `child.deleted`, whichever arrives first (`_giftTo`, kept only while such a gift waits); the parent page still lists it, "For a child who was removed". A `gift.opened` whose opener (`openedBy`, or an older event's envelope child) was tombstoned before it, in the folds' order, counts for no one (`countedGiftOpenings`, the same rule for the home's parcels and the parent's list): a removed child's offline tablet cannot take a family gift from the others.
  - A milestone takes its label and trigger from the latest `milestone.defined`, and keeps its earliest `milestone.reached` (smallest `ts`, in any arrival order); redefining a reached milestone keeps it reached. A reach that names its definition (`label`, `trigger`, written by #25 slice 4) fixes them: the earliest such reach decides, and a later `milestone.defined` (an edit made where the reach was not yet known) never renames what was earned (`_reachedAs`). **`milestone.removed` (#25 slice 4)** takes a milestone down for good: the fold drops it and remembers its id (`_milestonesRemoved`), so a `milestone.defined` or `milestone.reached` from another tablet that arrives later never brings it back. The label is the parent's treat in their own words (the parent page allows 80 characters; the schema sets no limit), and the page builds the sentence from the trigger. An older build ignores `milestone.removed` as an unknown type (08 §4) and shows the chest until it updates. `PROJECTION_VERSION` 9.
  - `evaluateUnlock(rule, facts)` is exported for callers that hold learner facts (planner, app shell).
- **Collection:**
  - `residents` holds arrivals and `collection.unlocked` residents, in arrival order.
  - `decorOwned` starts with every `source: 'starter'` decor at 1, then adds building-level unlocks (`decor:<id>`, once per level reached), `festival.completed.rewardDecor` (once per counted completion, by the island's rule above), the decor of an opened gift (once per gift), and `collection.unlocked` decor. `collection.unlocked` therefore records only grants that no other event already implies. A grant enters the projection only when its id matches the kind's grammar (skill id for `badge`, kebab-case for `resident` and `decor`, non-empty for `outfit`), both from `collection.unlocked` and from building-level `decor:`/`outfit:` unlocks. With validated `GameData` (`gameDataSchema`, as the content compiler emits it), the collection state therefore always satisfies `collectionStateSchema`.
  - `outfitsUnlocked` holds `outfit:<option>` level unlocks, `collection.unlocked` outfits, and `GameData.outfits` whose rule holds over buildings, road, residents and badges (`masteredCount` = the most badges of one child).
  - `badges` holds a child's `collection.unlocked` badges (`id` = skill id), the first per skill. The app emits one when it sees a skill reach `mastered`.
- **Goals:** `goal.progress` carries the week. A request's shell counts once per child and week: the fold keeps every `goal.progress` (two tablets may each write one for the same `requestId`) and a week's count is its distinct requests (`weekProgress`; request ids are plan instances, `<hash>-<plan ms>-r<i>`, and a strand placement's id is played once). Copies of one request either side of Monday count once in each week (#23 slice 5: moving it to one week would lower the other). A child's current week is the latest week it has progress for. `progress` is that week's count. **A week is met** (#23 slice 3, made order-free in slice 5) once some copy, in (`ts`, event id) order, brought the count of distinct requests with a copy at or before it to the goal that copy was earned under (`goal.progress.target`; a shell written before #23 has none and uses its grade's default goal, since no control could change the goal before #23: K 5, G1+ 6; `GoalSettings.untargeted`): `met` says it for the current week and `weeksCompleted` counts the weeks met. So a parent's change of `weeklyGoal` counts from the next shell, and never un-meets a week (a past one, or this one once met): the jar of a met week stays full with no second full-jar moment; a week not met yet takes the new goal's places at once (lowered below its shells, it looks full at once and is met at its next shell, which brings no moment). Adding copies only adds requests to those counts, so neither `progress` nor `met` of any week goes down, whatever arrives later and in whatever order (`weekMet`, `weekProgress` in `packages/shared`). `PROJECTION_VERSION` 10. The attempt event does not carry the item's difficulty, so the learner rebuilds it from `templateId`, `params` and `seed` through the generator registry (04 §2.2). The content version hashes compiled content, not generator code, so a generator change that alters a rebuilt difficulty moves the projection version: 11 (#17), when PV.22.t2's line that would pass 1,000,000 became 880,000 … 1,000,000.

### 4.4 Dexie schema (`apps/web/src/data/db.ts`)

```
events:      id, [familyId+ts], [childId+ts], type, synced(0|1)
projections: key (e.g. "skills:<childId>", "island", "inventory") → { version, upToEventId, data }
profiles:    childId → ChildProfile (§5.8)
settings:    key ("family" | "child:<childId>") → { value: FamilySettings | ChildSettings, updatedAt }   // LWW per document (§5.8)
device:      singleton → { deviceId, familyId, deviceToken?, pairedAt }
aiLog:       id → { ts, childId, skillId, text }   // every AI line shown (parent audit, 90-day retention)
syncState:   singleton → { cursor, lastSyncAt, lastError }
```

Call `navigator.storage.persist()` on first run. Export/import produces one JSON file (events + settings + profiles) for backup.

## 5. Shared contracts

These are the interfaces parallel work streams code against. Changing one requires updating this doc in the same PR.

All types in §5 are declared, with their Zod schemas, in **`packages/shared`** (behaviour such as `generateItem` is implemented in `packages/engine`). F01 lands every type in §5.1–§5.8 before wave 1 starts.

### 5.1 Content types (`packages/shared/src/content.ts`; compiled by `packages/content`)

```ts
export interface Skill {
  id: SkillId; name: string; strand: StrandId;
  kind: 'concept' | 'procedure' | 'strategy' | 'fact-fluency' | 'problem-solving';
  grade: 'K' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | 'HS'; // label only
  standards: { ccss: string[]; wi?: string[]; supports?: string[] }; // supports: trajectory tags, not counted for coverage
  prerequisites: SkillId[];                 // hard edges (DAG)
  encompasses: Record<SkillId, number>;     // 0..1 implicit-review weights
  related: SkillId[];                       // soft, for interleaving
  gateway: boolean;                         // stricter mastery (04 §3)
  representations: Representation[];        // ordered concrete → abstract
  templates: TemplateId[];
  lesson: LessonSpec;                        // worked example + faded steps (03 §6)
  fluency?: { medianLatencyMs: number };    // fact-fluency skills only
  misconceptions: MisconceptionId[];
  narration: { intro: NarrationKey };
}

export interface ItemTemplate {
  id: TemplateId; skillId: SkillId; format: ItemFormat;
  tier: 'concrete' | 'pictorial' | 'abstract';
  representation?: Representation;          // default: the format's default representation (03 §5.5)
  expectedLatencyMs?: number;               // default 8,000 abstract / 12,000 manipulative (04 §2.3)
  generator: GeneratorId;                    // registered TS generator (03 §5)
  params: Record<string, ParamSpec>;         // ranges / choices, consumed by the generator
  constraints?: string[];                    // documented; enforced inside the generator
  difficulty: { base: number; features: Record<string, number> }; // LLTM-style, 04 §2.2
  narration: { prompt: NarrationKey; hints: NarrationKey[] };
  distractors?: { rule: MisconceptionId; }[];
}
```

### 5.2 Items and responses (types in `packages/shared/src/items.ts`; functions implemented in `packages/engine/src/items/`)

```ts
export type ItemFormat =
  | 'tap-count' | 'make-set' | 'dot-flash' | 'numeral-pick' | 'number-pad'
  | 'compare' | 'order' | 'tenframe-fill' | 'number-bond' | 'rekenrek'
  | 'number-line-place' | 'number-line-jump' | 'hundred-chart'
  | 'base-ten-build' | 'base-ten-trade' | 'expanded-form'
  | 'array-build' | 'equal-groups' | 'equal-share'
  | 'fraction-cut' | 'fraction-pick' | 'fraction-line'
  | 'clock-set' | 'clock-read' | 'coin-pay' | 'coin-count' | 'make-change'
  | 'measure-length' | 'compare-length' | 'area-tiles' | 'perimeter-walk'
  | 'shape-compose' | 'shape-sort' | 'pattern-extend' | 'balance'
  | 'bar-graph-read' | 'bar-graph-build' | 'story-problem' | 'puzzle-grid';

export interface GeneratedItem {
  templateId: TemplateId; skillId: SkillId; seed: number;
  format: ItemFormat; tier: Tier;
  params: Record<string, number | string | boolean>;
  prompt: { narration: NarrationKey; vars: Record<string, string | number>; text: string };
  widget: WidgetConfig;          // discriminated union by format; everything the widget needs to render
  answer: AnswerSpec;            // never sent to the UI layer as text (the UI calls engine.check)
  hints: HintStep[];             // graded ladder: nudge → representation → worked step
  difficulty: number;            // computed logit, 04 §2.2
}

export type ResponseValue =
  | { kind: 'number'; value: number }
  | { kind: 'numbers'; values: number[] }
  | { kind: 'choice'; id: string }
  | { kind: 'placement'; value: number }              // number-line position
  | { kind: 'state'; value: Record<string, unknown> } // manipulative end state (e.g. blocks, clock hands)
  | { kind: 'skip' };                                 // "I haven't learned this yet"

export interface CheckResult {
  correct: boolean; partialCredit: number;
  misconceptionIds: MisconceptionId[]; // buggy-rule matches
  feedback: FeedbackKey;               // deterministic feedback narration key
  closeness?: number;                  // 0..1 for estimation formats
}

export function generateItem(t: ItemTemplate, seed: number, target?: { difficulty: number }): GeneratedItem;
// The item an attempt was shown, from what it stores (#35): replays generateItem's candidates
// in order and builds the first whose params equal `params`; null when none does.
export function rebuildItem(t: ItemTemplate, seed: number, params: ParamValues): GeneratedItem | null;
export function checkResponse(item: GeneratedItem, r: ResponseValue): CheckResult;
export function detectProcessMisconceptions(item: GeneratedItem, r: ResponseValue,
  meta: { latencyMs: number; trace?: InteractionEvent[] }): MisconceptionId[]; // process misconceptions only (03 §5.7, §7.1)
export function detectStrategies(item: GeneratedItem, r: ResponseValue,
  meta: { latencyMs: number; trace?: InteractionEvent[] }): StrategyId[];      // strategy praise, correct responses only (03 §5.7)
```

The `TaskRunner` (§5.6) calls both process detectors after `checkResponse`. It merges `detectProcessMisconceptions`' ids into `AttemptPayload.misconceptionIds`. When the response is correct and `detectStrategies` returns ids, it may replace the `fb.correct.*` key with `fb.praise.<name>` for the first id (`strategy.made-ten` → `fb.praise.made-ten`). Strategy ids are never logged as misconceptions.

The supporting types `Tier`, `Representation`, `ParamSpec`, `GeneratorId`, `WidgetConfig`, `AnswerSpec`, `HintStep`, `LessonSpec`, `NarrationKey`, `FeedbackKey`, `StrandId` and `InteractionEvent` are defined in **03-curriculum §1, §5.1, §5.2 and §6.1**, and declared in `packages/shared` exactly as written there.

`WidgetConfig` and the per-format answer semantics are specified in 03 §5. **Each `ItemFormat` has exactly one widget** in `packages/ui/widgets`. Workshops may theme widgets but must not reimplement their interaction logic.

### 5.3 Learner model (`packages/engine/src/learner`)

```ts
export interface LearnerModel {
  readonly id: 'elo-fire-v1' | string;
  init(graph: SkillGraph, prior: PlacementPrior | null): LearnerState;
  apply(state: LearnerState, attempt: AttemptPayload, ts: number): LearnerState; // pure
  predict(state: LearnerState, skill: SkillId, itemDifficulty: number): number;  // P(correct)
  status(state: LearnerState, skill: SkillId, now: number): SkillStatus;
  dueReviews(state: LearnerState, now: number): DueReview[];
  frontier(state: LearnerState): SkillId[];
}
export type SkillStatus = 'locked'|'ready'|'learning'|'practiced'|'fluent'|'mastered'|'needs-review';
```

### 5.4 Session planner (`packages/engine/src/planner`)

```ts
export function planSession(input: {
  child: ChildContext; state: LearnerState; graph: SkillGraph; now: number;
  minutes: number; workshopsAvailable: WorkshopCapability[]; island: IslandState;
}): SessionPlan;

export interface SessionPlan {
  requests: PlannedRequest[];   // 2–3 offered at a time; the child picks (autonomy)
  warmup: PlannedTask;          // easy win first
  windDownAtMs: number;
}
export interface PlannedRequest {
  id: string; residentId: ResidentId; workshopId: WorkshopId;
  tasks: PlannedTask[];         // the item sequence (new skill + interleaved review), 2–4 min
  reward: { materials: Recipe; decor?: DecorId[]; unlocks?: string[] }; // materials = direct product, ≈ 1 per item
  narration: NarrationKey; vars: Record<string, string | number>;
}
export interface PlannedTask { skillId: SkillId; templateId: TemplateId; seed: number; context: AttemptPayload['context']; mode: 'lesson'|'item'; }

// Difficulty is chosen at presentation time, not planning time:
export function targetDifficulty(state: LearnerState, skill: SkillId,
  context: AttemptPayload['context'], child: ChildContext): number; // d* incl. the rolling offset (04 §2.4)

export function adaptNext(input: AdaptInput): AdaptDecision;          // types in §5.8
```

The planner is pure. **Re-planning:** the app calls `planSession` at session start and again after each request completes (with the updated state), so later requests reflect what just happened. Between items, the `TaskRunner` calls `adaptNext`, which can make the remaining tasks in a request adapt: step down a CPA tier, insert a prerequisite probe, or stop early on frustration (04 §6.4).

### 5.5 Audio (`packages/ui/src/audio`)

```ts
export interface AudioManager {
  unlock(): Promise<void>;                               // call on first user gesture
  say(key: NarrationKey, vars?: Record<string, string|number>): Promise<void>; // stitches clips
  sayPhrases(parts: ({ id: string } | { number: number })[]): Promise<void>; // AI phrase-bank lines (pre-rendered clips)
  sayText(text: string, opts?: { voice?: 'glim' | 'narrator' }): Promise<void>; // on-device Web Speech only (no cloud TTS)
  sfx(id: SfxId): void;
  music(track: MusicId | null): void;
  cancelSpeech?(opts?: { keepFeedback?: boolean }): void; // #34: cuts the line in progress and drops queued lines (music, SFX play on); a reader's submit stops the prompt. keepFeedback: a feedback line that has started plays to its end
  stop(): void;
  setVolumes(v: { voice: number; sfx: number; music: number }): void;
}
```

Narration keys resolve through `packages/content/dist/narration.json`: `{ key: { text, say?, voice?, clips: string[] } }`, where `clips` may contain slot tokens `$var[|type[:countVar]]` (03 §8.4). The suffix grammar is defined in 03 §8.4: after `noun`, `unit` and `shape` the suffix is the count variable, and after `dec` it is the number of decimal places (`$v|dec:1`, `$v|dec:2`), not a count variable. Number words are composed from pre-rendered clips ("twenty" + "three") by `numberClips(n)` in `packages/shared/src/narration/numberClips.ts` (|n| ≤ 1,000,000, 03 §8.3). Clip ids resolve to files through **`apps/web/public/audio/manifest.json`** (`{ version, clips: Record<ClipId, { file: string; durationMs: number }> }`, file names content-hashed), produced by `tools/narration` (A02). **Voice-qualified clip ids** (#50): a line's own static clips (`<key>#<i>`) are rendered in its voice, but clip-set words (03 §8.3) are shared by every line. Their ids carry no voice for the narrator (`num.23#0`, as before) and a `<voice>:` prefix for the guide and Glim (`guide:num.23#0`, `glim:num.23.end#0`), built by `voiceClipId(clip, voice)` in `packages/shared/src/audio.ts`. When the AudioManager stitches a clip-set word into a guide or Glim line (`say` of a key whose `voice` is `guide` or `glim`, and every `sayPhrases` line, which is Glim's), it tries the voice's clip first and then the narrator's: `guide:num.23.end#0`, `guide:num.23#0`, `num.23.end#0`, `num.23#0`. Keeping one voice for the word beats the `.end` intonation. A missing voice clip therefore falls back to the narrator's clip, not to Web Speech. Which clip sets get per-voice copies is set in `narration/voices.yaml` (`voiceClipSets`, 07 §3). Rendered Opus audio is **committed** to the repo, so a fresh clone has narration without any key (expected ≈ 15–40 MB for K–3). The AudioManager tolerates a missing manifest or clip: it falls back to Web Speech for that line and logs a dev warning.

### 5.6 Workshop module contract (`apps/web/src/workshops/<id>/index.ts`)

```ts
export interface WorkshopDefinition {
  id: WorkshopId; name: string;
  formats: ItemFormat[];                 // which item formats this workshop can host
  strands: StrandId[];                   // for planner affinity and island layout
  building: BuildingId;                  // art, footprint, levels and unlock rule come from GameData (§5.8)
  produces: MaterialId[];                // [] for Puzzle Tower (decor rewards); Practice Pier produces whatever the request asks for
  load: () => Promise<{ default: React.ComponentType<WorkshopProps> }>; // lazy
}
export interface WorkshopProps {
  request: PlannedRequest;
  runner: TaskRunner;                     // provided by the app; wraps engine + logging + AI feedback
  avatar: AvatarSpec; audio: AudioManager;
  onExit(reason: 'completed' | 'child-exit' | 'wind-down'): void;
}
export interface TaskRunner {
  current(): RunnerTask | null;            // lesson step or GeneratedItem (+ widget config)
  submit(r: ResponseValue, meta: { latencyMs: number; trace?: InteractionEvent[] }): Promise<RunnerFeedback>;
  hint(): HintStep | null;
  next(): RunnerTask | null;               // after feedback; may adapt (04 §6)
  progress(): { done: number; total: number; materialEarned: number };
}
export interface RunnerFeedback extends CheckResult {
  say: { key?: NarrationKey; text?: string }; // deterministic key now; AI text may arrive later via onAiFeedback
  onAiFeedback(cb: (line: AiFeedbackLine) => void): void;   // §5.8; delivered only within the 5 s window (07 §2)
  retry: boolean;                              // allow another attempt on the same item
}
```

The app owns the `TaskRunner`, so every workshop gets logging, mastery updates, hints, misconception handling, AI feedback and wind-down the same way. A workshop only renders the world, the widget and the celebration.

**The TaskRunner as implemented (R01 part 1, #20).** No `packages/shared` type changes.

- **Where.** `apps/web/src/runner/TaskRunner.ts`: `createTaskRunner({ engine, store, graph, child, session, request, hosts })` returns the §5.6 `TaskRunner` plus `endReason()` and `finish()`. It is framework-free. The engine is passed in: the caller gets it with `await import('@number-island/engine')` (already loaded at boot, §6a), so a workshop chunk never carries the item core.
- **Content binding.** Boot binds the loaded content to the item core once (`boot/itemCore.ts` `bindItemCore` → `initContent`: templates, narration, misconceptions and template stats), right after both are loaded. `misconceptions.json` is therefore one of the files the app needs to start.
- **Per item.** `targetDifficulty(state, skill, context, child, graph)` → `generateItem(template, task.seed, { difficulty })` → the `RunnerTask` carries the item without `answer`. `submit` reports the item to the session before it awaits anything (`recordItem` on a first try; a session that ends while the answer is being written still counts it). Math time is not the latency: the screen measures each item's span, from its prompt to the end of its feedback, and reports it with `itemTime` (→ `recordMath`, 04 §7a, #34), runs `checkResponse` and `detectProcessMisconceptions`, appends the `attempt` event (`partialCredit` 1 or 0 until hints exist; `representation` = the template's or the format default), reads the child's learner projection back from the store, then calls `adaptNext` as 04 §7b describes. `next()` returns the same item with `attemptNo + 1` after a `retry`, else the next item, else null.
- **Latency** is measured by the screen. Without text mode (K) the prompt is spoken first, the widget takes no input until that has finished (item ready), and the clock runs from there to the submit. In text mode (grade 1+, `UiPreferences.textLabels`, 06 §5) the widget takes input as soon as it is shown while the prompt plays on, and the clock runs from the child's first input on the widget or the end of the prompt (or a story's telling), whichever comes first (#34, `workshops/play/itemOpening.ts`). A hint the child asks for mid-try stops the clock while it plays and the clock runs on afterwards (`runner/answerTime.ts`); in text mode it runs on from the first input or the end of the hint's line. A new try after a wrong answer starts from zero once its hint has played; in text mode the widget is handed back a beat (0.6 s) after the wrong answer, or once a rung's demonstration has played, while the feedback line plays on, and the new try's clock runs from the first input or the end of the feedback and hint lines. The clock counts only time the page is visible (`runner/visibleClock.ts`), as the session's active time does, so a tablet asleep mid-item adds nothing to `latencyMs` or `mathMs`.
- **One hit per item.** The widget stays mounted for the second try, with the first try's trace and often its answer. A misconception is written to the first attempt of the item that shows it and never again on a later try of that item, so one slip is one entry in the learner's misconception window. `detectProcessMisconceptions` judges the first try only: on a later try the item's trace holds both tries, and counting again after "let's count again" would read as a recount.
- **A placeholder is not an answer.** Only `PlaceholderWidget` (a missing widget, or one that failed to load or render) responds with `skip` here. The pier logs nothing for it and ends the request (`request.completed`, `endedEarly`).
- **Request events.** The runner appends `request.accepted` when it starts and `request.completed` in `finish()` (once): `items` = first tries made, `endedEarly` = any end other than `complete`, a child leaving included. `finish()` waits for a submit that is still being written, and the pier calls it however the child leaves (Home, the browser's back button, or before the request finished loading). Left on the feedback of a resolved item, `finish()` reports the end "next" would: `next()` and `finish()` share one private decision (`moveOn`), so a request whose end the runner already decided on that answer (`complete`, including a failed prerequisite probe with tasks left, or `wind-down`), or whose last task it was, is not reported as `child-exit`; with tasks still to come and nothing decided it is `child-exit`, as before. `finish()` writes no lesson step for it (#33 W13, review round 2). Every task done is `complete`, even when the wind-down fell due on the last answer; the session still winds down by its own clock (`SessionController`), which does not read a request's end.
- **Wind-down.** `session.windingDown()` (the SessionController's signal: budget, daily cap or quiet hours) is passed to `adaptNext` as `elapsedMs ≥ budgetMs`, so the request ends after the current item is resolved, never inside it. `next()` checks the signal and the budget again, so no item starts after a wind-down that came while the feedback was showing. The play pages share one layout route (`/play/:childId`, `PlayLayout`), so the session survives moving between the child home and a workshop and ends when the child leaves the play area. The child home ends a session that was already winding down when it comes back from a workshop, and plays the sunset.
- **The shared workshop screen (W1, #27; `apps/web/src/workshops/play`).** No `packages/shared` type changes. `RequestPlay` plays one request task by task on `PlayScreen` (the runner loop, the feedback flow and the lesson player described below): every workshop uses it, so a lesson plays in-world wherever its request is (05 §4 rule 5). The Practice Pier passes nothing more; a themed workshop passes a `PlayScene`: its id on the frame (`data-workshop`), the line said at the end, the bottom row (the request's beads and what it has made, in the pier's row height, so the workshop area is the pier's) and the request-complete parade in the summary. The app's `AppWorkshopProps` adds `childId` and `onRoadStone(laying)`: a workshop that lays a road stone itself hands the host that write. However the child leaves (the workshop's exit, Home, the browser's Back), the host waits for it before the request's result goes to the hub (`workshops/requestResult.ts`): `RequestResult.road` is the stone's number, which the island counts on to as it does for its own button (until the result is in, the island's Build and "Lay the next stone" are off, so nothing is bought with stones a write in flight is spending), and `RequestResult.materials` is what reached the Storehouse (what the request made, less the stone it laid), which is what the island shows arriving.
- **Road Crew** (`apps/web/src/workshops/road-crew`): registered with the formats, strands and product of 05 §4 W1. Every right answer makes a stone up to the request's reward (the runner's `materialEarned`), shown in the row at the bottom. At the parade of a request that made at least one stone, the workshop lays the road's next stone through the island's own action (`layNextStone`: `road.extended { to }`, then `material.spent` of one stone, ref `road`), once per request. `layNextStone` lays one stone at a time per store, so the parade and the island's button can never pay twice for one stone; the request's other stones stay in the Storehouse. When no stone can be laid (the road is complete, or its next stone lies on land that is not open) all of them stay there. A child who leaves before the parade keeps the stones made and lays none; the island's "Lay the next stone" is unchanged.
- **Workshop dressing and ground (W2, #27; `apps/web/src/workshops/play/dress.ts`).** No `packages/shared` type changes. No widget lets its host choose what it draws (`WidgetBase.theme` is read by none), so a themed workshop makes a question look like itself by handing the widget a **dressed copy** of the item's config: `PlayScene.dressing` maps a sprite id to the workshop's own, and the one pure function `dress(templateId, value, dressing)` applies it to the widget's config, a hint's picture and a lesson example's widget alike. Dressing is **render-only**: the runner, the checker, the attempt events, the trace and the seeds keep the template's item, and evidence views (the parent's, the content browser) show the template's item, not the dressed one. It changes only sprite ids: never a count, position, size or grouping; a set with coloured sub-groups (`groups`) or with objects not to count (`distractors`) is never dressed, and neither is a template whose child-facing words (prompt, hints, feedback, lesson lines) name a sprite the dressing would replace (the workshop lists them; a test derives the list from the shipped content). `PlayScene.ground` (a `PlayGround`: the frame's class in place of the shore, the strip behind the mat's foot, scenery in the margins) changes only what lies around the mat: the widget's room stays the pier's. `PlayScene.over(progress, moment)` draws over the frame without taking touch (a product in flight), and `bottom(progress, moment)` gets the task's `SceneMoment` (its key, phase and cue).
- **The answer a workshop's scene sees, and routing by strand (W3, #28; `apps/web/src/workshops/play/RequestPlay.tsx`, `apps/web/src/workshops/registry.ts`).** No `packages/shared` type changes. `SceneMoment.given` is the answer the cue is for, exactly as the checker got it (`{ widget, response }`: the template's widget, never the dressed one), or null without a cue (one exception: a lesson turn answered wrong and offered again, `SceneMoment.missed`, W4 below); it is cleared as soon as the child touches the widget again on another try, so the scene never shows an attempt while the child is working on the next. The Ten-Boat Dock reads only it (`ten-boat-dock/boat.ts`): ten seats and the crew the answer puts aboard for an item whose whole is ten, nothing for any other item. An `AppWorkshop` may name the strands whose requests it plays (`routeStrands`, 05 §4 "Strands"): `routeRequest`, applied in `planIslandRequests` after the planner, plays a request sent to that workshop on the Practice Pier when its focus skill (its first lesson or practice task, else its first task) is of another strand. The planner is unchanged. The dock names CPS and ADD, so as the only `number-pad` host it never plays a multiplication or a clock request; a workshop without `routeStrands` plays every request it is sent.
- **Every themed workshop names its strands; how close an answer came (W4, #28; `apps/web/src/workshops/treasure-beach/closeness.ts`).** No `packages/shared` type changes. Lantern Grove (SUB, CNT), Road Crew (CNT, CMP) and Treasure Beach (CMP, PV) set `routeStrands` to their `strands`, so a request of another strand the planner sends there (a shapes numeral-pick in the grove, a clock `order` in Road Crew, a fraction `compare` at the beach) plays on the Practice Pier. Between two workshops that both declare a strand (CMP: Road Crew and the beach) the planner's own ranking decides; the planner is unchanged. The engine exports `numberLineAnswer(config)`: the answer of a number-line-place item from its widget alone, the one the generators build (`read`: the number, exactly; `closer`: the nearer benchmark; `place`: `placementAnswer`'s tolerance). Treasure Beach reads it with `SceneMoment.given` to show how close a number-line answer came: found exactly when the checker accepts it, then hot within twice the tolerance, warm within four times, cool beyond (an item judged exactly warms by half a tick); a wrong benchmark is warm only when the number was near the middle. It never shows where the answer is. A faded example's turn answered wrong and offered again shows no cue; `SceneMoment.missed` is then true and `given` is that try, until the child touches the widget again (a second miss is answered by the demo, and nothing is missed then), so the beach shows a missed lesson turn as it shows a missed item (the other workshops read `given` only with a cue). The beach says its result in a polite live region outside its picture.
- **The fuses and trades an item's own numbers make (W5, #29; `apps/web/src/workshops/brick-factory/fuse.ts`).** No `packages/shared` type changes. The Brick Factory (PV, MDA) sets `routeStrands` to its `strands`; it shares PV with Treasure Beach and `number-pad` with the Ten-Boat Dock, and the planner's ranking decides between them (the planner is unchanged). The engine exports, from its full entry and its shell, `regroupingOf(widget)`: the regrouping steps an item's numbers make, read from its widget alone (a pure function that imports only types). A step is `{ kind: 'fuse' | 'trade', place: 0 | 1 }`: a fuse joins ten pieces into one of the next larger kind (ten ones into a ten at place 0, ten tens into a hundred at place 1), a trade breaks one into ten of the next smaller kind. An addition only fuses and a subtraction only trades, in the order the column algorithm works them (ones first; a subtraction across a zero breaks the hundred before the ten). It reads `base-ten-trade` (`compute`: start and operand; `regroup-to`: start and target), `base-ten-build` (pieces already built and the number to build, or the exact arrangement asked for), `expanded-form` `to-standard` and `number-pad` expressions of one operator (a missing-number order `a + □ = c` too, its two known numbers fixing the third; an expanded form's parts each counted in their own place, so `20 + 12` fuses ten of its twelve ones), and a non-canonical `number-pad` base-ten picture; anything else gives no step, so a workshop never shows a regrouping the item does not have. Each kind of step is listed once however often it happens. The factory reads it with `SceneMoment.given` and shows the steps only after a right answer; a wrong answer, or a missed lesson turn (`SceneMoment.missed`), shows the clay lump. Its live region says what the picture shows and never a number. `fusesOf(addends)` and `tradesOf(a, b)` are exported with it.
- **The bed an item's own numbers make (W6, #30; `apps/web/src/workshops/garden-terraces/bed.ts`).** No `packages/shared` type changes and no engine export: the bed is read from `SceneMoment.given` alone (the widget config and the accepted response). The Garden Terraces (MUL, MEA) host `array-build`, `equal-groups`, `area-tiles` and `number-pad` and set `routeStrands` to their `strands`, so the break-apart skill (MUL.07, whose lesson is a number pad) plays there; `number-pad` requests of other strands stay with their own workshop or the pier, and between the garden and a later MUL `number-pad` host (the Rhythm Orchard) the planner's ranking decides. `gardenView(given, right)` gives a bed of rows by columns only where the item plainly is one: an `array-build` item (in `split` mode the child's own line, from the response, is the fence; a built array is the child's accepted rectangle), a `number-pad` `array` or `area-model` picture, a rectangular `area-tiles` region, or a `number-pad` sentence that writes `a × b` as two added products (`a × q + a × s` splits the columns, `p × b + r × b` the rows; a lone `a` is `a × 1`). Equal groups (`equal-groups`, a `number-pad` `groups` picture) give crates; anything else gives no bed (the carrot grows at the shed). It shows only after the checker accepts; a wrong answer, or a missed lesson turn, shows the empty dug bed. The live region says what the picture shows, never a number or the room's sprite.
- **The Bakery's counter line and seagull (W7, #30; `apps/web/src/workshops/bakery/counter.ts`).** No `packages/shared` type changes and no engine export: what the Bakery shows is read from `SceneMoment.given` alone. The Bakery (FRA, MUL) hosts `fraction-cut`, `fraction-pick`, `fraction-line` and `equal-share` and sets `routeStrands` to its `strands`; it hosts no `number-pad`, so the garden keeps every multiplication skill (a Bakery `number-pad` would split MUL.07/08/09/17/23 between the two), and FRA.05 (lesson `number-pad`) and the comparing skills (`compare`, `order`) stay on the pier. `bakeryView(given, right)`: a fraction gives the counter line from 0 to `max` wholes with a tick every 1/`parts` and the fraction `a/b` (`fraction-cut`: shade of parts, or the cut alone when nothing is shaded; `fraction-pick` `name`: the child's accepted fraction, an equivalent one where the item takes it; `pick-picture` of an equal cut: the cut alone; `fraction-line`: the room line's own `max` and `denominator`, and its `target`, or its cut in `partition`); the fraction is drawn as one long loaf from 0 whose end is a tick, and written on a framed sign before the 0; more than 8 intervals, or a fraction past the line, gives the product alone. A share (`equal-share`, not `fair-or-not`) gives the widget's own seagull holding exactly `items mod recipients` (2 for `even-odd`) of the room's sprite. Anything else right gives a loaf in the oven. It shows only after the checker accepts; a wrong answer, or a missed lesson turn, shows flat bread. The live region names the picture, never a number or the room's sprite. `@number-island/ui/scene-art` exports the kit drawings a scene draws beside a widget (`SeagullArt`, `FracNumeral`, `ObjectSprite`), so the scene shows what the widget shows.
- **The Market's held count and till (W8, #31; `apps/web/src/workshops/market/heldCount.ts`).** No `packages/shared` type changes and no engine export: what the Market shows is read from `SceneMoment.given` alone, and `heldCount.ts` imports no engine code. The Market (MON, ADD, MDA) hosts `coin-pay`, `coin-count`, `make-change` and `story-problem` and sets `routeStrands` to its `strands`; it hosts no `number-pad`, so the dock keeps ADD's and the factory MDA's skills (only the story-problem lessons ADD.12, MDA.06, MDA.19, MDA.20 move from the pier), and MON.01 (lesson `number-pad`) and MON.08 (lesson `order`) stay on the pier. `marketView(given, right)`: `make-change` gives the held count, the price, then the response's `coins` smallest first (penny, nickel, dime, quarter, dollar: the response is a count of each piece, and a count up from the price takes the small ones first), each with the count it reaches, ending on `paid`; it shows only when price plus the coins is `paid` and there are at most 5 (the change tray); `coin-pay` gives the response's coins biggest first and their total (= `target`); `coin-count` (not `compareWith`) gives the purse's own pieces biggest first and their total, only when the child's answer names it; at most ten coins' room (a $1 bill takes two). Amounts are written in the item's own unit (`amountText`: the widgets' `moneyText` for prices; `113¢` for a `cents` answer, `$1.13` for `dollars-cents`). Anything else right (a story problem, two purses compared, a till too big) gives the island coin on the stall. It shows only after the checker accepts; a wrong answer, or a missed lesson turn, shows an empty paper bag. The live region names the picture, never a number. `scene-art` also exports the money widgets' `CoinArt`, `BillArt` and `moneyText`. The island coin (`material/coin`, `CoinIcon`) is a scalloped gold token with a palm: no money coin is scalloped, gold or palm-faced.
- **The Clock Tower & Ferry: tickets bring the Clockfish through the tower's own levels (W9, #31; `apps/web/src/workshops/clock-tower`).** No `packages/shared` type changes, no new event and no projection change: the workshop writes nothing beyond what every workshop writes (`material.produced` of its tickets). Tickets → arrivals is the chain game data already holds: the tower's level 2 and 3 recipes cost tickets (and stone or light), and each level brings its Clockfish (`resident:horo`, `resident:sundy`, whose `arrival` is `{ via: 'ferry', unlock: { building: clock-tower, level } }`); the island's own upgrade writes `building.upgraded`, `material.spent` (`kind: 'upgrade'`), then `resident.arrived` with `via: 'ferry'`. Every other `via: 'ferry'` resident keeps arriving by its own rule (`settleResidents`); no rule reads tickets. The summary is read-only: `ferryState(gameData, island, inventory)` takes the tower's card from the Build sheet's own `buildCards` (every material of the recipe); `ready` shows the ferry waiting at the jetty beside the Build button's hammer, anything else (short, the tower at level 3, no tower) the ferry out on the water. The tower (TIM) hosts `clock-set` and `clock-read` and sets `routeStrands` to its `strands`: TIM.01, 02, 03, 04, 06, 07, 09, 10, 11 move from the pier (elapsed time plays as setting the clock: TIM.06/07's `number-line-jump` and `number-pad` templates are not in its requests); TIM.08 (lesson `order`) and TIM.05 (lesson `shape-sort`) stay on the pier. The band shows no time and no number: the tower's face has twelve marks and no hands; after an accepted right answer a stamped ticket lies at the ticket window, after a wrong answer or a missed lesson turn a blank one. The same upgrade built on two offline tablets folds to one level and one arrival, and each tablet's `material.spent` counts (clamped at 0), as for every build (follow-up recorded).
- **The Builder's Yard: glass and beams in pay order (W10, #32 part 1; `apps/web/src/workshops/builders-yard`).** No `packages/shared` type changes, no new event and no projection change: the workshop writes nothing beyond what every workshop writes (`material.produced` of its glass and beams). The runner's `dealMaterials` is exported (not mirrored): the yard's tray reads the product each unit pays from it (`payOrder`), so tray place k is what unit k really pays (glass, beam, glass, …, 04 §6.3). The yard (GEO, MEA) hosts `shape-compose`, `shape-sort`, `measure-length`, `compare-length` and `perimeter-walk` and sets `routeStrands` to its `strands`: 27 GEO and MEA skills play in the yard (routing tests, one skill a test); the MEA skills whose lesson or constructed template is in no yard format stay where they were (the Garden Terraces keep MEA.05, 12, 13, 17, 18, 20; the pier keeps GEO.04, MEA.04, 10, 16, 19). The band shows no length and no number: a window frame (glass) and a beam on a sawhorse, the beam one fixed length and drawn at a slant, never level with a question length; after an accepted right answer the product that answer paid is made, after a wrong answer or a missed turn the next place's product waits, not made, with no red and no sign. The shed keeps one spot. At 800×1280 upright the yard's measure-length and perimeter-walk templates keep the pier's named allowances (12 entries).
- **The Weigh Station & Lookout: rope and flags in pay order (W11, #32 part 2; `apps/web/src/workshops/weigh-station`).** No `packages/shared` type changes, no new event and no projection change: the workshop writes nothing beyond `material.produced` of its rope and flags. The yard's pay-order ledger moved to `apps/web/src/workshops/play/payOrder.ts`, generic over a workshop's products (`payOrder`, `createPaidLedger`, `viewFor`); the yard and the station both read it, so tray place k is what `dealMaterials` really pays for unit k (rope, flag, rope, …). `workshopCapabilities` lists a workshop's products the scarcer first (a tie keeps the workshop's own order), registered or not: the Practice Pier makes only the first product of the workshop a resident asks for, so pier requests still bring flags (and beams) once the family has rope (and glass), and a request played at the workshop alternates the two from the scarcer. The station (ALG, DAT) hosts `balance`, `pattern-extend`, `bar-graph-read` and `bar-graph-build` and sets `routeStrands` to its `strands`: 17 ALG and DAT skills play there (routing tests, one skill a test); DAT.01, ALG.02 and ALG.03 stay on the pier, and no skill leaves another workshop (ADD.05 stays at the dock, MDA.15 at the factory). The band shows no number, no "=", no scale and nothing that alternates but the tray: a coil set down by a bollard (rope) and a flag at the top of its mast; a wrong answer or a missed turn shows the dashed coil or the bare mast, waiting. The tray sits in a sewn pocket of its own (unlike the other workshops' trays) so its alternating row never reads as one more pattern row beside a `pattern-extend` question; it is one row at every width. Content in the same change: ALG.07.t1 also asks the box alone on the left (`__ = a + b`, form `_=a+b`), and `data.chart` takes `kinds: objects | pebblings` (03 §data.chart), whose Pebbling pool is the kit's resident drawings of turtle, snail, seal, puffin and starfish (`PebblingSprite`, sprite ids `pebbling-<species>`).
- **The Rhythm Orchard: the one workshop whose planner strands differ from its routing strands (W12, #33 part 1; `apps/web/src/workshops/rhythm-orchard`).** No `packages/shared` type changes, no engine or planner change, no new event and no projection change: the workshop writes nothing beyond `material.produced` of its fruit, and its pace and ghost are read from the attempt log. It hosts `number-pad` and `numeral-pick`, sets `routeStrands: ['ADD', 'MUL']` and `strands: []`, so `workshopCapabilities` gives the planner no strand affinity for it: the planner already sends it every practiced, not yet fluent fact-fluency skill (`needsFluency`), and ADD or MUL affinity would have drawn about a third of the requests of six other skills (ADD.21, 23, 25; MUL.07, 08, 23) away from the dock and the garden (05 §4 W12 as built; routing tests, one skill a test). It is the one registered workshop whose `routeStrands` is not its `strands` (the registry test names it). `SceneMoment` gains an optional `item` (`{ skillId, params }` of the item on screen), for a scene's pacing key only: the orchard reads it to choose the fruit's sway period and nothing else, and its band draws the same for any two facts. `useChildSettings(childId)` (`apps/web/src/app/AppServices.tsx`) is the live child settings document that `ChildUi` already read; the orchard reads `timedChallenges` from it for the ghost. The tray, pay ledger and flight are the shared `play/tray` and `play/payOrder` pieces.
- **The Puzzle Tower: decor only, and a done line read from the summary (W13, #33 part 2; `apps/web/src/workshops/puzzle-tower`).** No `packages/shared` type changes, no engine or planner change, no new event and no projection change: the workshop writes nothing of its own, and the host's `withDecorGrant` writes the request's one `collection.unlocked` (`decor`) when it ends `complete` (so Home on the last feedback pays it too: the runner reports that end, above). It hosts `puzzle-grid`, `balance` and `story-problem`, sets `strands` and `routeStrands` to `['PUZ']` and `produces: []`. `PlayScene.done` may be a function of the `RequestSummary` (`NarrationKey | ((summary) => NarrationKey)`): the tower's new-thing line only when the summary's reason is `complete` and the request has decor (`starProgress.ts` `summaryLine`, by `earnedPiece`; a summary is only shown for `complete` or wind-down), and `RequestPlay` speaks and shows the same line. The star is `starStitch(done, total)` of `runner.progress()`, pure. The island: `island/requestCards.ts` (pure) draws a decor-only request's piece on its card (`requestPictures`; material cards unchanged) and picks the card that pulses, the first request not bound to the tower (`recommendedRequest`); `RequestColumn` gains `recommended?: number` (default 0, the first, as before) and draws a lone piece of decor in a cell two rows of pictures tall, measured (`inkBox`, exported by the kit: the shapes' boxes grown by their strokes) and scaled to stay 3 px inside the cell, 4 px clear of the bubble's stitch (`LonePiece`). The summary's parade: the tower has no entry motion; the star stands its stroked foot on the hill's line (`OnGround onLine`). Round-1 review fixes: `registry.ts` `payAsPlayed(planned, routed, caps)` (pure) re-pays a request the planner gave the tower but routing sends to the pier, by the pier's own rule (a material per item; decor kept only for a challenge task), so core skills never pay nothing once the tower stands; `requestCards.ts` `rewardWords` names the card's reward (material names, else `ui.puzzle.card` for a pictured piece) and `placementHosts` keeps tower requests out of `findMiniPlacement`.
- **A number-line flag can hide its target (#28, rounding at the beach).** `NumberLinePlaceConfig` (`packages/shared`) gains an optional `hideTarget?: true` (`place` mode). When set, the flag is a plain felt sign of the usual size with no number; its accessible name is `ui.nlp.marker-blank` ("Flag"); picking it up says no number. Absent, the flag carries the target as before, so no other item changes. `pv.round`'s placement (PV.08.t5, PV.18.t5, CMP.12.t6) sets it, because its target is the rounded number the child must find. The answer, the checker and Treasure Beach's cue are unchanged; the beach never names the target (its live region says how close, and the summary counts gems).
- **Lantern Grove** (`apps/web/src/workshops/lantern-grove`): registered with the formats, strands and product of 05 §4 W2. Its dressing turns the generators' rotation sprites (`DEFAULT_SPRITES`: shell, fish, starfish, crab, leaf) into the kit's felt firefly; containers stay as authored (the words name the boat and the raft). Its ground is the grove at dusk in the margins (the mat stays linen). Its footer keeps the pier's height: the request's progress beads, small, on the left, and a string of lanterns, one per unit of the request's reward (what the card promised). Each rise of the runner's `materialEarned` lights the next unlit lantern at once, and the light flies into it from the widget as a flourish (so Next, even into the summary, never skips a light); a right answer once the string is full makes the whole string glow while that answer's feedback shows (a world cue belongs to the task that earned it and its feedback phase, never to the latest render) (the warm-up and lesson items earn too, so a request can earn its reward before its last question); a wrong first try makes the next unlit lantern flicker. Lanterns unlit at the end are lights not made, so the lit lanterns are always the lights made. The summary's felt picture carries the lit string (lanterns 48 px tall, strung between two trees) to the felt Storehouse.
- **Practice Pier** (`apps/web/src/workshops/practice-pier`): plays the request the child picked on the island (see "The island hub and workshop registration" below); until I01 part 1 it planned its own. Tasks that `adaptNext` inserts are kept only when the pier can show their template (`hosts`). Tasks of formats without a registered widget are left out (a placeholder's "next" would log a skip against the child), and so is a lesson task whose worked examples the pier cannot show. With the dev flag (`localStorage['ni.dev'] = '1'`), `?browse` opens the content browser: any skill, one template of it, or its lesson followed by one practice item.
- **The feedback flow (R01 part 2, #20).** No `packages/shared` type changes; the additions are on the app's own `PierTaskRunner` (`submit` resolves a `PierFeedback` = `RunnerFeedback` + `hint` + `solution`; `idle()`, `breakOffered()`, `answerBreak()`; and, with #34, `itemTime(ms)`: the screen's item span, the session's math time, 04 §7a).
  - **Hint ladder (03 §5.8).** `hint()` (the lightbulb) returns the item's lowest rung of levels 2–4 not shown yet, and the top one again once all are shown. A `retry` shows the rung `adaptNext` names, or the next one up when the child has already seen it; level 1 (replay) only when `adaptNext` asks for it, because the prompt bubble is the replay control. Each rung shown is one `hint.used` event and one `hintsUsed` (`AdaptInput.last.hintsUsed` and the attempt payload); a rung shown again is neither. A rung that comes with the feedback of a wrong answer (and the worked solution) is used when the screen starts to show it (`PierFeedback.shown()`), after the feedback line: a child who leaves during that line, or while the answer is still being written, was given no hint, and none is logged (`shown()` does nothing once the request is finished). `partialCredit` is 1, 0.5 when right with a hint, 0 when wrong. Level 5 is not offered on request: it is the worked solution after the second wrong answer.
  - **Worked solution.** On `show-solution` the feedback carries `itemSolution(item)` and `say` is `fb.reveal`; the runner makes the protocol's second `adaptNext` call (04 §7b) and writes `hint.used` level 5 when the screen starts the solution. The screen plays each step's line with its action in the widget's demo mode, on a fresh widget, with input off. A demo op the widget does not animate is skipped and noted in the diagnostics; the step's line is still spoken.
  - **On screen (06 §6).** A wrong answer: the soft knock, the cue at the widget (the workshop area sways once and takes a sunshine edge with a look-again badge), the feedback line, then the rung. A rung's line stays in the bubble until the next answer; while it does, a speaker button beside it brings the item's instruction back, said again and back in the bubble (06 §5: every instruction has a replay). A rung with widget actions plays them on a fresh widget; one without keeps the child's work. A rung's `overlay` picture is a card over the workshop area with a close button, so it takes no room from the widget.
  - **Frustration (04 §6.4 rule 4).** `longIdles` counts idle periods of 45 s of visible time without a touch while an item waits for an answer (`runner/idleWatch.ts`, with an injected clock and timer). After the confidence item is resolved the runner holds a break offer; the screen asks before the next item. A break ends the request as `frustration`, with the summary. Playing on is a fresh start: the idle and rapid-tap counts restart and `wrongInLast4` counts only first tries made since, because `adaptNext` ends the request on any frustration signal after the confidence item. When the request is over after the confidence item anyway, or the pier cannot show that item, there is nothing to wait for: the request ends, or the offer comes at once.
  - **Remediation queue (rule 5).** `queueRemediation` goes to `runner/remediationQueue.ts`: one entry per (skill, misconception) and child, kept while the app is open. The next pier plan takes the oldest and passes it as `PlanOptions.remediation`.
  - **`material.produced`.** Written once in `finish()`, before `request.completed`: one unit per item answered right (on any try), dealt from `reward.materials` in its own order and never more than the reward. Nothing is written when nothing was earned. `progress().materialEarned` is the same count.
- **The lesson player (R01 part 3, #20; 03 §6).** No `packages/shared` type changes. A `mode: 'lesson'` task plays the skill's lesson (`runner/lesson.ts` builds the script: each example's item from its fixed params, or from its seed at the template-stats p10 / median, which every build has: `template-stats.json` is a `pnpm content:build` output and a file the app needs to start (03 §9.1); steps authored or from `itemSolution`). `current()` / `next()` hand out `lesson-step` tasks (§5.8) with the app's private fields (`_widgetKey`, `_turn`, `_turnLines`, `_prior`, `_canSkip`, `_tier`), and an item of the lesson may carry `_nudge`.
  - **Order and events.** Intro (on the first example's widget), each worked example's steps, each faded example's demo steps and then the child's turn, the scaffolded items, the outro, then the request's next task. `next()` on a demo step writes its `lesson.step` (`done`). Intro, outro and scaffolded steps use `example` = their number in the phase (0-based) and `step: 0`; a scaffolded item's `lesson.step` is `actor: 'child'`, written by `submit` when the item is resolved, right after its attempt (leaving from the feedback loses neither); a write that fails is owed and `finish` writes it after `material.produced` and before `request.completed`, so the committed answer keeps its reward even when the step fails again.
  - **The child's turn (faded).** One turn covers every child step of the example (`childSteps`, capped so the demo does at least one): widgets report no ops, so a single child step cannot be observed, and the turn is complete when `checkResponse` accepts the widget's answer (each child step is then `done`). `lessonAnswer` judges it; no `attempt` is written; the lesson's steps and turns are inside the screen's item span, so they count as math time (04 §7a). After a second unsuccessful try the screen rebuilds the example on a fresh widget, the demo performs the child's steps with their lines, and `next()` writes `demo-corrected` for each. Steps authored for the child (`actor: 'child'`) hand over with their own lines. Steps from a generator's solution have only the demo's lines, which say the answer, so the example's own instruction (the item's prompt) is spoken instead.
  - **Scaffolded items.** `count` items of the lesson's template, context `lesson`, through `submit` like any item (hint ladder, worked solution, misconceptions, frustration signals; `adaptNext`'s `complete` is ignored while the lesson has more to play). The ladder is opened at `hintStart`: that rung plays before the child starts and is skipped by the ladder afterwards, but it is not a hint used (no `hint.used`, `hintsUsed` 0, full credit), so "right with no hint" can still shorten the lesson. They count as items of the session and the request (`request.completed.items`, one bead each as they appear), and earn material like any item.
  - **Shortening and skipping (03 §6.2).** Faded example 1 right on the first try within the template's expected latency (× 1.5 for K) skips the later faded examples; scaffolded item 1 right on the first try with no hint skips the rest; "I can try" (`skipWorked`, grade 1 up, after the first worked step) skips the remaining worked steps. Each skipped example, item or step is one `lesson.step` with `skipped`.
  - **On screen.** A demo step: the line is spoken and shown while the widget animates the action in demo mode, then the next step follows by itself. A speaker repeats the current step's line (the bubble does too): pressed while the lesson plays by itself (a demo step, the hand-over of a turn, the demo taking a turn over), the line that was on screen at the press is said once more at the next pause, before the lesson moves on (`runner/sayAgain.ts`). On the child's turn the widget takes input with no invitation hand or ring (a widget's `demo.invite` points at the exact target, which for the last step is the answer; the hand is the demo's), there is no lightbulb, and nothing says "wrong": a first unsuccessful try gets the invitation again. A right answer gets the chime, the star and "next". An op the widget does not animate is skipped and noted in the diagnostics; its line is still spoken (the fit check holds the shipped lessons to `LESSON_OPS_NOT_SHOWN`, empty today).
  - **After a test-out (03 §6.5, 04 §3).** Items of the skill planned before its lesson in the same request are its test-out draw. When the lesson's turn comes and the learner has put the skill on the practiced track (`practicedAt` set), the lesson task is passed over with no event; otherwise the full lesson plays, opened by `fb.testout.to-lesson`.
  - **Frustration in a scaffolded item (04 §6.4 rule 4).** On `confidence-then-offer-break` the lesson ends with that item: the remaining scaffolded items are `skipped`, the outro is not played, and the easy item and the break offer come next.
  - **Leaving and wind-down.** Home (or back) finishes the request as before (`request.completed`, `endedEarly`); steps not completed are not logged, and nothing is logged after. No new example, scaffolded item, or item after the lesson starts after the wind-down signal.
  - **Not here:** "show me" during practice and the `fact-fluency` "show me" (03 §6.2, §6.4), the buddy on screen (05 §4), and remediation's "own lesson in the concrete tier" (03 §7.1: the lesson's own template is used).
- **The island hub and workshop registration (I01 part 1, #22).** No `packages/shared` type changes.
  - **Registration.** `apps/web/src/workshops/registry.ts` lists every workshop's definition (`WORKSHOPS`, from `workshops/<id>/index.ts`); a new workshop adds its definition there and nothing else names it. The app's side of the contract is `workshops/types.ts`: `AppWorkshopProps` is `WorkshopProps` whose `runner` is the app's own runner (the feedback flow and the lesson player on top of the shared `TaskRunner`). `workshopFor(id)` returns the registered module, or the Practice Pier for a workshop that has none (05 §4: the generic host of every format).
  - **What the planner may use.** `workshopCapabilities(gameData, island)` builds `workshopsAvailable`: one entry per `GameData` workshop building that is registered or listed in `UNREGISTERED_PRODUCTS`. It is `available` when it is built on the island, or when it works from the start: its rule is `start: true` and its level 1 costs nothing (Road Crew, Lantern Grove and the pier). Those do not fit the 3-plot sandbar, and without them a new family could make no material; every other workshop has to be unlocked and built (I01 part 2). A Pebbling on the island (the starter buddies included) is the resident of one workshop: the first of its affinities that is available and makes something, else every one it lists; so once a workshop is built, the residents who prefer it ask for its product. A registered workshop brings its own formats, strands and products. One that is not registered yet has no formats, so every request falls back to the Practice Pier, voiced by one of those residents and producing that resident's workshop's product (04 §6.3: "Practice Pier produces the material the resident asked for"). `UNREGISTERED_PRODUCTS` holds the product of every workshop of 05 §4 ("Produces") until the workshop registers; one with two products (glass and beams, rope and flags) lists first the one the Storehouse has less of (`workshopCapabilities`' `inventory`), because the pier makes a workshop's first product.
  - **The island** (`apps/web/src/island`, `/play/:childId`): the kit's `IslandScene` drawn from `foldIsland` (rings, the stones already laid, the buildings that stand); it is still (no camera, day lighting). `planIslandRequests` calls `planSession` with those capabilities when the island opens and again after every request (§5.4 re-planning), drops the tasks the pier cannot show and the requests left empty, and the first request is the recommended one. A queued remediation (04 §6.4 rule 5) is passed to every plan and leaves the queue when the child picks its request, or when a plan could not offer it. The warmup of `SessionPlan` goes before the first request picked (part 4, below).
  - **A request.** A bubble shows the request's material once per unit; its speaker says `request.narration` and then the material's name, as one `sayPhrases` line, so the next thing said replaces all of it. A tap picks it: the hub state (`island/hub.tsx`, held by `PlayLayout`, so it survives island ↔ workshop) keeps the picked request, and the route `/play/:childId/workshop/:workshopId` (`WorkshopHost`) creates the runner (`runner/useRequestRunner.ts`), loads the module's screen (`load`) and renders it with `request`, `runner`, `avatar`, `audio` and `onExit`. `/play/:childId/pier` is only the dev content browser now. One screen plays a picked request (`hub.claim`): the browser's Forward into a request the child has left, while it is still being written, goes back to the island and starts nothing.
  - **First problem within 10 s (05 §2).** The workshop screens and the runner's code are fetched ahead: when the app is idle (`warmLazyRoutes`) and again when the island shows its requests. `island/firstProblem.ts` measures tap → the mount of the request's first widget (an item's or a lesson step's; `WidgetHost`'s `onWidgetMount`, called once the widget's code has loaded and it is on screen) on an injectable clock; a test runs the real path on a clock that only moves when a timer on the way has to fire, and holds it to 10 s.
  - **Check stays off until the answer changes (#34).** No `packages/shared` type changes and no event change. After a wrong try that hands the item back (`fb.retry`), `RequestPlay` holds `WidgetHost`'s `checkLocked`: the host provides it as the kit's `CheckLockContext`, and every "check" button (`CheckButton`, and the two widgets that draw their own: fraction-cut and sample-set) is disabled while it holds. It lifts at the child's next input in the answer phase (or a lesson turn): a traced interaction (`onInteract`), or, for safety, a pointer press, a click (a switch or screen reader activates with a click alone) or a key in the widget that is not on a check button and not Enter, Tab or a modifier, or such a key typed with nothing focused, which a widget's number pad takes from the page (`onAnswerInput`). A widget's keyboard submit (Enter) of the same response while it holds is dropped; a different response is sent and lifts it. A new item starts unlocked; a lesson turn never locks it. The same `onAnswerInput` (reported before the widget handles the input) stops a reader's story-problem telling at the first input (06 §5 "Text mode starts at once"), so the widget's own read-aloud of that tap is not cut.
  - **Coming back.** However the child leaves (the workshop's exit, Home, the browser's back button), the runner is finished first (`material.produced`, then `request.completed`), and the request's summary goes to the hub. The island then shows what was made beside the Storehouse button and plans again. The Storehouse (05 §3) shows `foldInventory` per material: ten-frames for K (one per ten and one for the rest, no numeral), base-ten piles from grade 1 (a bundle per ten, the ones loose, and the numeral).
  - **Building (I01 part 2, `apps/web/src/island/building`).** No `packages/shared` type changes. One building per `BuildingDef`: its `instanceId` is the building's id, so two devices that place the same building while apart end with one (`foldIsland` keeps the first). `buildCards` lists a new building (level 1) or the next level of one that stands (to 3) as `ready`, `short` (the Storehouse lacks part of the recipe), `no-room` or `locked`. A new building needs its `UnlockRule` to hold, its recipe, and a plot where its footprint fits: open land, off every plot the road uses (laid or not), clear of every building. A building that stands never locks again. Each action reads the island and the Storehouse as they are and refuses what the family cannot pay, so the inventory never goes below 0 on a device; across devices `foldInventory` clamps at 0.
    - A new building writes `building.placed`, then `material.spent` with `purpose: { kind: 'build', ref: instanceId }` (none for an empty recipe), then the arrivals. A resident arrives (`resident.arrived`, `via` = its `arrival.via`, `homeInstanceId` = the instance of its `arrival.home`, else null) when its own `arrival.unlock` rule holds over the family's facts; the starter buddies never arrive. A building level names the residents it brings (`resident:<id>`) and their rules say the same, so one rule serves homes, the road and the ferry (no ticket mechanic yet). Arrivals are settled from the island as it is (`settleResidents`), after each build and each road stone and when the island opens, so an interruption between a placement and its arrival is made good on the next visit. One pass runs at a time per store, so an arrival is written once; when a pass brings someone (a road stone, the island opening) the island plans again, as after a build. An upgrade writes `building.upgraded`, `material.spent` with `kind: 'upgrade'`, and the level's residents. A shared project (`kind: 'project'`) spends with `purpose: { kind: 'project', ref: buildingId }` for both, which is what `IslandState.projects` sums. The thing built is written before its cost.
    - **The Numbered Road.** The next stone is the first road entry past `roadLength`, and it can be laid only on open land. Laying it writes `road.extended { to: n }`, then `material.spent` of one `stone` with `purpose: { kind: 'build', ref: 'road' }`. The island then counts on aloud along the last stones up to the new one (at most five), one at a time (`IslandScene`'s `counting`): a stone stays the counted one until its step of the clock has passed and its number has been said in full.
    - **Unlock rules are family-wide** (05 §4 rule 7): `familyFacts` joins the island's facts with every live child's learner state. `skill` and `skillKind` hold when any child reaches the level (`ready` = any status but `locked`; `practiced` = `practiced`, `fluent`, `mastered` or `needs-review`; `mastered` = `masteredAt` is set), `minGrade` reads the highest profile grade, `masteredCount` the most skills one child has mastered. A locked card shows what it waits for: the building, the road length, or a star for a learner rule (`all` lists every unmet part, `any` its alternative with the fewest).
    - **The screen.** The build sheet (loaded when first opened) shows two recipe cards a page and never scrolls. A recipe line draws every unit it needs: the ones in the Storehouse in full, the missing ones as faint outlines; ten-frames for K, bundles of ten with the numeral from grade 1. Buying a new building closes the sheet and offers the plots as buttons over the scene's plot markers (at least 64 px, 12 px apart; where the map is small only plots whose targets keep that gap are offered). The construction step (4 s on an injectable clock, skippable) starts after the events are written. While a plot is chosen, a building goes up or the road is counted, the requests step aside; after a build the island plans again.
  - **The island's layout (I01 part 4, `island/layout.ts`).** The controls stand around the map: a top row (Home, who is playing with the island's name, the guide's line and its speaker), a left column (Decorate; the island's sign while it has no name), a right column (Storehouse, Build, the next stone) and the request row at the very bottom between the family's avatars and the parent gate (above them where it does not fit there: portrait, a large family). The land's box (the open plots, with head room for a building on the back row) is scaled to fit the measured room between them, whole and centred, and the sea fills the screen behind every control. The request row's place is kept while the requests step aside, so the map does not move. At 960 × 600 and 1280 × 800 no request and no line of the guide covers a building, a badge, a road stone or an offered plot (e2e `island-layout.spec.ts`).
  - **The warmup and `reward.decor` (I01 part 4).** No planner change. `planIslandRequests` returns the plan's requests and its `warmup` task (null when the pier cannot show it). The island puts the warmup before the first request the child picks in a session, whichever it is: the planner counts the warmup in every request's first run. While the warmup is a lesson (04 §6.1 (e): nothing attempted yet, and the plan's requests leave that lesson out), it goes before every request until it has been played. `planIslandRequests` also passes the game's `source: 'puzzle'` decor as `puzzleDecor`, and a request that ends `complete` writes one `collection.unlocked { kind: 'decor', id }` per `reward.decor` entry (`WorkshopHost`), after `request.completed`.
  - **Decorate mode (I01 part 4, `island/decorate`).** No `packages/shared` type changes, and `foldIsland` is as it was.
    - **The decor cap.** The family has on the island at most what it owns of each decor (`CollectionState.decorOwned`). An owned piece has a fixed instance id, `<decorId>-<n>` with n from 1 to the count owned, so two devices that place the same piece while apart write the same instance and the fold keeps one (the later `decor.placed` or `decor.moved` gives its plot). `decorItems(gameData, island, collection)` is the view: an owned instance stands when its footprint lies on open land, off every plot the road uses and clear of every building and of the decor that stood before it (by `ts`, then instance id). Anything else in `IslandState.decor` (an instance the family does not own, a piece under a building that came from another device) is not drawn and is back in the tray, from where it can be placed again.
    - **Events.** Placing writes `decor.placed` when the island has no such instance, else `decor.moved`; putting a piece away writes `decor.removed`. Each action reads the island and the collection as they are and refuses a plot that is not free. No material is spent.
    - **The non-math time cap (05 §8).** The time outside workshops (the island: building, decorating, choosing) may be at most 25% of the session's active time so far: `nonMathLeft(activeMs, islandMs) = max(0, (0.25 · activeMs − islandMs) / 0.75)`. The hub state counts island time on the session's clock (`SessionController.activeMs()`). With nothing left, Decorate does not open and the guide says that decorating is open after the next request ("Decorating is open after you help a friend!", the island's words for a request, all on the K–1 word list); while it is open, a timer on the island's clock (`buildClock`, injected in tests) ends it when the cap is reached. So decorating opens after the first request, and each request earns more. The cap is per session; the parent's free-build period (05 §8) is not built.
    - **The screen.** The tray stands in the request row's place: every owned piece as a picture button (72 px, 12 px apart, paged, never scrolled), ringed when it is on the island. A tap takes a piece in hand and the island offers the plots where it fits (the plot buttons of building); a piece on the map can also be pressed and dragged, and snaps to the nearest offered plot. The tray, the decor layer of the map and the naming sheet are separate chunks, loaded when first needed.
  - **The island's name (I01 part 4, `island/naming`).** `GameData.island` gains an optional `names: { name; say; welcome }[]` (§5.8; `game/island.yaml`): the names a child may give the island, plain names made from things on it ("Shell Island", "Lantern Island", "Stone Island", "Garden Island", "Lighthouse Island", "Boat Island"), each with its spoken lines (`game.island.name.<name>`, `game.island.welcome.<name>`), because free text is never read aloud (03 §8.4). The compiler checks that each name is listed once and that its lines exist (V02, V16). While `IslandState.name` is null the island's sign offers the names; choosing one writes `island.named { name }` unless a name arrived meanwhile. The name shows beside the child's, and each child is welcomed by name once per device. A name the game data no longer lists stays the island's name, without a line. The step does not block the requests; onboarding (OB1) can call it.
  - **Wind-down (I01 part 4, `island/recap.ts`).** The sunset shows and says what the child made in the session (`material.produced` of its `sessionId`, as the Storehouse's piles) and built since it began (the child's `building.placed`, `building.upgraded` and `road.extended`), then the goodbye, as one `sayPhrases` line; with nothing made or built, the goodbye alone. The picker returns `SUNSET_MS` after the recap has been said (or on "Okay").
  - **The Collection Book and arrivals (#25 slice 1; `island/book`, `island/met.ts`, `island/ArrivalCard.tsx`).** No `packages/shared` type changes, no new event and no projection change.
    - **Met has one source:** `livesOnIsland(resident, island)`, true for a starter buddy or a key of `IslandState.residents`. The planner's `workshopCapabilities` and the book both read it, so the book never shows as not met a Pebbling that can ask, nor as met one that cannot. Only the settle pass (`settleResidents`, after a build, an upgrade, a road stone and when the island opens) writes `resident.arrived`; `book.test.ts` guards that, and that no random source decides it.
    - **The book** (lazy; the home's corner button after Decorate, `ui.book.open`) is a full-screen dialog with four chapter tabs (0–10, 11–20, the tens and the Hundred Whale, part/clock/coin). Each chapter is one screen of stitched tiles in number order, never scrolled. A met tile draws the Pebbling fitted to its stitch (`InkFit` crops a drawing to its ink) over its name. A tile not met yet shows the Pebbling's felt shape (no face, no name) over ONE cue read from its own `arrival` rule (`arrivalCue`: the building at the level that brings it, the road stone's numeral, or the ferry); nothing is locked or badged. A page shows the Pebbling large, its home and its favourite buildings as stitched patches with one picture mark each, and a paired page-turn pill (off at the ends, no wrap). The book is silent: only its listen button speaks, first the name and `hello`, then `likes`, `dislikes` and `home` on later taps (never `thanks`).
    - **The arrival moment:** `useArrivals` diffs `IslandState.residents` after the island's first value. `useIslandBuild` records the residents the settle pass after each of this tablet's own writes (a build, an upgrade, a stone) wrote (`settleResidents`' `onArrived`, passed through `placeBuilding`, `upgradeBuilding` and `layNextStone`: `broughtHere`); newcomers seen while such a write runs are decided when it ends. A newcomer this tablet brought waits until the home is free (no write, placing, construction, walk, sheet or book), then shows; one that came another way (sync, the island-open settle) shows only if the home is free at that instant and no other card shows or waits, and otherwise only fills the book. Two at once share one card. The card is a modal `<dialog>` with one focused button (Escape, Enter or a tap anywhere closes it; the focus goes back), says the first one's `hello` once (stopped if the card goes first), goes after `ARRIVAL_MS` (4 s), and tucks toward the book button once (reduced motion: it just goes). The book button is off while the home is busy or the road is counted.
    - **Fit:** `bookFit.browser.test.tsx` (all 43 pages, both age modes, the three viewports), run in `stories (fit K)`.
  - **The weekly jar, mastery badges and the home's moments (#25 slice 2; `runner/weeklyGoal.ts`, `island/badges.ts`, `island/homeMoments.ts`, `island/WeeklyJar.tsx`).** No new event, no projection change.
    - **One shell per helped Pebbling:** the runner's `finish` writes `request.completed` and `goal.progress { weekStart, delta: 1, requestId, target }` (`target`: the child's `weeklyGoal` at the write) in one `appendBatch` when the request has at least one item, however it ended. `weekStart` is the Monday of the family's local week (`weekStartOf`, `packages/shared/src/week.ts`). A strand's mini-placement played in a request's place writes its shell with the card's payment, once per placement; one left open by a reload gets it with the completion the next plan's settle writes (`settleStrandPlacements`), and one completed by its last answer but never ended (neither payment nor shell) gets its shell there too, in the week it was completed. Every batch guards the shell with `shellGuard` (`runner/weeklyGoal.ts`): it refuses a second shell for the same request and child (a retry, a second runner), and reads the week's shells before this one, so whether this shell filled the jar is decided with the write. Only these write `goal.progress` (a source guard test).
    - **The jar** (the home's corner after the Book) has room for `min(10, weeklyGoal)` shells and shows the fold's `progress` only when its `weekStart` is this week; a tap says what is in it. It is full at its room; more shells leave it full.
    - **Badges:** `settleBadges` writes `collection.unlocked { kind: 'badge' }` for every mastered skill (`masteredAt` set) without one, after each request and when the island opens; it is the only writer of a badge. A skill that later needs review keeps its badge.
    - **Moments:** one queue on the home for the arrival, mastery and full-jar cards: never two at once; after a request at most two (mastery, then the jar, then arrivals), the rest dropped. A request's moments are read after it is written and join the queue when in (the island does not wait). Only fresh mastery by playing has a card: the runner records a skill when the attempt it just wrote is the one that set `masteredAt` (`RequestSummary.mastered`), whichever badge pass writes the badge; an override, a back-fill or a sync has none. A lazy card opens only while the home is still free when its chunk is in.
    - **The pair:** the child's avatar and their buddy are one button in the corner (opens the creator; "You and your buddy, …"); the island's name is read to screen readers only, and the island's sign stands where the family's row is until it is named.
  - **Not here:** parallax and the day/sunset cycle on the island, every road stone showing its numeral, a "learned things" line in the recap (06 §2), decor badges (`placedBy`), the parent's free-build period.
- **Not yet (#21):** AI feedback: the screen registers `onAiFeedback` right after the deterministic line, and it never calls back.

### 5.7 API DTOs (`packages/shared/src/api.ts`)

See 08 §2 for routes. Every request and response body has a Zod schema in `shared`. The API validates with `@hono/zod-validator`; the client parses responses with the same schemas.

### 5.8 Supporting types (`packages/shared/src/*`)

Every type referenced elsewhere in §4–§5 is defined here or in 03 (§5.2 note). Field names are binding. Implementations may add **private** fields (prefixed `_`) but must not change these.

```ts
// ---------- basics ----------
export type Grade = 'K' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | 'HS';
export type AgeBand = '5-6' | '7-8' | '9-10' | '11-12' | '13-14';
export type Recipe = Partial<Record<MaterialId, number>>;            // material → count
export type Plot = [x: number, y: number];                            // island grid cell (12 × 8 in v1)
export type LessonPhase = 'intro' | 'worked' | 'faded' | 'scaffolded' | 'outro';   // 03 §6.2

// ---------- children, profiles, settings ----------
export interface ChildProfile {
  id: ChildId; familyId: FamilyId;
  name: string;                     // first name or nickname; never sent to AI providers
  birthYear: number; grade: Grade;
  advanced: boolean;                // "working above grade": shifts placement priors (04 §5)
  avatar: AvatarSpec;
  picturePasswordHash: string | null; // salted local hash (08 §3)
  guide?: GuideId;                  // the guide the child chose (05 §1, §10); see below
  avatarMade?: true;                // the child has been through the Character Creator (05 §10 step 2)
  skipPlacement?: true;             // the placement adventure is not offered (seeded and test profiles)
  createdAt: number; updatedAt: number; deletedAt?: number;
}
// skipPlacement: optional, absent for every real child. Whether a child has been placed is read
// from the event log (a measured initial placement.completed), never from the profile; this flag
// only keeps the adventure away from profiles that must start on the island (the shared test
// profile, the e2e seed). Readers that do not know it strip it (z.object).
// avatarMade: optional like guide, set when the child taps Done in the creator (changed or not),
// with the same rule: updatedAt moves past now and the row's stamp, so it syncs with the profile
// (whole-document LWW), offline included; readers that do not know it strip it (z.object). A live
// profile without it opens the creator once, after the guide chooser, on its stored look. The look
// itself is `avatar`; each change the child confirms also appends one `avatar.updated` event
// ({ avatar, source: 'creator' | 'photo-suggestion' }) for the log. Leaving the creator (Home, the
// wind-down after Done or Home, a reload) writes nothing.
// GuideId = string (kebab id from the ui guide registry: 'shelly', '22'). Optional, so existing
// profiles, backups and older devices stay valid with no migration: a profile without it shows the
// guide chooser before the child's next session. Choosing sets it and moves updatedAt past both now
// and the row's own stamp, so it syncs with the profile (whole-document LWW, 08 §4), offline
// included. An id this build does not know (chosen on a newer device) is kept and drawn as the
// first guide.
export interface ChildContext {     // what pure engine functions need about a child
  childId: ChildId; grade: Grade; ageBand: AgeBand; advanced: boolean;
  isK: boolean;                     // grade === 'K' → K columns of 04 tables
  settings: ChildSettings;
}
export interface FamilySettings {
  'ai.feedback': boolean;  'ai.feedbackMode': 'phrases' | 'text';
  'ai.avatarPhoto': boolean;  'ai.parentSummary': boolean;   // all AI flags default false (07 §8.6)
  music: boolean;
  volumes: { voice: number; sfx: number; music: number };      // 0..1
  voiceRate: number;                                           // 0.8..1.2, applies to Web Speech + playbackRate
  freeBuildAfterSession: boolean;                              // 05 §8
  timezone: string;                                            // IANA, for weekly goals and quiet hours
}
export interface ChildSettings {
  sessionMinutes: number;           // 5..30; default K 10, G1–2 15, G3 20 (04 §6.1)
  dailyCapMinutes: number | null;
  quietHours: { start: string; end: string } | null;           // "HH:MM" local
  timedChallenges: boolean;         // ignored (always off) when isK
  captions: boolean;                // default: K false, G1+ true
  tapOnly: boolean; snapRadiusPx: number;                      // 06 §7 motor settings (default false, 48)
  speakOnTap: boolean;              // tapping numbers/coins speaks names; K button labels (default false, owner 2026-12-04)
  weeklyGoal: number;               // requests per week (default K 5, G1+ 6)
}
// Dexie/D1 settings documents: key "family" → FamilySettings; key "child:<childId>" → ChildSettings.
// LWW per whole document by updatedAt (08 §4). Defaults are filled by `withSettingDefaults()`.

// ---------- avatar (05 §9, 07 §4) ----------
export interface AvatarSpec {
  skinTone: `s${string}`;           // 's01'..'s12'
  faceShape: string;  hairStyle: string;  hairColor: string;     // option ids from shared/avatar/options.ts
  eyeShape: string;  eyeColor: string;  eyebrows: string;
  glasses: string | null;  freckles: boolean;  beautyMark: boolean;
  top: string; topColor: string; bottom: string; bottomColor: string; shoes: string; shoesColor: string;
  hat: string | null; accessory: string | null;                  // unlockable
  buddy: ResidentId;                                             // starter Pebbling
}
export type AvatarSuggestion = Pick<AvatarSpec,
  'skinTone' | 'hairStyle' | 'hairColor' | 'eyeColor' | 'eyebrows' | 'glasses' | 'freckles'>; // 07 §4 output

// ---------- game data (authored in packages/content/game/*.yaml → dist/game.json) ----------
export type UnlockRule =
  | { start: true }
  | { all: UnlockRule[] } | { any: UnlockRule[] }
  | { skill: SkillId; atLeast: 'ready' | 'practiced' | 'mastered' }      // satisfied when ANY child reaches it
  | { skillKind: Skill['kind']; atLeast: 'practiced' | 'mastered' }       // any skill of that kind, any child
  | { minGrade: Grade }                                                    // any child's profile grade ≥
  | { masteredCount: number }                                             // any single child
  | { building: BuildingId; level?: 1 | 2 | 3 }
  | { roadLength: number } | { residentCount: number };
// Unlocks are FAMILY-WIDE: once satisfied, the building/workshop is available to every child.

export interface GameData {
  materials: { id: MaterialId; name: NarrationKey; art: string }[];
  buildings: BuildingDef[];
  residents: ResidentDef[];
  decor: { id: DecorId; art: string; footprint: [number, number]; source: 'starter' | 'project' | 'festival' | 'gift' | 'puzzle' }[];
  outfits: { option: string; unlock: UnlockRule }[];             // avatar options that start locked
  island: { grid: [12, 8]; rings: { plots: Plot[]; unlock: UnlockRule }[];
            road: { n: number; plot: Plot }[];                     // stone n → plot (n up to 1000)
            names?: { name: string; say: NarrationKey; welcome: NarrationKey }[] }; // names a child may give the island (05 §10 step 3)
  festivals: { id: string; kind: 'festival' | 'storm-watch'; everyDaysOfPlay: number; rewardDecor: DecorId[] }[];
}
export interface BuildingDef {
  id: BuildingId; kind: 'workshop' | 'home' | 'storehouse' | 'landmark' | 'project';
  workshopId?: WorkshopId;          // kind 'workshop'
  art: string; footprint: [number, number];
  unlock: UnlockRule;
  levels: { level: 1 | 2 | 3; recipe: Recipe; unlocks: string[] }[];  // level 1 recipe = build cost
  shared?: boolean;                 // co-op project needing both children's materials (05 §6)
}
export interface ResidentDef {
  id: ResidentId; name: string; species: string; number: number | null; // quantity shown in the shell (05 §5)
  family?: 'tens' | 'hundreds' | 'fraction' | 'clock' | 'coin';
  palette: string; lines: NarrationKey[];  affinity: WorkshopId[];
  arrival: { via: 'start' | 'home' | 'ferry'; home?: BuildingId; unlock: UnlockRule };
  starterBuddy: boolean;
}

// ---------- projections ----------
export interface IslandState {
  name: string | null;
  ringsUnlocked: number;  roadLength: number;
  buildings: Record<string /*instanceId*/, { buildingId: BuildingId; plot: Plot; level: 1 | 2 | 3; placedBy: ChildId | null; ts: number }>;
  decor: Record<string /*instanceId*/, { decorId: DecorId; pos: Plot; placedBy: ChildId | null; ts: number }>;
  residents: Record<ResidentId, { arrivedTs: number; homeInstanceId: string | null }>;
  projects: Record<BuildingId, { contributed: Recipe; byChild: Record<ChildId, number> }>; // badges only, never shown as scores
  festival: { active: { festivalId: string; startedTs: number; occurrence: number; done: (ChildId | null)[] } | null; completed: number; daysOfPlaySinceLast: number };
  giftsPending: string[];           // gift ids not yet opened (per child filtering in UI)
  milestones: Record<string, { label: string; trigger: UnlockRule; reachedTs: number | null }>;
}
export interface InventoryState { materials: Record<MaterialId, number>; producedByChild: Record<ChildId, Recipe> }
export interface CollectionState {
  residents: ResidentId[];                                   // collected = arrived
  decorOwned: Record<DecorId, number>;
  outfitsUnlocked: string[];                                 // family-wide avatar options
  badges: Record<ChildId, { skillId: SkillId; ts: number }[]>; // mastery moments
}
export interface WeeklyGoalState {
  byChild: Record<ChildId, { weekStart: string /*ISO date, Monday, family tz*/; target: number; progress: number; met: boolean; weeksCompleted: number }>;
} // accumulate-only within a week: progress never decreases

// ---------- learner model (04) ----------
export interface SkillGraph {
  contentVersion: string;
  skills: Record<SkillId, Skill>;  templates: Record<TemplateId, ItemTemplate>;
  nodes: SkillId[];                                        // topological order
  prereqs: Record<SkillId, SkillId[]>;  dependents: Record<SkillId, SkillId[]>;
  encompasses: Record<SkillId, Record<SkillId, number>>;
  depth: Record<SkillId, number>;  descendants2: Record<SkillId, number>;
  roots: SkillId[];  gateways: SkillId[];
  templateStats: Record<TemplateId, { min: number; p10: number; median: number; p90: number; max: number; distinct: number }>;
}
export interface RatedAttempt {
  ts: number; sessionId: string; correct: boolean; hinted: boolean;
  format: ItemFormat; tier: Tier; representation: Representation;
  latencyMs: number; context: AttemptPayload['context'];
}
export interface SkillState {
  theta: number; n: number;                                  // 04 §2.1
  recent: RatedAttempt[];                                    // last 10 first attempts counted as evidence
  assumed: boolean;  override: 'mastered' | 'reset' | null;
  practicedAt: number | null;  fluentAt: number | null;  masteredAt: number | null;
  memory: { intervalDays: number; lastReviewTs: number; dueTs: number; reps: number;
            reviewsPassed: number[] /*ts*/; consecutiveFails: number } | null; // null until practiced
  atRiskDueTs: number | null;                                // failure propagation (04 §4)
  misconceptionHits: { id: MisconceptionId; ts: number }[];  // within the last 10 attempts
}
export interface LearnerState {
  modelId: string; childId: ChildId;
  thetaG: number; nTotal: number;
  skills: Record<SkillId, SkillState>;                       // absent = never touched (status from graph)
  successOffset: number;  recentFirstTry: boolean[];         // rolling controller, last 20 (04 §2.4)
  placement: { prior: PlacementPrior | null; strandsPlaced: StrandId[]; inProgress: string | null };
  sessionsSeen: number;
}
export interface PlacementPrior { p: Record<SkillId, number>; assumed: SkillId[] }
export interface DueReview { skillId: SkillId; dueTs: number; retrievability: number; depth: number; atRisk: boolean }
export interface WorkshopCapability {
  workshopId: WorkshopId; formats: ItemFormat[]; strands: StrandId[];
  available: boolean;                                        // built (family-wide)
  residents: ResidentId[]; produces: MaterialId[];
}

// ---------- in-session adaptation (04 §6.4) ----------
export interface AdaptInput {
  state: LearnerState; graph: SkillGraph; child: ChildContext; now: number;
  request: PlannedRequest; doneTaskIds: number[];            // indexes into request.tasks already presented
  last: { task: PlannedTask; result: CheckResult; attemptNo: number; hintsUsed: number; latencyMs: number };
  signals: { wrongInLast4: number; rapidWrongTaps: number; longIdles: number };
  tierOverrides: Partial<Record<SkillId, Tier>>;
  elapsedMs: number; budgetMs: number;
}
export type AdaptDecision =
  | { action: 'retry'; hintLevel: 1 | 2 | 3 | 4 }
  | { action: 'show-solution' }                             // second wrong: narrate worked solution, move on
  | { action: 'continue'; tierOverrides?: Partial<Record<SkillId, Tier>>; insert?: PlannedTask[] }
  | { action: 'confidence-then-offer-break'; insert: PlannedTask[] }
  | { action: 'end-request'; reason: 'frustration' | 'wind-down' | 'complete' };
// plus side effects returned on any decision:
//   queueRemediation?: { skillId: SkillId; misconceptionId: MisconceptionId }  (next request becomes the remediation lesson)

// ---------- runner ----------
export type PresentedItem = Omit<GeneratedItem, 'answer'>;   // the UI never sees the answer
export type RunnerTask =
  | { kind: 'lesson-step'; skillId: SkillId; templateId: TemplateId; phase: LessonPhase; example: number; step: number;
      narration: NarrationKey; vars: Record<string, string | number>; widget: WidgetConfig; demo: WidgetAction | null; childStep: boolean }
  | { kind: 'item'; task: PlannedTask; item: PresentedItem; attemptNo: number; hintLevel: number; tier: Tier };
export type AiFeedbackLine =
  | { mode: 'phrases'; parts: ({ id: string } | { number: number })[] }   // phrase ids are `ph.*` narration keys
  | { mode: 'text'; text: string };

// ---------- event payloads (EventPayloads[T]) ----------
export interface EventPayloads {
  'session.started':   { sessionId: string; budgetMinutes: number; trigger: 'child' | 'parent' };
  'session.ended':     { sessionId: string; reason: 'wind-down' | 'child-exit' | 'abandoned' | 'daily-cap' | 'quiet-hours';
                         activeMs: number; mathMs: number; items: number };
  'attempt':           AttemptPayload;
  'hint.used':         { sessionId: string; skillId: SkillId; templateId: TemplateId; seed: number; level: 1 | 2 | 3 | 4 | 5 }; // HintStep.level (03 §5.8)
  'lesson.step':       { sessionId: string; skillId: SkillId; templateId: TemplateId; phase: LessonPhase;
                         example: number; step: number; actor: 'demo' | 'child'; outcome: 'done' | 'demo-corrected' | 'skipped' };
  'placement.probe':   { placementId: string; strand: StrandId | null; skillId: SkillId; templateId: TemplateId; seed: number;
                         correct: boolean; skipped: boolean; latencyMs: number; posterior: number };
  'placement.completed': { placementId: string; strand: StrandId | null /* null = initial */; posterior: Record<SkillId, number>;
                         assumed: SkillId[]; items: number; reason: 'converged' | 'budget' | 'frustration' };
  'skill.override':    { skillId: SkillId; to: 'mastered' | 'reset' };
  'placement.reset':   { resetId: string };   // envelope childId = the child; unknown to builds before #23 slice 5
  'request.accepted':  { sessionId: string; requestId: string; residentId: ResidentId; workshopId: WorkshopId; taskCount: number };
  'request.completed': { sessionId: string; requestId: string; workshopId: WorkshopId; items: number; firstTryCorrect: number;
                         endedEarly: boolean };
  'material.produced': { sessionId: string | null; requestId: string | null; workshopId: WorkshopId | null; materials: Recipe };
  'material.spent':    { materials: Recipe; purpose: { kind: 'build' | 'upgrade' | 'project' | 'decor'; ref: string } };
  'building.placed':   { instanceId: string; buildingId: BuildingId; plot: Plot };
  'building.upgraded': { instanceId: string; level: 2 | 3 };
  'decor.placed':      { instanceId: string; decorId: DecorId; pos: Plot };
  'decor.moved':       { instanceId: string; pos: Plot };
  'decor.removed':     { instanceId: string };
  'island.named':      { name: string };                       // first child names it (05 §10); later events win (LWW)
  'road.extended':     { to: number };                         // Road Crew; projection keeps the max
  'resident.arrived':  { residentId: ResidentId; homeInstanceId: string | null; via: 'start' | 'home' | 'ferry' };
  'collection.unlocked': { kind: 'resident' | 'decor' | 'outfit' | 'badge'; id: string };
  'festival.started':  { festivalId: string; kind: 'festival' | 'storm-watch'; occurrence?: number }; // occurrence: the family's n-th weekly event (1, 2, …); optional only in logs older than #25 slice 3
  'festival.completed': { festivalId: string; rewardDecor: DecorId[]; occurrence?: number };
  'festival.item':     { festivalId: string; occurrence: number; itemId: string };  // one finished item of the weekly event, by childId; itemId unique per item (#25 slice 3)
  'gift.left':         { giftId: string; toChildId: ChildId | null; decorId: DecorId | null; message: string | null /* ≤ 140 chars, spoken via sayText */ };
  'gift.opened':       { giftId: string; openedBy?: ChildId };  // envelope childId null since #25 slice 4 (a child's deletion never re-wraps a family gift); openedBy names the opener; older events name it as the envelope's childId
  'milestone.defined': { milestoneId: string; label: string; trigger: UnlockRule };
  'milestone.reached': { milestoneId: string; label?: string; trigger?: UnlockRule };  // label and trigger: the definition it was reached under (#25 slice 4 review); a reached milestone keeps them, so a later edit never renames what the child earned
  'milestone.removed': { milestoneId: string };  // the parent took it down; later events never revive it (#25 slice 4)
  'goal.progress':     { weekStart: string; delta: 1; requestId: string; target?: number /* weeklyGoal when earned; absent before #23 */ };
  'avatar.updated':    { avatar: AvatarSpec; source: 'creator' | 'photo-suggestion' };
  'avatar.suggestion': { suggestionId: string; action: 'offered'; look: AvatarSuggestion }
                     | { suggestionId: string; action: 'withdrawn' | 'used' | 'kept' };  // strict (F10)
  'ai.feedback.shown': { attemptEventId: EventId; mode: 'phrases' | 'text'; textHash: string;
                         aiMisconceptionId: MisconceptionId | null; confidence: number };
  'child.deleted':     { childId: ChildId };                   // envelope childId = null
}
```

*As built (owner's decision, 2026-12-04):* `speakOnTap` defaults to **false** for every child and grade, and it is the one switch for both kinds of tap speech: the tapped thing's name and K mode's spoken button labels. `ChildUi` passes each child's stored value to `UiProvider` (off until it has loaded); screens outside a child's route use `UiProvider`'s default, also false. No child settings document is written at setup, so existing families read the new default with no migration. A tap whose only purpose is to hear (the speaker, a speech bubble, a number display, a given term, a label that is no answer) speaks whatever the setting says.

`WidgetAction` and `InteractionEvent` are defined in 03 §5.1. **F01 acceptance:** every type above, plus 03's referenced types, exists in `packages/shared` with a Zod schema (`eventSchemas`, `settingsSchemas`, `gameDataSchema`, `avatarSpecSchema`, …) before any wave-1 issue starts.

### 5.9 How the contracts are declared in `packages/shared` (F01, 2026-11-18)

The rules F01 followed. Later PRs keep them.

- **Every data type has a schema** named `<camelCaseType>Schema` (`skillSchema`, `widgetConfigSchema`, `eventEnvelopeSchema`, …) and a compile-time `assertType<Equals<z.infer<typeof schema>, Type>>` next to it. A schema that drifts from its interface fails `pnpm typecheck`. Interfaces whose members are functions (`LearnerModel`, `TaskRunner`, `RunnerFeedback`, `AudioManager`, `WorkshopProps`) are types only.
- **Ids are plain `string` aliases**, not brands, so fixtures and YAML stay ergonomic. `NarrationKey` is not branded either. The schemas enforce each grammar (§4.1, 03 §8.1) at every trust boundary. `newId()` returns a UUIDv7.
- **Module map:** `ids`, `strands`, `items` (03 §5.1–§5.2, all 39 `WidgetConfig`s, `ParamSpec`, `GeneratedItem`, `FORMAT_DEFAULT_REPRESENTATION`, and the 03 §5.5 summary table `FORMAT_SUPPORT`, E1), `content` (`Skill`, `ItemTemplate`, lesson and misconception specs, narration entries and `NarrationJson`), `basics`, `profiles`, `settings`, `avatar`, `gamedata`, `projections`, `learner`, `planner`, `runner`, `audio`, `workshop`, `events`, `api`. 03 names `packages/content/src/schema/*` for some of these. Per §2 they live in `shared`.

Contract adjustments made while declaring §4–§5 (none renames or removes a field):

| # | Change | Why |
|---|---|---|
| F1 | `WorkshopDefinition<TComponent = unknown>`, with `load: () => Promise<{ default: TComponent }>`. `apps/web` uses `WorkshopDefinition<React.ComponentType<WorkshopProps>>`. | `shared` must not import React (§2). |
| F2 | `AdaptDecision = AdaptAction & AdaptSideEffects`. `AdaptAction` is the five-variant union as written; `AdaptSideEffects = { queueRemediation?: { skillId; misconceptionId } }`. | Encodes "side effects returned on any decision". |
| F3 | The envelope schema is strict: unknown envelope keys are rejected, the optional `clientTs` is allowed, and `v` is the literal `1`. Payloads of known types are validated with unknown fields stripped. Events of unknown types (`type` matching `^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)*$`, payload a JSON object) parse opaquely through `anyEventEnvelopeSchema` / `parseEventEnvelope`, and are stored and relayed unchanged. Inbound events (the sync push and backup import) use `inboundEventEnvelopeSchema`, which also enforces the 8 KB payload cap (08 §4) on the raw payload's UTF-8 size before unknown fields are stripped. The sync response uses `anyEventEnvelopeSchema`. | Makes §4.2's forward-compatibility rule executable. There are 31 event types (`EVENT_TYPES`). |
| F4 | `settingsKey()` / `parseSettingsKey()`, `SettingsDocument` (`{ key: 'family'; value: FamilySettings; updatedAt } \| { key: \`child:${ChildId}\`; value: ChildSettings; updatedAt }`), and `withSettingDefaults({ kind: 'family', value?, timezone? })` / `withSettingDefaults({ kind: 'child', value?, grade })`. Family defaults where the spec is silent: `music: true`, volumes voice 1 / sfx 0.8 / music 0.5, `voiceRate: 1`, `freeBuildAfterSession: false`, `ai.feedbackMode: 'phrases'`, timezone from the caller (default `'UTC'`). Grades above G3 reuse the G3 child defaults. | §5.8 names `withSettingDefaults()` without a signature. |
| F5 | API DTOs (§5.7, 08 §2) are concrete in `api.ts`, with an `apiRoutes` table (method, `/api` path, auth `none \| setup \| pair-code \| parent \| device`, request and response schemas) for contract tests. Choices the spec left open: the avatar photo travels as JSON base64 (`{ photo: { mediaType, data } }`), because mutating routes require `application/json` (08 §3). AI routes answer `200` with `{ feedback \| suggestion \| summary: … \| null }`, where `null` means "use the deterministic fallback". The device token is 32 bytes base64url (43 characters). The backup file is `{ format: 'number-island-backup', formatVersion: 1, exportedAt, familyId, events, settings, profiles }`. The stable error codes are `ApiErrorCode`. | 08 §2 lists the routes but not every body. S01, AI1, AI2 and P01 implement against these and may refine them under this section's rule. |
| F6 | `/api/health` keeps 08 §2's boolean `ai` flags. Reporting the effective model (07 §1) is left to AI1, which adds it to `healthResponseSchema`. *AI1 (#21, server slice):* `ai.<feature>` is true when the feature can run (valid configuration and its provider's key; the family's switch is not health's business). The new optional `aiModels: { feedback, vision, summary }` gives the model each available feature calls now (the fallback while the primary is remembered as unavailable for an hour), or null. `AI_HELPER_NAME` (`'Glim'`) in `api.ts` is the helper's one name for the server prompt and the client. | Keeps the F01 shape minimal; optional so older clients and servers still parse. |
| F7 | **AI consent, server-side (AI1, #21).** *New route* `POST /api/ai/consent`, parent only. Its body is `AiConsentRequest { feedback, parentSummary, avatarPhoto }` (strict booleans), and it returns `OkResponse` (`apiRoutes.aiConsent`). The server stores the consent in the `settings` table under the key `server:ai-consent`. That key is not a settings-document key: `/sync` rejects it on push, `readSettings` never returns it, and backups do not carry it, so after a restore the family consents again. An AI feature calls a provider only while **both** the consent and the synced family switch (`ai.feedback`, …) are on. Turning either off stops it at once; the switch is still the immediate kill switch from any device. *Client (a later #21 slice):* where the parent turns AI on in setup or settings, it posts the consent with its parent session. | 08 §8 makes AI settings parent-only, but `/sync` lets any paired device write the family document. Without this route, a device alone could start sending data to a provider. |
| F8 | **AI helper, client and content gate (AI1, #21 slice 2).** (a) `/api/health` gains the optional `aiBudget: { monthlyUsd, left }`: the monthly cap (`AI_MONTHLY_BUDGET_USD`) and whether any of it is left; the amount spent is never sent. (b) `AI_TEXT_MAX_CHARS` (110) in `api.ts` is the longest text line: the feedback prompt asks for it, the validator refuses a longer line (`too_long`) and the client drops one as a backstop. It is what the helper's bubble shows at 16 px. (c) The feedback route reads a request against `apps/api/src/ai/feedback/content-table.gen.json` (written by `pnpm ai:table` from the built content; a content-check test fails when it is stale). An unknown skill, misconception or phrase id, or a word the content cannot produce (besides math and number words), gets `{ feedback: null }` with no provider call. The server sends its own skill name and misconception descriptions. Digits pass this gate; the personal-data screen still reads them. A name that is a content word does not trip the personal word screen. (d) The setup wizard and Settings post the consent (F7) before writing the family switch on; Settings writes the switch off before withdrawing it. | (a) Settings must not offer a switch that cannot work. (b) A line paid for and then dropped costs money and shows nothing. (c) The server cannot trust a tablet's copy of the content, and ordinary words used as names (Will, May) must not silence a family. |
| F9 | **Weekly summary (AI1, #21 slice 3).** (a) `ParentSummaryRequest` carries ids and numbers only (`ageBand, grade, weekStart, skillsMastered, skillsInProgress, upcomingSkills: SkillId[], misconceptions: { id, count }[], minutes, accuracyBand, mathDensity`), strict: the server looks up skill names and misconception descriptions by id in its content table and answers `{ summary: null }` for an id it does not have. `skillRefSchema` is removed. (b) `AiConsentRequest` fields are optional (at least one): the server merges the change into the stored consent, so turning one feature on or off leaves the others as they were; `aiConsentSchema` is the full stored record. (c) The API Worker exports a `scheduled` handler (cron `17 3 * * *`) that deletes `ai_cache` rows older than 30 days. (d) The cap of new summaries is per family and week, at most the number of children not deleted (`ai_usage` row `summary.week`), inside the monthly budget. | The tablet must not send text a server would pass on (a name typed into a skill name); one feature's switch must not withdraw another's consent; retention must not wait for a later write. The server cannot tell which child a request is about. |
| F10 | **A look from a photo (#24).** (a) *New event* `avatar.suggestion`, by `childId`, strict on both sides (an extra field, inside `look` too, is rejected on push): `{ suggestionId, action: 'offered', look: AvatarSuggestion }` (every value from the creator's option enums, `avatarVisionLookSchema`) from the parent page, then one of `withdrawn` (the parent took it back), `used` (the child tapped Done; an `avatar.updated` with source `photo-suggestion` comes with it, unless the look equals the stored one) or `kept` (the child left the creator). `latestSuggestion` / `waitingSuggestion` in `packages/shared/src/avatar/suggestion.ts` fold them; an offer older than 14 days no longer waits. The creator opens on a waiting look only at the child's arrival on the island home. (b) `AvatarFromPhotoResponse` is `{ suggestion: AvatarSuggestion \| null, triesLeft, refused: 'tries' \| null }`. (c) `ai_usage` gains the zero-cost feature `vision.day` (day = the family's local date) for the daily tries. | A settings or profile field would be stripped by an older reader's whole-document write; an event of an unknown type is stored and relayed untouched, and an older build ignores it. The parent never writes the child's look. |

Known gaps for later issues (deliberately not changed by F01):

- ~~03 §5.7 filters misconception rules by the item's generator, but `GeneratedItem` has no `generator` field.~~ Resolved by E01 (E3).
- ~~`HintStep.level` is 1–5 (03 §5.8), while `hint.used.level` and `AdaptDecision.retry.hintLevel` are 1–4.~~ Resolved by E01 (E2).
- 07 §2's feedback cache key includes the template, but the feedback request carries no `templateId` (AI1).

Contract adjustments made by E01 (2026-11-18):

| # | Change | Why |
|---|---|---|
| E1 | **`FORMAT_SUPPORT` moves to `shared`.** The 03 §5.5 summary table (`FormatSupport`: representations or `'any'`, tiers, demo-mode ops, answer kinds), `AnswerKind` (= `AnswerSpec['kind']`), `DISTRACTOR_FORMATS` and `formatRendersRepresentation` move from `packages/content/src/formats.ts` to `packages/shared/src/items/formats.ts`, with `formatSupportSchema` and `answerKindSchema`. `packages/content` imports them from `shared` and no longer re-exports them. No field changes. | The content compiler (V11, V21) and the engine (the 03 §9.4 property test's tier and answer-kind checks, and the test-out answer-kind recheck in `tools/content-check`) both read it. Cross-package types live in `shared` (§2). |
| E2 | **`hint.used.level` is `1 \| 2 \| 3 \| 4 \| 5`**: the `HintStep.level` of the rung used (03 §5.8), so level 5 (show-me) is logged too. `AdaptDecision.retry.hintLevel` stays `1–4`: level 5 is the separate `show-solution` action (04 §6.4), which the runner logs as a `hint.used` with level 5 when it plays the worked solution. A ladder with fewer than three template hints skips levels but keeps each rung's number. | Additive: every event valid before stays valid. One scale for the ladder, the event and the runner. |
| E3 | **`GeneratedItem` gets no `generator` field.** The engine resolves an item's generator by its own `templateId` (`templateId` → `ItemTemplate.generator`), only in the templates passed to `initContent` (03 §5.3). Nothing else (no earlier `generateItem` call) feeds the lookup, so `checkResponse` depends only on the item, the response and the content binding. When the id is not bound, no misconception rule applies (03 §5.7), and correctness and feedback are still decided from the item. | Items stay as specified, and templates are already bound everywhere items are checked. No type change. |

Contract adjustments made by S01 (2026-11-18), closing the last two gaps F01 left to it:

| # | Change | Why |
|---|---|---|
| S1 | **Per-event sync rejection.** `SyncResponse` gains a required `rejected: SyncRejection[]` (`{ id: EventId \| null; index; code: ApiErrorCode; message }`, schema `syncRejectionSchema`). The server parses the body with `syncRequestIngressSchema`: `syncRequestSchema` with each `events` entry left raw, and the array still capped at 500. It then validates each entry on its own with `inboundEventEnvelopeSchema`. An event that fails validation (`validation_failed`), exceeds 8 KB (`payload_too_large`), names another family (`unknown_family`), is a device-pushed `child.deleted` that does not replay a tombstone the server already holds (`forbidden`, see S2), or reuses an id another family holds (`conflict`) is listed in `rejected` (ordered by `index`), and the rest of the call succeeds. `index` is its position in the request's `events`, and `id` is set when the pushed id is a valid `EventId`. `syncRequestSchema` is unchanged: it stays what a correct client sends. Clients treat a rejection as permanent and stop re-pushing that event. | With whole-call failure, one malformed event would wedge a device's sync forever, because the client keeps re-pushing it. |
| S2 | **Tombstone emitter.** *New* `child.deleted` events are created only by the server, from `DELETE /children/:id` (parent-gated). Their envelope is `{ childId: null, deviceId: familyId, payload: { childId } }`: the family id serves as the server's pseudo-device id, which never equals a real device's id, so every device pulls it. `ts` is the server time and `contentVersion` is the API's. Existing tombstones may be replayed. (a) The parent-authorized `POST /import` restores the tombstones in a backup and applies them (it purges those children). A backup from another family id is re-homed, and its tombstones take the current family id as `deviceId`. (b) `/sync` acknowledges, in `accepted`, a pushed `child.deleted` only as an idempotent relay: the server must already hold a `child.deleted` event with the same id in the authenticated family. Any other device-pushed `child.deleted` is rejected as `forbidden` (S1), including one whose id matches a stored event of another type, so a device cannot bypass the parent gate. (c) After the purge, events, settings documents and profiles that devices push for a deleted child are acknowledged (the events appear in `accepted`) but not stored, so stale devices stop re-pushing them and cannot resurrect the child. No type changes. | 08 §2/§4 named the event but not its author or `deviceId`. |

Contract adjustment made by D01 (#15, clamp convergence, 2026-11-18):

| # | Change | Why |
|---|---|---|
| S3 | **Clamp echo.** `SyncResponse` gains a required `clamped: SyncClampedEvent[]` (`{ id: EventId; ts; clientTs? }`, schema `syncClampedEventSchema`, at most 500). For every pushed event in `accepted` that the server stores, tombstone relays included, it holds the stored `ts` and `clientTs` when they differ from the pushed copy's, in `accepted` order. Only a stored copy of the same event counts, judged by the rules that accepted the push: the same type and child, or, for a tombstone relay, the same deleted child. A row holding the id for another event is never echoed. Usually that is this push's 08 §4 clamp. It can also be the copy an earlier push stored under that id, for example when a device re-pushes after losing a response, or pushes an id again with another `ts`. A deleted child's events are acknowledged but not stored (S2), so they are never listed. The server reads the values back after its insert, so they are exactly what other devices pull. The client replaces its local copy's `ts` and `clientTs` with them (dropping `clientTs` when absent) and rebuilds its projections. Folds keep ordering by the server-bounded `ts` and never by `clientTs` (§4.3). | The pull never returns a device its own events and the push acknowledged ids only, so a device that pushed an event dated more than 24 h ahead kept folding the unclamped `ts` and never converged with the family's other devices. |

Contract adjustment made by #50 (per-voice clip sets, 2026-11-18):

| # | Change | Why |
|---|---|---|
| V1 | **Voice-qualified clip ids.** *New* `voiceClipId(clip: ClipId, voice: NarrationVoice): ClipId` in `packages/shared/src/audio.ts`: the clip id unchanged for `narrator`, `<voice>:<clip>` otherwise. The manifest shape and `ClipId` stay as they were, and every existing id is the narrator's. The AudioManager tries a clip-set word in the line's voice before the narrator's (§5.5). | 03 §8.3 renders clip sets once per voice, but the clip ids carried no voice, so the guide's and Glim's lines stitched numbers in the narrator's voice (07 §3). |

Contract adjustment made by K01 (#11, constructed practice for position words, 2026-11-19):

| # | Change | Why |
|---|---|---|
| K1 | **`shape-compose` at the pictorial tier.** `FORMAT_SUPPORT['shape-compose'].tiers` is `[C, P]` (was `[C]`; 03 §5.5). Nothing else changes: the config, ops and answers are the same at both tiers. GEO.05.t3 is place-relative at the pictorial tier: the scene is a flat drawing of the anchor and item instead of objects on a table, and the child still drags the item to the named position. **#14 (U05) must render `shape-compose` place-relative at the pictorial tier** (a drawn scene, drag to the named position); `packages/engine/test/fixtures/geo05-t3-pictorial.json` is a generated GEO.05.t3 item to build against. | Only constructed-answer attempts are practiced evidence (04 §3, §7a), and a standard skill needs two formats or tiers among them, one pictorial or abstract (content-check V27). GEO.05's only constructed format is place-relative, so with a concrete-only `shape-compose` it could become practiced only through its test-out. |

Contract adjustment made by K01 (#11, strategy praise, 2026-11-18):

| # | Change | Why |
|---|---|---|
| K2 | **Strategy ids and `detectStrategies`.** *New* `StrategyId` (`strategy.kebab-case`, §4.1) with `strategyIdSchema`, `STRATEGY_ID_PATTERN` and `STRATEGY_IDS` (`strategy.counted-on`, `strategy.made-ten`, `strategy.used-doubles`) in `packages/shared/src/ids.ts`. *New* engine export `detectStrategies(item, r, meta): StrategyId[]` (§5.2), pure and deterministic. It reports strategies only for correct responses, and never when the trace shows `MC.count-all-instead`. Each strategy has a `fb.praise.<name>` line in `narration/common.yaml`. `detectProcessMisconceptions` and `MisconceptionId` are unchanged and stay misconception-only. The detector definitions are in `packages/engine/src/strategies/index.ts` and 03 §5.7. | 03 §5.7 had "a process detector" report strategies, but the only process detector returns `MisconceptionId[]`. A strategy is not a misconception: it must not reach `AttemptPayload.misconceptionIds`, the 04 §6.4 remediation, or the misconception alerts. |

Contract adjustment made by K02 (#17 slice 4d, grade 2 story problems, 2026-11-26):

| # | Change | Why |
|---|---|---|
| K3 | **Two-step bar models.** The `bar-model` `StimulusSpec` (03 §5.1) gains an optional `lower: { parts; whole }`, a second bar drawn under the first, and its amounts may be `null` (only with `lower`): the first step's result, a blank piece both bars share, never told. `stimulusSpecSchema` accepts `null` in `parts` and `whole` and the `lower` object; the story-problem format accepts a `bar-model` scene (1–3 parts a bar, numbers 1–999, at least one `"?"`, a comparison or a second bar but not both, and `null` in both bars or neither). Existing specs are unchanged. | MDA.19's two-step stories show the order of their steps: what is found first feeds the second bar (story.twostep). |

Contract adjustments made by K02 (#17 slice 4c-2, equal shares and function machines, 2026-11-26):

| # | Change | Why |
|---|---|---|
| K4 | **Order place names.** `OrderConfig` gains an optional `cue: 'size' \| 'places'` (03 §5.5). `size`, the default, is the pebble row every existing order item draws. `places` names each slot's place in words (hundreds, tens, ones), for 2 or 3 cards of one digit each (the format refuses anything else). | Digit-card puzzles (PUZ.06): big-to-small pebbles told the child the strategy. |
| K5 | **Pattern-extend tables.** The `table` mode is accepted (03 §5.5). Before this it was refused because the widget had no layout for it. A table has `kind: 'function'`, an empty `sequence` and `palette`, 2–4 rows of distinct inputs, and at least one output shown and one missing. The ops and the `numbers` answer are unchanged. | Input–output machines (ALG.09). |
| K6 | **Grid-parts pictures.** *New* `StimulusSpec` kind `grid-parts` `{ cols; rows; parts: number[][] }` (03 §5.1), with `GridPartsSpec`, `gridPartRect` and the bounds `GRID_PARTS_COLS_MAX` (8), `GRID_PARTS_ROWS_MAX` (4) and `GRID_PARTS_PARTS_MAX` (6). The schema requires every square covered exactly once, by 2–6 rectangles of at least 2 squares each. StimulusView draws it. fraction-pick `fair-or-not` accepts it as its picture. | Equal shares that look different (FRA.16): a pictorial whole cut into parts of different shapes, which the existing `fraction` picture cannot draw. |

Contract adjustments made by K02 (#17 slice 5c, equivalent fractions, benchmarks and equal areas, 2026-11-27):

| # | Change | Why |
|---|---|---|
| K7 | **Two-strip fraction pictures.** The `fraction` `StimulusSpec` (03 §5.1) gains an optional `below: { parts; shaded }`, a second strip of the same whole under the first; the schema allows it only on a `bar` with equal parts, shading at most its parts. StimulusView draws both strips one length, height and left edge, 10 px apart, and names both ("Two strips of the same length, one above the other. The top strip is in 4 equal parts, 3 of them shaded. The bottom strip is …"); it never says whether they match. | FRA.05 (equivalent fractions with models): equal shaded lengths must line up, which one picture of one whole cannot show. |
| K8 | **A box inside a stacked fraction.** A `frac` expression token with `a: 'blank'` or `b: 'blank'` is a number-pad box named `frac-<token index>-a` or `-b` (as `ExpressionView` already rendered it). number-pad's schema counts it among the expression's blanks, in reading order, and the widget draws it once, in the fraction (never again as a loose box). | FRA.05 and FRA.17: a/b = [ ]/d and a/b = c/[ ]. |
| K9 | **Place tolerance on a finer line.** A `fraction-line` `place` answer on shown ticks has tolerance 1/(2·max(b, denominator)) (`placeTolerance`): half a tick space, 1/(2b) on a line in b parts or fewer, so every shipped item keeps its tolerance. The config rule that refused a line in 2b parts or more for a target a/b is removed: the target still sits on a tick, and only its own tick is within the tolerance. | FRA.05 and FRA.17 place 1/2 on a line in fourths, sixths or eighths. |

Contract adjustments made by K02 (#17 slice 6b, time to the minute, elapsed time and change, 2026-11-29):

| # | Change | Why |
|---|---|---|
| K10 | **The minute lens.** `ClockReadConfig` gains an optional `lens: boolean` (03 §5.5). With it the widget draws, to the right of the face, a true magnification of the five-minute stretch of the rim the long hand is in (`kit/ClockLens.tsx`: the face's own drawing scaled about the stretch's middle, so its orientation and curvature are the face's; the two long ticks that bound the stretch, the four minute ticks between, the long hand's tip; nothing numbered), at least 22 px between minute ticks; a ring on the face's rim marks where it looks and a leader, measured from the layout, runs out from the ring and round the outside of the rim to it. Beside a lens the small room draws the face at 268 px (32 px numerals). The lens is an img named "The rim by the long hand, made bigger", and the face of a lens item is named by where its hands point ("The long hand points 2 little marks past the 10. The short hand is between the 9 and the 10."), never the time. Items without `lens` are unchanged. | TIM.03 (to the minute): the face's minute ticks are 13 px apart at 284 px; a whole face with 22 px ticks would be 489 px, more than 960 × 600 holds. |
| K11 | **Find a start time.** `ClockSetConfig.elapsed` gains an optional `before: boolean`: the target is `from` minus `minutes` (`from` is then the end time); the card says "It ends at" and "Back N minutes". On items to the minute (`precision: 1`) or `elapsed` items with no readout, the widget says where each hand points after a turn ("The long hand points 2 little marks past the 4. The short hand is between the 3 and the 4."), never the time; other items are unchanged. | TIM.07 finds a start time; a readout of the child's own setting would echo the answer. |
| K12 | **A timeline in clock time.** `NumberLineJumpConfig` gains an optional `clockHour` (1–12), allowed only on `path: 'timeline'` with `unit: 'min'`: values are minutes after `clockHour`:00; only whole hours are labelled, in clock time ("4:00"); hour ticks are long and the five-minute ticks short (`NumberLineView` `majorEvery`); the target carries a dot like the start, unlabelled; its hops (and worked hops) say "Hop 10", its hopper and its hint say only which dot it is on. Every item that asks the total jump (`thenAsk: total-jump`, including main's difference items) now says the hop, not where it lands: another way of counting up can land on the total (review R1 of #157). | TIM.06 and TIM.07 on a time line: the two times are dots, the hours the only labels, so the duration is never printed. |

Contract adjustments made by K02 (#17 slice 6c, scaled graphs, mass and liquid volume, 2026-11-29):

| # | Change | Why |
|---|---|---|
| K13 | **A two-step difference on a graph.** `bar-graph-read`'s `difference` may list three categories: the answer is the first two together minus the third (`barGraphReadAnswer`). The config check requires the three counts distinct and the first two together greater than the third; two listed categories keep first − second. | `DAT.07` asks "how many more A and B together than C?", a two-step question the format's `two-step` (listed together plus `extra`) cannot ask; distinct counts make a wrong pairing a wrong answer. |
| K14 | **A built bar steps by its scale.** `bar-graph-build` `bars` mode adds one step of `chart.scale` a tap (scale 1: one, as before), and `BUILD_BAR_MAX` (10) counts steps (the axis top ÷ scale), not units; a bars target that is not a multiple of the scale is refused. | `DAT.06` builds bar graphs at scale 2 or 5: one tap a step keeps a bar of 30 at six taps, never thirty. |

Contract adjustments made by K02 (#17 slice 6d, rulers to the quarter inch and line plots in halves and quarters, 2026-11-29):

| # | Change | Why |
|---|---|---|
| K15 | **A told length on an empty ruler.** `MeasureLengthConfig` gains an optional `objectHidden: boolean`, allowed only with `input: 'tap-tick'` and `startOffset` 0: no object is drawn, the ruler runs to `TOLD_RULER_MAX` at the item's precision (7 in at quarters), and the answer is the `placement` of the told length. The slider's value text is the mark's place ("Tick 3 of 4 between 2 and 3"). | `MEA.21`'s second constructed tier: numeral-pick cannot offer a length with a part of an inch. |
| K16 | **Inches built from parts.** A `measure-length` `read` in inches at `precision` 0.5 or 0.25 on `pad` shows whole-inch keys and part chips instead of the digit pad; the response is unchanged (`number`). | A grade 3 child writes 2 ¾, never 2.75; one answer per length. |

Contract adjustments made by K02 (#17 slice 6e, grade 3 quadrilaterals and shape families, 2026-11-29):

| # | Change | Why |
|---|---|---|
| K17 | **A grade 3 quadrilateral drawing.** `ShapeCard` gains an optional `form: QuadForm` (`square`, `rect-3-2`, `rhombus-60`, `rhombus-70`, `trapezoid-iso`, `kite`, `quad`; `QUAD_FORMS` in `@number-island/shared`). A card with a form is drawn from that form's exact corners (`QUAD_GEOMETRY`, one circle of radius `QUAD_R` for every form) with its equal-side ticks (one tick on the shorter pair, two on the longer) and square-corner boxes always on, turned with the shape; its `props` are read off the same corners (`quadAttributes`). Cards without a form, every K–2 card, are drawn exactly as before. `ShapeSortConfig` gains an optional `bigCards` (sort only, at most 4 cards): one card size in the tray and in every bin in every state, in a tighter layout (`bigSortSizes`). | `GEO.13`/`GEO.14` ask attributes a child must see: a kind's one drawing cannot show which sides are equal, and the shipped kite and plain quadrilateral are within 4° of a square corner. |

Contract adjustments made by K02 (#17 slice 6f, two-step stories with × or ÷, a letter for the unknown, measurement and area stories, 2026-12-01):

| # | Change | Why |
|---|---|---|
| K18 | **Letters, equal-part story bars and an area picture.** (a) `bar-model` gains an optional `letter` (one character): the unknown piece is drawn and named by it instead of "?". (b) A balance `fill-blank` may have one `{ letter }` term instead of a box: the letter is the blank (`balanceBlanks` lists it), drawn plain at numeral size until a number fills it. (c) A number-pad `expression` with a `var` token and no `blank` has exactly one answer box, drawn under the sentence. (d) A story-problem bar model may have up to 6 equal parts in a bar (`STORY_EQUAL_PARTS_MAX`; other bars keep 1–3), and so may a worked solution's `draw-bar`. (e) A new `StimulusSpec` kind `area-model` `{ w, h, unknown: 'w' | 'h' | 'area', unit: 'ft' | 'm' }` (sides 1–10): a felt rectangle drawn to its sides' proportions, sides and area labelled with units, the unknown "?". | ALG.08 writes n + 6 = 15 and n × 4 = 28 with a letter on the balance, the bar and the pad; MDA.20's bags are groups of up to 6; MUL.23 shows a garden's missing side on a rectangle to scale. |

Contract adjustments made by K02 (#17 slice 6g, grade 3 puzzles PUZ.08 and PUZ.10, 2026-12-01):

| # | Change | Why |
|---|---|---|
| K19 | **Gardens, column sums and a boxed digit.** (a) `PuzzleConstraint` gains `line-product` `{ cells, product }` and `column-arith` `{ op: '+' \| '-' }`; `PuzzleGridConfig` gains an optional `places` (missing-digit only: place names over the columns). (b) The puzzle-grid widget draws `rect-ways` (2–4 rows of two factors, one `line-product` a row, every row the same area; a row in either order, two rows that are one garden turned are one way). (c) `missing-digit`, drawn by no shipped content, is redefined: a column sum or difference (3 rows of 2–3 digits, one `column-arith`), the sign left of the second number, a line under it; the old row-and-column-sum grid is `magic-square`'s alone. (d) A new `ExpressionToken` kind `digits` `{ d: (number \| 'blank')[], id }`: a number with one digit boxed as the number-pad blank `id` (one digit, never a leading 0). A kind of its own, not a field on `num`, so a reader that does not know it draws nothing instead of the number with its answer in it; every shipped expression draws and is spoken as before (seeds 1–9 compared with main). | PUZ.08 finds every rectangle with one area; PUZ.10 fills missing digits in a sum or difference, on the grid and in a sentence (V08: two formats). |
| K20 | **A balance riddle's clue.** (a) `BalanceConfig` gains an optional `clue` `{ left, right }` (two `BalanceSide`s): `fill-blank` only, object groups joined by `+`, both pans the same by `objectWeights`, 1–4 things a pan (`CLUE_PAN_OBJECTS_MAX`); with a clue each question pan draws at most 3 things (`RIDDLE_PAN_OBJECTS_MAX`). (b) The `blank` term gains an optional `of` (a sprite): the box asks how many of that thing, weighs that many times its weight (`sideValue`), and is drawn with the thing's picture after its number. Not a field named `object`, so every reader that tells an object group by `'object' in term` is unchanged. (c) With a clue, `balanceEntryMax` bounds the answer by the most any pan weighs (the clue's included), not by the counts drawn. (d) The widget stacks the clue (level and still, a felt "Clue" tag on its stand, one image to assistive tech, never focusable) over the question in the picture's box, and spaces a riddle's drawings 12 px apart; a balance without a clue plans and draws as before (a digest of every shipped balance plan on seeds 1–9 is pinned in `shippedPlans.test.ts`). | PUZ.05: 1 crab weighs the same as 3 shells; 2 crabs and 1 shell weigh the same as how many shells? |
| K21 | **Big numbers: a place-value chart and thousands commas.** (a) A new `StimulusSpec` kind `pv-chart` `{ places, rows, op?, mark? }`: 1–6 columns from the ones up (`PV_CHART_PLACES_MAX`, to the hundred thousands), 1 or 2 rows of digits right-aligned in their places. Up to four columns, each is headed by its place name. With five or six, a period band ("Thousands", "Ones", `ui.widget.pvc.period.*`) sits over "hundreds, tens, ones". Header text is at least 14 px and at least 6 px clear of each divider at 960 × 600, held by the pier fit check; wider columns get larger names, up to 16 px. In every chart with thousands, a heavier stitch sits where the comma goes. With `op` (`+` or `-`, exactly two rows), the second row carries the sign, with a rule under it and an answer row (the column algorithm). The answer row starts empty and shows the digits the child types on the number pad, right-aligned by place; the answer itself is never drawn. `mark` is a place drawn highlighted (the place a number is rounded to). Its accessible name reads the places, never the whole numeral: "Place-value chart. thousands: 4. hundreds: 0. tens: 0. ones: 6." (`ui.widget.pvc.*`); a chart with `op` names its two numbers ("9,732 minus 9,480, written in columns on a place-value chart, with an answer row under them.", Refs #237: number first), which are given, not the answer. (b) `ItemTemplate` and every widget config gain an optional `groupThousands: true` (the generator copies the template's onto the widget). With it, every numeral of 1,000 or more on the item's screen is drawn with a thousands comma: cards, line labels, expression tokens, the chart's read-out, the number pad while typing, option labels and accessible names. The typed answer stays a plain number (`number` 4006, never "4,006"). (c) With `groupThousands`, expanded-form targets and terms reach 999,999 (`EF_TARGET_MAX_GROUPED`; cards keep their bound). With `groupThousands`, an expanded-form sum that wraps breaks only after a sign: each term keeps the "+" or "=" that follows it on its line (`ExpressionView` `breakAfterOps`), held by the pier fit check. Absent the flag, every shipped template draws, checks and scores as before (a fingerprint of the 897 other templates on seeds 1–9 equals main's, `k02-s7a-big-numbers.test.ts`). | PV.20–PV.23 and MDA.23 (grade 4 stretch) read and write numbers to 999,999: ungrouped six-digit numerals are hard to read, and a chart shows each digit's place. |
| K22 | **Many digits times one digit, and numbers below zero (#17 slice 7b).** (a) The `area-model` stimulus gains `unit` (`ft`, `m`, `none`) and an optional `split` `{ parts, scale, written?, asked? }` (MUL.19, MUL.20): the side across is split into place-value parts (2 to `AREA_MODEL_PARTS_MAX` = 4, summing to w ≤ `AREA_MODEL_SPLIT_W_MAX` = 9,999, largest first), each a felt part with its value over it and h beside the rectangle; a split draws no unit (`unit: none`) and no area (`unknown: area`). `scale: 'true'` draws the widths to scale with a tick every unit along the top; `schematic` steps the widths down by place (at least 64 px each, each at least 14 px narrower than the one before) and stays plain, and its accessible name says the parts are not drawn to scale. `written` lists the parts whose product is written inside: hint pictures only, at most one, never the part asked. `asked` is the one part a missing-part hint is about, drawn with a "?" at the product's size and named in the accessible name ("The part for 300 is the missing one."); it is never in `written`. Hints that ask the total or every partial mark none. Without `split` an area model draws exactly as before (w ≤ 10, a unit). (b) `numberline.place` `warmer` (default 0) and `count.sequence` `cross: zero` (03 §11) put CMP.14 on the existing number-line-place and number-line-jump widgets, which already draw numbers below zero with the true minus sign and offer the Minus key when min < 0. A prompt number below zero is shown with U+2212 (`displayValue`). (c) An attempt stored before `warmer` existed replays: `warmer` is listed in `PARAMS_ADDED_LATER`. |
| K23 | **A decimal written with its places (#17 slice 7c).** The `num` expression token gains an optional `places` (1 or 2), the number of digits drawn after the point, so a trailing zero shows (0.50 beside 0.5, DEC.03). A compare side that is a decimal under 10 is named as written ("0.50") and spoken as a fraction with its places (`ui.widget.dec.1`, `ui.widget.dec.2`: "fifty hundredths"), never as a whole number or "zero point". A hundredths line (`valueScale: 100`) says its ticks the same way. No older template sets `places`: every shipped expression draws and is spoken as before (seeds 1–9 compared with main). | DEC.03 compares 0.5 with 0.50. The equal pair needs its zero drawn, and its two sides must not be spoken with the same words. |
| K24 | **A number said and shown as its places (Refs #36).** (a) A new `StimulusSpec` kind `place-parts` `{ parts: { place: 'hundreds' \| 'tens' \| 'ones'; count }[] }` (1–3 parts, counts 0–99; `PlacePart`, `PLACE_PART_PLACES`). StimulusView (`PlacePartsView`) draws each part as a 72 px numeral beside one of `BaseTenView`'s felt pieces for its place (a 100 px flat with its 10 × 10 grid, a 20 × 100 px rod of ten units, a 30 px unit cube: not to scale, like the mat's place icons, because a cube to scale beside "15" read as a full stop), largest place first, in the order the prompt says them: one piece per part, never the quantity. In text mode each part also shows its words ("13 ones"); in kindergarten mode only numerals and pieces. Its accessible name is the prompt's own words ("3 tens and 13 ones", "3 hundreds, 0 tens and 5 ones"). (b) `pv.number` and `pv.regroup` fill string vars `hundredsPart`, `tensPart`, `onesPart` (`fromHundredsPart`, … for pv.regroup's `from`) with `word` clip ids (`tens-3`), only while narration is bound; a symbols item whose prompt uses them gets the `place-parts` picture, and its base-ten picture stays the level-3 hint overlay. Seven templates use them: PV.01.t6, PV.04.t6, PV.09.t5, PV.10.t3, PV.12.t5, PV.14.t4, PV.15.t5 (03 §8.3). The worked solution of a pv.regroup number-pad item with this picture highlights it (`show-stimulus`) and, when the picture has a hundreds part (PV.04.t6), says `gen.pv.regroup.hundreds-first` instead of `tens-first`. Every other template draws exactly what it drew on main (`k02-s7*` fingerprints unchanged; with narration bound, only these seven differ on seeds 1–9). No stored event or projection reads a prompt's vars or picture: `PROJECTION_VERSION` is unchanged. | The children heard "Tens: 3, ones: 13" stitched from five clips and saw nothing on screen; a 5-year-old had an empty number pad and a sentence to remember. |
| K25 | **Pictures for the numbers five grade 2 prompts say (#234).** Three new `StimulusSpec` kinds and one extended, each drawn by the kit (`SaidPictures.tsx`, `AreaModelView`) in felt with numerals at least the answer pad's 48 px, each named by the numbers it shows and never the answer. (a) `in-out` `{ rows: { in: number \| '?'; out: number \| '?' }[] }` (1–`IN_OUT_ROWS_MAX` = 4 rows, cells 0–999, at most one '?' a row): a machine's pairs, an "in" cell (cream felt), a stitched arrow and an "out" cell (sunshine felt) a row, '?' drawn as an empty dashed cell; "In" and "Out" over the columns in text mode only; never the rule. Accessible name "A machine table: 34 gives 39 and 23 gives 28." (b) `digit-cards` `{ digits: number[] }` (2–`DIGIT_CARDS_MAX` = 4 cards of 0–9): loose felt cards in the order said, each tipped and 32 px apart so they never read as one number; "Cards 2, 3 and 8." (c) `skip-rule` `{ by: number }` (a whole number, 1–1,000 either way, never 0): a count's rule as a sunshine felt tag with a stitched hop and its signed 72 px numeral ("+10", "−10"; the hop over the numeral in a box narrower than about its height, as beside the kindergarten keys); "Count on by 10 each time." The hop points left when the rule counts back. (d) The plain `area-model` (no `split`) accepts `unit: 'none'` with `unknown: 'area'` and both sides 2–10: the sides are bare 48 px numerals (columns over, rows beside), the area "?" alone, the rectangle to scale with its short side at least 96 px where the room allows and its long side at most 300 px (`BARE_SHORT_MIN`, `BARE_LONG_MAX`; the number pad gives it up to 360 px of height, not its usual 300, so 5 rows of 2 is 96 × 240), and still no grid, tick or part to count; "A rectangle of 4 rows of 5 squares." Generators: `alg.function` number-pad (ALG.09.t3/t4) draws its pairs as `in-out`; `puzzle.grid` `digit-cards` number-pad (PUZ.06.t3) draws its cards and never says them already in the answer's order (8, 3, 2 is said turned round once: 3, 2, 8); `geo.partition` number-pad (GEO.04.t4) draws the unitless rectangle, `cols` × `rows`; `count.sequence` number-pad with `symbols` draws `skip-rule` `dir × step` (CNT.12.t3). Each is drawn only when the bound prompt says those numbers (`{i1}`, `{x}`, `{rows}`, `{step}`): an unbound item, or a prompt without them, stays what it was, picture `none`. No other template's picture changes. Item difficulty is unchanged (`d_item` reads the template and the params' features, never the picture); no stored event or projection reads a picture, so `PROJECTION_VERSION` is unchanged. Items are generated at presentation and an attempt is rebuilt from its template and params, so no stored item holds the old empty picture; an item that has `stimulus: { kind: 'none' }` still parses and opens with no picture, as before. | A kindergartner who cannot read hears "34 gives 39, and 23 gives 28", "the cards are 2, 3 and 8", "4 rows of 5 squares" or "count on by 10" with only a speaker icon on screen, and had to hold the numbers in memory. |

## 6. Performance budgets (enforced in CI where possible)

- Initial JS (app shell + island) ≤ 350 KB gzip; each workshop chunk ≤ 120 KB gzip; Pixi chunk loads only when needed. **Content JSON (`dist/*.json`) is never bundled into JS**: it is fetched as a precached static asset at startup.
- Time to interactive on a mid-range Android tablet (emulated 4× CPU slowdown) ≤ 3 s from warm cache. CI **reports** this number but does not fail on it (too noisy); Q01 verifies it.
- 60 fps target and 30 fps floor for island pan and widget drags. At most one WebGL canvas alive at a time.
- Precache size (shell + content + the narration manifest) ≤ 60 MB; the build fails above it.
- **Narration clips are warmed, not precached (as built, 2026-12-04, Refs #35).** Workbox installs precache entries one at a time, and the full K–3 library (about 4,800 Opus clips and 44 MB once every line is rendered; 952 clips today) would outlast the browser's limit on one install event on a slow connection. So:
  - *Installed:* the shell, every content JSON file and `audio/manifest.json` (190 entries, about 5 MB). Install takes seconds.
  - *Warmed:* every clip the manifest names, into the cache `ni-audio-v1`. Once a worker is active, the page (`apps/web/src/app/pwa/audioWarmup.ts`, its own lazy chunk) skips clips already cached, fetches the rest six at a time in the order a child hears them (prompts, stories and their slot words; hints and feedback; the rest; tap names last), and deletes cached clips the manifest no longer names. It runs on every launch, so it resumes after the app is closed part-way and, after an update, fetches only the new build's new clips. A failed fetch is retried on the next launch and is never shown.
  - *Served:* the service worker answers `/audio/<hash>.ogg` cache-first from `ni-audio-v1`; a miss goes to the network and a 200 is kept, so a clip a child needs before the warm-up reaches it plays and stays.
  - *Offline promise:* the shell, content and engine work offline from the first launch. Recorded narration works offline for every clip once the warm-up has finished (one online launch long enough to fetch the library: 3.4 MB today, about 44 MB once fully rendered, which took 15 s against a local server); before that, a clip not yet cached falls back to Web Speech (§5.5). Updating from a build that precached clips loses nothing: the new worker copies them into `ni-audio-v1` during its install, before Workbox drops them from the precache on activate, so a device offline after the update keeps every clip it had. If a clip cannot be copied (storage full), the install fails and the previous version keeps running with its precache intact; the browser tries the update again later.

### 6a. The engine's loading boundary (#95, 2026-11-20)

The engine has two entries, so the initial JS budget does not grow with the curriculum:

| Entry | Holds | Who imports it |
|---|---|---|
| `@number-island/engine/shell` | The skill graph builder, the event folds, the learner model, the signals, the seeded RNG and the engine parameters. No generator, state checker, misconception rule or format model. | The app shell, statically: `apps/web` code that runs at startup, and any `packages/ui` module the shell imports statically. |
| `@number-island/engine` (the full entry) | Everything, including the **item core**: the generator registry, item generation and checking, the state checkers, the misconception rules, the format models, the planner and the placement runner. | Node code (tools, tests, the simulator), lazily loaded widget and workshop modules, and the shell through a dynamic import only. |

- **The port.** The learner model needs two things from the item core: an attempt's item difficulty, rebuilt through its template's generator (04 §2.2), and whether a template's items take a constructed answer (04 §7a). It reads them through `ItemCore` (`packages/engine/src/item-core.ts`). Loading the full entry installs it. There is no fallback: `createEloFireModel`, `learnerModelFor` and `foldLearnerState` throw `ItemCoreNotLoadedError` until the full entry is loaded, because a fold without the item core would store a different learner state.
- **When it loads.** `apps/web` loads the full entry during boot (`boot/itemCore.ts`), next to the content fetch and before it opens the data store. Boot then binds the content to it (`initContent`, §5.6). So the first task of a session never waits for it, and no screen has a loading state of its own for it. A chunk that cannot be fetched is reported like content that cannot (`content_unreachable`).
- **Offline.** The item core is an ordinary build asset (`dist/assets/*.js`). Starting offline needs it precached, like the rest of the shell: W00's precache (PR #68) does that, because its glob `**/*.{html,js,css,woff2,svg,png}` covers the chunk with no change (`dist/bundle-size-report.json` names its file).
- **Enforcement.** Three checks, each for one way in:
  - `pnpm bundle-size` fails when one of the three registry markers (`ITEM_CORE_MARKS`) is in an initial JS file, and reports the size of the chunk that holds them. The full entry always runs `items/install.ts`, which names all three markers, so any static import of the full entry from the shell fails this check.
  - `packages/engine/test/shell-boundary.test.ts` checks that the shell entry reaches no item-core module through static imports.
  - `pnpm lint` (`scripts/check-boundaries.mjs`) refuses a relative import into another workspace package, so no module can pull a single generator or checker into its own chunk past the markers.
  - The item core has no budget of its own; the 350 KB and 120 KB budgets above are unchanged. As shipped in v1 the initial JS sits just under its 350 KB budget with the item core outside it, in its own chunk that boot loads through a dynamic import; the current figures are in the final QA report ([`docs/build/v1-qa.md`](../build/v1-qa.md)).
- **Open for the first workshop (W01).** `pnpm bundle-size` charges a workshop chunk for every static import beyond the initial JS.

### 6b. What loads first (Refs #36, 2026-12-14)

- **One initial file.** The initial JS is the entry chunk alone: `apps/web/vite.config.ts` puts every module the entry imports statically (Rolldown's `$initial` tag) into it, instead of about 20 shared chunks that launch fetched anyway. One file compresses about 7 KB better. Everything else stays on demand and imports from it: the routes and the parent area (`lazyRoutes.ts`), the workshops, the item core (§6a), the music engine, the decor layer and tray, the Collection Book and the moment cards.
- **The music engine is on demand.** The player, sequencer, instruments and track recipes (`packages/ui/src/audio/music/`) are their own chunk; only the track ids and labels (`music/catalog.ts`) are in the initial JS. `loadMusic()` fetches the chunk: the AudioManager starts it when it creates its AudioContext inside the first tap (the unlock itself never waits for it), and `warmLazyRoutes` starts it while idle. A track asked for before the chunk is in starts when it arrives; after a failed fetch the wanted track is tried again on the next tap or when the browser is back online.
- **Offline.** Every on-demand chunk is an ordinary `dist/assets/*.js` file, precached by the same glob as the shell (§6a).
- **Headroom.** `pnpm bundle-size` prints the bytes left under the 350 KB budget. On 2026-12-14 the initial JS was 347,423 B gzip, 10,977 B under it (from 358,374 B, 26 B under). A workshop that imports the full entry statically would be charged the whole item core, although boot has already loaded it. How the item core counts against the workshop budget is decided with the first workshop chunk.

## 7. Conventions

- All randomness flows through the seeded RNG in `engine/rng.ts` (no `Math.random` in engine or content code).
- Time comes in as a parameter to pure functions (no `Date.now()` inside the engine).
- User-facing strings for children live in narration YAML (one key per line), never inline in components. Parent-area strings may be inline (English only in v1).
- Feature flags live in `settings` (family level): `ai.feedback`, `ai.feedbackMode` (`phrases`|`text`), `ai.avatarPhoto`, `ai.parentSummary`, `timedChallenges`, `music`.
- Commits and PRs reference issues as `Refs #N`.
