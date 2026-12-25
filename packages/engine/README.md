# @number-island/engine

The pure TypeScript engine (02 §2): no DOM, React, Dexie or Node built-ins, no `Math.random` and no `Date.now`. Randomness comes from the seeded RNG, and time is passed in as a parameter. `pnpm lint` (`scripts/check-boundaries.mjs`) enforces this. It runs in the web app, the API and tests.

E01 (#7) delivers the item core: the RNG, the generator registry, item generation and difficulty targeting, response checking, misconception matching, hint ladders, the state models and widget schemas of the 11 fixture formats, and the hooks `tools/content-check` uses. E02 (#10) adds the learner model and its fold in `src/learner`, the projections in `src/folds` and the dashboard signals in `src/signals`; E03 (#16) adds the session planner and `targetDifficulty` in `src/planner`.

Source of truth: `docs/spec/02-architecture.md` §5.2 and §7, and `docs/spec/03-curriculum.md` §5–§7 and §9.

## Two entries (02 §6a)

- `@number-island/engine/shell` (`src/shell.ts`): the skill graph builder, the folds, the learner model, the signals, the RNG and the parameters. It imports nothing of the item core, so an app can put it in its initial JS.
- `@number-island/engine` (`src/index.ts`): everything. Loading it installs the item core (`src/items/install.ts`) behind the port in `src/item-core.ts`.

The learner model reads item difficulty and answer kinds through that port. Until the full entry is loaded, `createEloFireModel`, `learnerModelFor` and `foldLearnerState` throw `ItemCoreNotLoadedError`. An app shell imports the shell entry statically and loads the full entry with `await import('@number-island/engine')` before it folds learner state (`apps/web/src/app/boot/itemCore.ts`). Node code, tests in other packages and lazily loaded modules import the full entry as before. Unit tests in this package import modules by relative path, so `test/setup-item-core.ts` installs the item core for them.

Keep the boundary when you add code: nothing under `src/learner/`, `src/folds/`, `src/signals/`, `src/rng.ts` or `src/params.ts` may import from `src/generators/`, `src/check/`, `src/misconceptions/`, `src/formats/`, `src/strategies/`, `src/items/`, `src/planner/`, `src/placement/` or `src/content/`, not even for a type together with a value (`import type` is fine). `test/shell-boundary.test.ts` and `pnpm bundle-size` check it.

## API

```ts
import {
  initContent, generateItem, checkResponse, detectProcessMisconceptions,
  itemKey, itemSolution, itemExampleCorrect, replaySteps, formatModel, render,
} from '@number-island/engine';

// 1. Bind the compiled content once at startup (web app, API, tests).
initContent({ templates, narration, misconceptions, templateStats }); // packages/content/dist/*.json

// 2. Generate. Same (template, seed, target) → deep-equal item on every device.
const item = generateItem(template, seed);                   // untargeted
const near = generateItem(template, seed, { difficulty: d }); // 24 candidates, closest to d* (04 §2.4)

// 3. Check. Pure; partialCredit is 1 or 0 (the TaskRunner applies hint credit).
const result = checkResponse(item, response);  // { correct, partialCredit, misconceptionIds, feedback, closeness? }
const process = detectProcessMisconceptions(item, response, { latencyMs, trace }); // may tag correct answers
const praise = detectStrategies(item, response, { latencyMs, trace }); // StrategyId[]; correct answers only

// Repeats, lessons and demo mode
itemKey(item);                        // templateId + ':' + canonical params
const steps = itemSolution(item);     // LessonStep[]: hint level 5 and auto lessons
replaySteps(item, steps);             // the response the widget would submit after the steps
formatModel(item.widget.format);      // { configSchema, initialState, apply, toResponse, features }
```

| Export | What it does |
|---|---|
| `createRng(seed)`, `Rng` | `xoshiro128**` seeded through `splitmix32`, 32-bit integer operations only: `int`, `float`, `bool`, `pick`, `weighted`, `shuffle` (a copy) and `fork(label)` (an independent stream that does not advance the parent). |
| `initContent`, `resetContent` | Bind or unbind the compiled templates, narration, misconceptions and `template-stats.json`. |
| `generateItem(t, seed, target?)` | 03 §5.3, implemented once for every generator. It merges the generator's param defaults with the template's params, draws by rejection sampling (constraints plus the generator's `accepts`), builds, and computes `difficulty`. With a target it builds 24 candidates (odd ones use `sampleToward` when the generator has it) and returns the closest. A target outside the template's `[p10, p90]` emits a dev-only `difficulty.miss` through `setDevLogger`. Throws `GenerationError` when nothing satisfies the constraints. |
| `generateItemFromParams(t, params, opts?)` | Builds from fixed params (authored lesson examples, misconception examples). |
| `checkResponse(item, r)` | 03 §5.7. Answer and state misconception rules run on incorrect responses only, sorted by priority (descending) then id. When two rules predict the same response, only the higher-priority one is tagged. Feedback is the praise line `praiseKey(format, seed)` (`src/items/praise.ts`: the general `fb.correct.1/3/5/6`, plus `fb.correct.2` "You counted carefully" for counting formats, by seed), the first misconception's `feedback`, or the retry line `retryFeedback(item)`: `fb.<format>.retry`, except on order items, where a descending order says `fb.order.retry-desc` and a pattern or daily-events order its generator's line (`fb.order.retry-pattern`, `fb.order.retry-day`). |
| `detectProcessMisconceptions(item, r, meta)` | Process rules (trace and latency). The runner merges these ids with `checkResponse`'s. It returns misconception ids only. |
| `detectStrategies(item, r, meta)` | 03 §5.7 strategy praise (02 §5.9 K2): the `StrategyId`s a correct response shows (`strategy.counted-on`, `strategy.made-ten`, `strategy.used-doubles`), in `STRATEGY_IDS` order. The runner may play `fb.praise.<name>` for the first one instead of `fb.correct.*`. The detectors are defined in `src/strategies/index.ts`. |
| `difficulty`, `featureWeight`, `resolvedWeights` | 03 §5.4: `d = base + Σ w·x`, with the weight resolved template → generator → format. |
| `buildHints` | 03 §5.8 ladder: 1 replay, 2 nudge, 3 representation (an overlay off the concrete tier, a highlight on it), 4 worked step (the first half of the solution, never its last step), 5 show me. Missing template hint keys skip their levels; each rung keeps its level number. |
| `formatModel`, `formatModels`, `formatFeatures` | Format state models (03 §6.3) and format features (03 §5.5). |
| `stateChecker(id)` | State checkers (03 §5.7). |
| `misconceptionRule`, `applicableMisconceptions`, `itemGenerator` | Misconception rules (03 §7.1). An item's generator is resolved through its bound template (02 §5.9 E3). |
| `render(key, vars)` | 03 §8.4 display text (thousands commas, `25¢`, `$1.25`, `0.47`, nouns, units, names). |
| `generatorRegistered`, `generatorParams`, `generatorFeatures`, `generatorIdentifiers` | 03 §9.3 hooks for `tools/content-check`. |
| `createEloFireModel(graph, { childId, isK })` | The 02 §5.3 `LearnerModel` `elo-fire-v1` (04 §2–§5): `init`, `apply`, `predict`, `status`, `dueReviews`, `frontier`, plus `applyPlacement`, `applyPlacementProbe`, `applyOverride`, `startSession`, `skillOffset`, `pRef`, `retrievability`, `expectedLatency`. Readings the spec left open are in 04 §7a. |
| `foldSkillStates`, `foldLearnerState`, `applyLearnerEvent` | The learner projection (02 §4.3): order-independent (sorted by `ts`, then `id`, duplicate ids once), and incremental. |
| `buildSkillGraph(input)` | The 02 §5.8 `SkillGraph` from `skills.json`, `templates.json`, `graph.json` and `template-stats.json` (all `pnpm content:build` outputs). |
| `compressReviews`, `reviewContext` | 04 §4 review compression and transfer probes, for the planner. |
| `startPlacement`, `nextProbe`, `recordProbe`, `beginPlacementSession`, `completePlacement`, `resumePlacement`, `placementBudget` | The 04 §5 placement runner over a plain, serialisable `PlacementRun`: grade priors, probe selection, BKT update and graph propagation, stop rules, item budgets per mini-session, per-strand mini-placements, the `placement.probe` / `placement.completed` payloads, and resume from the child's event log (its probes and session starts, in fold order). Readings are in 04 §7b. |
| `planSession(input, opts?)` | The 02 §5.4 session planner (04 §6.1–§6.3, §6.5): a warmup, then 2–3 alternative requests. Each request is bound to a workshop that hosts every task's format (Practice Pier fallback), voiced by a resident, and rewarded with materials, plus decor for challenge items. Its tasks hold the focus skill's lesson or test-out, interleaved new items, compressed reviews and challenge items, never more than 3 items of one skill in a row. `opts`: `puzzleDecor` (GameData decor with `source: 'puzzle'`) and `remediation` (from `adaptNext`). Pure and seeded; readings in 04 §7b. |
| `targetDifficulty(state, skill, context, child, graph?)`, `targetSuccess` | 04 §2.4 d\* = θg + θs − logit(p\*) + the rolling success offset, at presentation time. |
| `adaptNext(input)`, `probeSeed`, `confidenceSeed`, `stepDownTier` | The 02 §5.4 / §5.8 in-session adaptation (04 §6.4): retry with the hint ladder, show-solution, wind-down, frustration (a confidence item, then a break offer or a gentle end), prerequisite probe, tier step-down and the misconception remediation side effect. The `TaskRunner` calling protocol is in 04 §7b. |
| `rankNewSkills`, `neededTemplates`, `PRACTICE_PIER`, `RHYTHM_ORCHARD`, `PUZZLE_TOWER` | §6.2 new-skill ranking, the evidence templates a skill still needs, and the workshop ids the planner treats specially. |
| `PARAMS`, `DAY_MS` | Every 04 parameter, in `src/params.ts`. |
| `sortEvents`, `compareEvents`, `isEvent`, `sameId` | Event ordering (each id once) and case-insensitive ids, shared by every fold. |
| `foldIsland`, `foldInventory`, `foldCollection`, `foldGoals` (+ `initX`, `applyXEvent`) | The 02 §4.3 projections, with the readings recorded there (tombstones purge, a standing building never un-built, two placements on the same plots converge on the first, inventory clamped at 0). |
| `evaluateUnlock(rule, facts)`, `islandFacts(state)` | 02 §5.8 `UnlockRule` evaluation; learner facts are optional. |
| `skillMap`, `misconceptionAlerts`, `timeSignals`, `accuracyBand`, `mathDensity` | 04 §7 dashboard signals. |
| `@number-island/engine/testing`: `runTemplateProperties`, `difficultyStats`, `propertyN` | The 03 §9.4 property test and the 03 §9.2 statistics, for Vitest and `tools/content-check`. Node and tests only: this entry uses fast-check and is never imported by the app. |

## Layout

```
src/shell.ts                     the /shell entry: what an app needs in its initial JS (02 §6a)
src/item-core.ts                 the port the learner model reads the item core through
src/items/install.ts             installs the item core; imported by the full entry
src/rng.ts                       seeded RNG
src/content/                     initContent binding, constraint grammar (shared with the compiler), render
src/generators/index.ts          the registry: one line per generator
src/generators/<family>/<name>.ts  GeneratorDef implementations
src/generators/common.ts         ParamSpec sampling, numeric pick options, vars, output assembly
src/items/                       generateItem, checkResponse, difficulty, hints, solutions
src/formats/<format>.ts          state model + widget schema + format features, one per format
src/check/state/<id>.ts          state checkers
src/misconceptions/rules/<id>.ts misconception rules; index.ts is the registry
src/params.ts                    every 04 parameter
src/learner/                     elo-fire-v1 model, the learner fold, SkillGraph builder, review helpers
src/folds/                       island, inventory, collection, goals folds; event ordering; unlock rules
src/signals/                     04 §7 dashboard signals
src/placement/                   04 §5 placement runner
src/planner/                     04 §2.4, §6 session planner and difficulty targets
src/testing/                     the property test and statistics (the /testing entry)
test/                            Node tests over the fixture content, compiled in memory (no dist needed)
test/golden/                     the recorded 2,000+ event replay log and its snapshot (UPDATE_GOLDEN=1 re-records)
```

## Adding a generator (03 §10.2)

1. Create `src/generators/<family>/<name>.ts` that exports a `GeneratorDef` (`src/generators/types.ts`). It needs:
   - `params`: every param it accepts, with a type, a default `ParamSpec` and a doc line. Use the canonical names of 03 §5.6 (`a`, `b`, `op`, `unknown`, `result`, …), because misconception rules read them.
   - `derived`: the names constraints may use besides the params (e.g. `result`).
   - `features`: the math features with default weights and docs. Every feature is 0 for the easiest item.
   - `narration`: every `gen.<id>.<step>` key its solutions say. Add each line to `packages/content/narration/common.yaml`.
   - `sample(spec, rng)`: use `sampleAll` from `common.ts`, and enforce families by drawing *within* the template's domains, never by overriding them.
   - `derive(p)` and optionally `accepts(p, t)` for validity the template's constraints don't express (rejected draws are drawn again).
   - `build(ctx)`: one branch per format. Return through `finish()`, which adds the format features and builds the hint ladder from your `solution`. Draw layout randomness only from `rng.fork(...)`, so it never changes the math. Fill `vars` with `pickVars(template, pool)`, so only the slots the lines use reach the UI.
   - `exampleCorrect(out)`: a correct response built directly, not by replaying the solution.
   - `solution(out)`: `LessonStep[]` whose actions, replayed through the format's state model, produce a correct response. The final step enters the answer.
   - `sampleToward` when the parameter space is large or lumpy (03 §5.4).
2. Register it with one line in `src/generators/index.ts`.
3. Add its row to 03 §5.6 in the same PR.
4. Add unit tests (fixed params → answer, widget and solution per format; feature values at the extremes). `test/fixture.property.test.ts` and `pnpm content:validate` (V15) run the 03 §9.4 property test on every template that uses it.
5. Add any misconception rules it needs in `src/misconceptions/rules/`, registered in `src/misconceptions/index.ts`, with tests that include non-discriminating items (`predict` returns `null` when the buggy answer equals the correct one).

## Adding a format model (U03–U05)

Create `src/formats/<format>.ts` exporting a `FormatModel`: `configSchema` (the shared `WidgetConfig` schema plus the semantic rules the widget relies on), `features` and `featureValues` (03 §5.5), and the pure `initialState`, `apply` and `toResponse`. Support every demo op the format lists in `FORMAT_SUPPORT[format].ops`, plus the generic `answer` op (`{ value }`, `{ values }` or `{ id }`), which enters the final answer the way the widget's answer control does. Register it with one line in `src/formats/index.ts`. Add each state checker the format needs in `src/check/state/<id>.ts`, with table tests that include at least one alternative valid end state and the checker's near-miss `exempt` rule.

## Conventions the fixture formats fix (E01)

- **Trace targets.** Countable objects are `obj-<i>` (reading order). Addend counters are `counter-<i>`: `0 … a − 1` for the first addend, then the second.
- **Numeric pick options** use ids `opt-<n>`, so a pick reads back as a number.
- **make-set** responds with `{ count, removed, parts?, bundles? }`. Removed objects wait in a pile beside the container, and dragging takes from that pile first, so a child can put objects back. `removed` is the pile's current size. `parts` is `[left hand, right hand]` for the `hands` container and `[in the container, in the pile]` for `take-away`, which is how a two-part split is shown.
- **tenframe-fill** responds with `{ cells, value? }`, where each cell is 0 (empty), 1 (colour a) or 2 (colour b). A split is shown on two frames, one part per frame (as the authored CPS.02 lesson does); on a single frame the two colours are the parts. `fill` answers on the hundred chart follow reading order.
- **number-bond** split and new-way respond with `{ parts }`. `rekenrek` responds with `{ rows, value? }`, and `number-line-jump` with `{ jumps, value? }`.
- `bond.split` and `bond.newWay` read the two parts from any of these shapes.

## Conventions the geo generators fix (K01)

The shape-sort, shape-compose and compare format models belong to U03–U05; until they land, the property test checks these widgets against the shared schema and skips the solution replay. The puzzle-grid model landed with U04 (#86), so puzzle-grid items now replay their solutions too. The response shapes the K01 checkers read:

- **shape-sort** cards have ids `c0`, `c1`, … in display order. `sort` responds `{ bins: Record<binId, cardId[]> }` (a card in no bin is in the tray; `sort.byRule`). `find-all` responds `{ ids }` (`select.exactSet`, which also still takes numeric `{ values }`). `odd-one-out` answers `choice` with a card id. Demo ops: `drag-card {id, bin}` (no `bin` in find-all: select the card), `highlight-attribute {id, prop}`, generic `answer {id}`.
- **compare** answers `left`, `right` or `same`; demo ops `highlight {side}`, then `answer {id}`.
- **shape-compose fill-outline** (`compose.fill`): pieces and outlines use `src/check/state/pieces.ts` (x right, y up, one unit = one block side). A placed piece is `{ kind, at: [x, y], rot }`: its canonical corners, corner 0 at the origin, turned `rot` degrees counterclockwise, then moved so corner 0 is at `at`. Response `{ pieces: placed[] }`; widget piece ids are `p-<kind>`; demo op `drag-piece {id, to, rot}`. Outlines are `src/generators/geo/outlines.ts` (mirrored in `packages/content/outlines.yaml`). Coverage is the exact area of the union of the pieces inside the outline (`unionInside`: inclusion–exclusion over every subset of overlapping pieces, so three-way overlaps count correctly), not the sum of piece areas. Numeral-pick only draws outlines that its target card (the named kind at `resultScale`) is exactly (`drawsAsCard` in `generators/geo/compose.ts`). Fill-outline is the same config at the concrete and pictorial tiers (GEO.10–11.t4 are pictorial, 02 §5.9 K1).
- **shape-compose place-relative** (`compose.relative`): scene units 100 × 60, x right, y down; anchor sizes are `ANCHOR_SIZE` in `src/generators/geo/position.ts`. Response `{ at: [x, y], layer?: 'front' | 'back' }`; demo ops `highlight-region {relation}`, `drag-piece {id: item, to, rot, layer}`.
- **shape-compose draw-on-grid / build-sticks** (`grid.polygon`): response `{ points: [x, y][] }`, the corners in drawing order on integer dots (in build-sticks, where the sticks meet). Demo op `draw-edge {from, to}` (in build-sticks it lays a stick).
- **puzzle-grid shape-fill** (`puzzle.satisfies`): response `{ fill: string[][] }`; demo op `fill {r, c, value}`. The number variants (`number-path`, `sum-triangle`, `all-ways`) are under "Pattern and puzzle formats" below.

## Conventions K01 fixes for its generators' formats (U03–U05 own the models)

- **measure-length** `iterate` responds with `{ units, value }`: `units` lists where each laid unit starts, in unit lengths from the object's start (any order); `value` is the typed count. `units.iterate` accepts drift up to `gapTolerance` (0.1 unit) per unit, and the last unit must end within `gapTolerance` of the object's end. Solutions use `lay-unit {index}` (plus `unit` in `two-units`), `count-units`, `align-zero`, `read-end` and end with `answer`. Non-standard units are drawn to scale: cube 1, shell 2, stick 4 (`NONSTANDARD_UNIT_SIZE` in `generators/mea/length.ts`).
- **compare-length** objects have ids `obj-<i>` in display order; `longer`, `shorter` and `indirect` answer with that id.
- **compare** and **balance** `which-heavier` answer `left`, `right` or `same`. `mea.length` draws a length compare (the `ruler` representation) as two number-line strips from 0 on one scale, with the object's end marked.
- **order** picture items (`mea.length` with the `ruler` representation, `mea.massvolume`) carry a `stimulus` and no `label`: ruler strips on one scale, or one object picture each. Item ids are `obj-<i>` in display order and `value` is the length or weight step, so the response is still the values in slot order. Their solutions start with a line that places nothing (the worked-step hint plays it), then `drag {id, slot}` per slot.
- **shape-sort** `sort` with object cards (`mea.massvolume`): each card's props are `{ weight }` (the step), bins `b0` (`word.heavy`, `weight >= value + 1`) and `b1` (`word.light`, `weight <= value - 1`); the dividing object `value` is neither drawn nor named; `sort.byRule` as for the geo sorts.
- **Weight pictures** (`mea.massvolume` order and shape-sort) carry no numeral, so they only ask comparisons in `CLEARLY_LIGHTER` (`generators/mea/massvolume.ts`): every pair in an order row, and every sort card against the object it is sorted by. Neighbouring steps such as a rock and a melon are never asked.
- **number-pad** (`count.ordinal` `ask: after`): the ordinal `after` pad shows no stimulus. It has blank `n` and ends with `type {blank: n, value}`.
- Solution steps before the last never highlight the answer: the worked-step hint (level 4) plays them.
- **compare** groups (`compare.sets`): left is `a`, right is `b`. On a conflict item one side is an `objects` set with `sizeVaries: true` and `layout: line` (bigger objects spread along the whole side) and the other `layout: array` with two rows (bunched); MC.perceptual-size reads `sizeVaries`. The dots representation is an `objects` set with the `dot` sprite, so the same cue works (the art kit needs a plain `dot` sprite). The concrete tier allows match lines; solutions use `match {left, right}` for the first pair, then `answer {id}`. Symbol items end with `place-symbol {symbol}`.
- **number-line pictures** (a `number-line` stimulus: numberline.place numeral-pick, number-pad and order, estimate.quantity option lines, compare.numbers cards) label both ends: a line with no labels between gets `labelsEvery` max − min (`linePicture` / `pictureLabelsEvery` in `generators/numberline/line.ts`), because NumberLineView labels only multiples of `labelsEvery` and nothing for null. numberline.place rejects bare picture lines whose `min` is not a multiple of the range.
- **number-line-place**: `labelsEvery: null` labels only the two ends; `ticksEvery: null` draws no ticks. `read` shows the target as a marked tick. In `place` mode `benchmarks` (compare.numbers) are labelled reference marks to place the target among; in `closer` mode they are the two choices `b0`, `b1`. Solutions use `zoom {from, to}`, `show-tick {at}` and end with `drop {at}` (or `answer`).
- **numeral-pick** options may carry a `number-line` stimulus with an arrow and no label (numberline.place with the `symbols` representation, estimate.quantity with `number-line`): the child picks the line, and the id is still `opt-<value>`.
- **order** cards that picture a quantity (frames, base-ten, objects, dots: `compare.numbers`, and the `compare.sets` groups) have no `label`, since a numeral would give the order away; path and line cards keep it. On a `compare.sets` conflict order item the fewest group is the `sizeVaries` line, the most the two-row array and the middle one a plain line; MC.perceptual-size predicts the order by those looks. Solutions drag each card into its slot (`drag {id, slot}`).
- **Typed estimates** answer `number` with a `tolerance`: estimate.quantity number-pad within 25% of n (as dot-flash), numberline.place number-pad on a line with no ticks within 10% of the line (`READ_ESTIMATE_PCT`, `readTolerance`), with the target at least that far from both ends so no accepted answer is off the line. The estimate pad is three digits wide for every n.
- **numeral-pick** estimate options (estimate.quantity) are always the rungs of `ESTIMATE_LADDER` (20, 50, 100), shuffled, so the options alone never name the answer. A numeral-pick n lies within 20% of one rung (`estimateRung`), which is the answer; every other option is at least 25% away from n, so the closest option is never in doubt.
- **make-set** (`compare.sets`) makes two groups the same: the boat starts with `a` (`add-more` or `take-away`) and the target `b` is named in the prompt, because MakeSetConfig has no second group to show.
- **base-ten-build** (`pv.number`) follows the U04 model and conventions below: `build` answers `baseten.value { value }` and `build-exact` `baseten.exact { value, exact }` (the canonical counts, or the regrouped ones with `nonCanonical`), with the mat `{ thousands, hundreds, tens, ones }` as the response. A `nonCanonical` `build` sets the tray `limits` one piece short at the lowest non-zero place and to none below it (34: 3 ones; 340: 3 tens, no ones), so no tray-only mat is worth the value and the child must split a piece (`forcedTrade`); the checker takes any mat worth the value. Solutions use `add-piece {kind, count}` per kind (largest first) and end with `count-by {kind}`; a forced trade takes one more piece of the next place up, then `split {kind}` and `add-piece {kind, count: −k}` (puts k back); `read` counts by each kind and ends with `answer {value}`.
- **expanded-form** (`pv.number`): `build` answers the chosen cards (unordered numbers, the non-zero place values; `cards` adds the digits in the wrong places, 1 and 40 for 14), `to-standard`, `fill`, `words` (the widget speaks the target's name; the child types the numeral) and `digit-value` answer a number. `digitIndex` and `highlight-digit {index}` count from the left (U04), while pv.number's `place` counts from the ones. Solutions use `place-card {value}`, `stack-cards`, `highlight-digit {index}` and end with `stack-cards` or `answer {value}`.
- **numeral-pick** words options (`pv.number`) carry `speak: num.<n>` and no label: the widget shows and speaks the number name, and the id is still `opt-<n>`. The options are n's name class (`nameClass`): the digit pairs {p < q} of 1 … `digitMax`, listed in order and paired off two at a time, give classes of two reversal pairs (12, 21, 13, 31), so the set is the same whichever member is the key, every option is a possible key, and each option's reversal is offered. `teen`, `ones.over5` and `tens.over5` are read from the class.
- **MC.teen-reversal** reads these as asking for the number itself: the typed total after filling frames or sliding beads (`thenAsk`, `target.value`), the value of a base-ten build, and the number place-value cards make. Its prediction is the right build with the reversed total typed, the pieces of the reversed number, or its cards.
- **addsub.facts** (K01): a make-ten tenframe-fill starts with `a` colour-a counters in frame 0 and `b` colour-b counters in frame 1 and asks for the total (`tenframe.makeTen`); a make-ten rekenrek starts with `a` on the top row and `b` below, and a plus9 rekenrek puts the other addend (at most 10) on the bottom row; a fact whose preset would not fit two rows of ten is not a rekenrek item. Counting up to subtract is a `number-line-jump` with `goal: difference` from `b` to `a`, answering `{ jumps, value }` with the total jump; MC.count-start-number tags it only when the path lands on `a` and the typed total is one too many. The open number line (and `jumps: free`) allows hops of 1–10 in the item's direction; its near-double solution (`b = a + 1`) jumps `a` again to the double and then 1, the jumps `strategy.used-doubles` praises. **MC.forgot-the-ten** and **MC.wrong-operation** read the asked number the same way as MC.teen-reversal (`rules/asked.ts`): a built item predicts the right build with the wrong number typed.
- **pv.tenmore** (K01): `result` = n + delta · moves + ones. The prompt var `dir` is `more` or `less` (a word slot).
  - **hundred-chart** `move`: `from: n`, `hidden: []`, and `moves` is `moves`× `down` (or `up`), then |ones|× `right` (or `left`); it answers the landing number. The ones never wrap a row (row(x) = floor((x − first) / 10)), and the chart is count.sequence's `chartFor`. The solution is `highlight-col {n}`, one `slide {dir}` per move, then `tap {n}`.
  - **base-ten-build** `build`: `prebuilt` is n's canonical pieces and `target` the result (`baseten.value`); only items with no carry or borrow. The solution is `add-piece {kind, count: ±moves}` for the tens (hundreds), then the ones, ending with `count-by`.
  - **number-pad**: base-ten or bundles shows a picture of n and no expression (the prompt says how much more or less); otherwise the expression n ± |delta · moves| [± |ones|] = ?, with `maxDigits` digits(max(n, result)) + 1.
  - **number-line-jump**: the open line (no ticks or labels), `goal` add or subtract by sign, `allowedJumps` `[delta]` or `[delta, ±1]`, `thenAsk: landing` (`jumps.reach` with `value`). The solution hops per move and ends with `label-landing`.
- **pv.regroup** (K01): decompositions are `canonical`, `regrouped` (pv.number's `placeCounts(n, true)`) and `ones`. K02 (PV.16) adds `tens`: one hundred as ten tens whatever the tens digit (253 as 1 hundred 15 tens 3 ones); with `places: 3` a base-ten-build tray offers only the kind the trades use up.
- **Place-value disks** (K02, 03 §5.5): `buildShowsDisks(config)` and `tradeShowsDisks(config)` say when a mat draws disks instead of proportional pieces (hundreds in play, numbers to 999); `DISK_COLUMN_MAX` (20) bounds a column of them, in base-ten-build's schema as `MAT_MAX_DISKS`. Responses, traces and checkers do not change.
- **pv.number** `digit-value` on base-ten-build (K02, PV.24): the target is the digit's value (`baseten.value { value: 40 }` for the 4 in 345), with every kind of n on offer.
  - **base-ten-trade** `regroup-to` (`thenAsk: false`, `trade.result { regroupTarget }`): hundreds split first, then the tens ↔ ones trades, then tens fused into hundreds (`tradesBetween`), as `trade {from, to}` ops after a `look` line with no action.
  - **base-ten-build** `build-exact`: `prebuilt` is the `from` pieces and `exact` the `to` counts (`baseten.exact`); bundling only (every trade fuses; unbundling is base-ten-trade). The tray (`tradeLimits`) holds any number of the kind the trades use up and none of any other kind, so a ten is made only by `fuse` (putting ten ones back and taking a rod does nothing to the tens) and a learner who puts pieces back can always finish: pieces of the used-up kind are taken again, and any other piece is rebuilt by trading (a returned rod is ten ones taken and fused). The solution uses `fuse {kind}` and ends with `count-by`.
  - **number-pad** answers n: ten-frames are `{ frames: 2, filled: [10, n − 10] }` (a canonical teen or 20), base-ten and bundles picture the `from` pieces, and symbols show no stimulus (the prompt names the counts; the level-3 hint shows the pieces).
  - **make-set** `make`: `start: n` loose objects, `supply: 0`, `groupsOf: 10`, a boat holding n rounded up to a ten; `set.count { count, groupsOf: 10 }`. The solution is `count-aloud`, then `bundle`.
- **mda.addsub** (K01), six formats:
  - **base-ten-build** `build`: `a` is prebuilt as canonical pieces and the target is the result (`baseten.value`); the solution puts in, or takes away (`add-piece` with negative counts), `b`'s tens and ones, then `count-by`. Only items with no carry or borrow.
  - **base-ten-trade** `compute` (`thenAsk: true`, `showAlgorithm: false`) answers `trade.result { result, value: result, regroupTarget }`, the result's canonical columns: 3 tens 12 ones with 42 typed is wrong until ten ones are traded. `trade.result` checks `regroupTarget` and, when given, the typed `value`. Adding: `combine {column}` from the ones up, with `trade {from: ones, to: tens}` (and tens to hundreds) when a column reaches ten. Subtracting: `trade {from: tens, to: ones}` when the ones are short (a hundred first when the tens are empty), then `take {column, count}`. A negative count puts pieces taken from that column back on the mat (at most as many as were taken; counts are whole numbers within ±99, anything else is ignored), so one take too many can be undone. The solution ends with `answer {value}`.
  - **number-line-jump**: the open line from `a`, hops of 1–10 in the item's direction, `thenAsk: landing`, `jumps.reach { start, target, allowedJumps, value: result }`; any path is accepted. `tens-ones` (and `none`) hops ten per ten of `b`, then the ones in one hop; `next-ten` hops first to the next ten (subtracting, the previous one), then the rest (37 + 5: 3, 2).
  - **expanded-form** `to-standard`: the tens and the ones grouped with paren tokens, (40 + 30) + (7 + 2) = ?; a zero term is dropped (with its parentheses when one term is left), and subtracting keeps the first term.
  - **hundred-chart** `move` from `a`: one `down` (`up`) per ten of `b`, then one `right` (`left`) per one, in the same row. The solution is one `slide {dir}` per move, then `tap {n}`.
  - **number-pad**: the equation, with a base-ten picture of `a` on the base-ten and bundles representations. With `strategy: next-ten` the solution makes the next ten first (37 + 5: 37 and 3 make 40, then the 2 left; subtracting, back to the ten); an exact landing (37 + 3) never names the ten, and only the last step names the answer.
- **bond.parts** base-ten-build and hundred-chart (CPS.09, part unknown): the known part is prebuilt and the target is the whole (`baseten.value`; a tens bond offers rods only, so 100 is ten tens), or the child taps the missing part on a 1–100 chart (the nudge highlights the tens column, never the part's cell). A bond of tens is pictured on the level-3 ten-frame as the bond of its tens (30 and 70 as 3 and 7).
- **count.sequence** `tens` (CNT.20): the first `tens` steps are tens and the rest ones, on number-pad only; the base-ten representation pictures the start, and the prompt var `tens` says how many tens steps come first.
- **count.set** `groupsOf: 10` draws a `groups` layout in tens (34 as 10, 10, 10, 4), and a make-set container holds 10, 20, or the set rounded up to a ten.
- **MC.place-swap**, **MC.face-value** and **MC.write-as-spoken** read the asked number as MC.teen-reversal does (`rules/asked.ts`). MC.place-swap predicts the reversed two-digit number (priority 45, below MC.teen-reversal on 41 → 14). MC.face-value predicts the digit sum (each ten counted as one) on a read, write or build of n, a mat of only ones, or the bare digits as cards (when the cards hold them), and the digit in `digit-value` mode. MC.write-as-spoken has no `predict`: 407 for 47 is never a possible option, so it only tags typed answers. `rules/asked.ts` also reads the typed result of a base-ten-trade `compute` (`target.value`), which MC.forgot-the-ten uses on MDA.08 (the mat right, the ten left out of the typed number). That typed result is read only when the mat is worth the result: an untouched mat (3 tens 7 ones for 37 + 5) with 32 typed tags nothing.

### Equality and story problems (K01: equality.eq, story.addsub, addsub.three)

The balance and story-problem models (U04, #13) follow these conventions, so the property test replays these solutions too; compare's model is U03's (#12). The response shapes and checkers K01 fixes:

- **balance** terms are numerals `{ n }` at the pictorial tier and objects `{ object, count }` (one unit each, `objectWeights`) at the concrete tier; operations are `{ op }` and the blank is `{ blank: 'x' }`.
  - `fill-blank` answers `number` (the blank). `judge` answers `true` | `false`: the blank shows the right number, or one off by `off` when `truth` is false. `which-heavier` answers `left` | `right` | `same`.
  - `make-equal` responds `{ left, right }`: the unit blocks (or objects) the child added to each pan. The checker `balance.equal` `{ left, right }` holds what each pan already weighs, and accepts any blocks that make the pans level (adding to both pans is an alternative). equality.eq leaves the blank off the right pan (`a + b = c + _`: the right pan holds `c`); compare.sets puts `a` and `b` objects on the pans (`ask: make`). The tilt shows at the concrete tier (compare.sets) or always (equality.eq). Pan values and added counts are whole, non-negative and at most `MAX_BLOCKS` (1000), so a float sum past 2^53 can never round two unequal pans level. The property test's near misses add or remove one block on a pan; the hint check treats the blocks the light pan needs as the answer.
  - Demo ops: `highlight-side {side}`, `place {side, term, count?}` (puts `count` copies of the term on the pan; on a `fill-blank` pan it fills the blank), `level`, `tilt`, and the generic `answer {value}` or `{id}`. Solutions end with `place` (make-equal) or `answer`.
- **compare** `true-false` (equality.eq) puts the whole statement on the left as an `expression` (`3 + 4 = 5 + 2`) with the right side `none`; it answers `true` | `false`. `same-or-not` (compare.sets `ask: same`, ALG.05) answers `same` | `not-same`. Both are answer sets the format fixes at two (03 §9.4 step 9).
- **story-problem** (`story.addsub`): `lines` are the story in telling order, `p.story.*` keys with their own vars; the last line asks the question. `{who|name}` is `@resident` (03 §4.6), `{item}` and `{other}` are contexts.yaml nouns, and `{many}` is 2, so a noun slot counted by `many` is plural. Each context speaks its own verbs (`p.story.<context>.*`); `generators/story/contexts.ts` mirrors the contexts it uses, and `test/story-contexts.test.ts` keeps it in step with contexts.yaml. The scene shows only the told quantities. One blank `x` answers `number`; `put-together/both` has blanks `x` and `y` and responds `{ parts: [x, y] }`, checked by `bond.split { whole, nonZero: true }` (any split); it tells only the whole `a`, so `b` is ignored (read as 0, sampled at its least value) and its hint picture is the bar of the whole with two unknown parts. Solutions use `highlight-line {index}`, `act-out {sprite, count}` or `show-scene`, and end with `answer {value}` (or `{ values }`).
- **number-pad** stories (`story.addsub`) carry the story in the template's prompt, so such a template fixes its situation and context. `ask: equation` shows `a op _ = _` with blanks `y` and `z`, answered `numbers [b, result]` (ordered).
- **numeral-pick** equations (`story.addsub`, ADD.23): option ids `eq-<x>-plus-<y>` / `eq-<x>-minus-<y>`, a `label` such as `5 + 2 = 7`, and `speak` `p.story.eq-plus` / `p.story.eq-minus` with vars `x`, `y`, `z`. The four options are the 2 × 2 grid x0 or x0 + 1 with y0 or y0 + 1, all true equations of one operation; the param `corner` (0–3, which the template draws) is the told equation's cell, so for every option set each option is the key of some draw and only the picture or story tells them apart. Every option number is 1 to `maxTold` (the template's a and b domains), and an addition grid never has x0 = y0, which would offer x + y beside y + x.
- **tenframe-fill** with three addends (`addsub.three`): `a` is prefilled in frame 0 and the config's `b` is b + c; the solution puts in a's ten partner first (or b and c together into frame 1 when they make ten), then counts (`tenframe.total` with the typed total). MC.count-all-instead counts `a + b + c` counters.
- **MC.equals-means-answer** predicts a op b on a two-sided fill-blank, the left side's answer added to the right pan on a two-sided make-equal, and `false` for a true judged equation that is not `a + b = c` (`_ = a + b`, or operations on both sides). **MC.equals-add-all** predicts the sum of the numbers shown. **MC.start-unknown-reversed** reads the two shown numbers of `_ op b = c` (equality.eq), `unknown: start` (addsub.facts) and the start-unknown stories. **MC.keyword-more-means-add** predicts a + b on the comparing stories whose answer is a − b. These two rules `apply` only to the items they read (start-unknown items; comparing or inconsistent-language stories), so V25 counts only those. **MC.symbol-reversed** predicts the mirror of `<` or `>` on a `symbol` compare.

### Sharing and fraction formats (K01: div.share, frac.partition, frac.compare; fraction-cut, fraction-pick and fraction-line have no model yet)

- **fraction-cut** (`fraction.cut { parts, shade, acceptNonCongruent }`) responds with `{ regions: number[], shaded: number[] }`: each cut region's share of the whole area (any order, summing to 1) and the indices of the shaded regions. Each region must be within 3% of the whole area of 1/parts (`FRACTION_AREA_TOLERANCE`), and any `shade` distinct regions may be shaded (the checker exempts shading another part). The response holds areas only, so `acceptNonCongruent` is a widget rule (guided cuts are congruent). `thenName` adds `name: [shade, parts]`. Solutions use `cut {line}` (guided lines numbered from 0, `cutLines` in `generators/frac/partition.ts`: a circle's diameters, a rectangle's cross for fourths, parallel lines on a strip, numbered left to right), then `shade {part}`. Halves and fourths cut the middle first (`cut-middle`), as the h.frac.cut-middle hint says: a strip into fourths cuts line 1, then line 0 and line 2, one half each (PR #84 review round 2).
- **fraction-line** `partition` (`fraction.partition { denominator, max }`) responds with `{ cuts: number[] }`: the marks placed, in units from 0 (any order, 0 < x < max). A mark on a whole inside the strip (1 … max − 1, within the same 2%) is ignored; the others must match k/denominator (not wholes) one to one within 2% of the unit (`PARTITION_TOLERANCE`). A mark next to an end of the strip is not ignored: it cuts off a sliver, so it counts as an extra mark (PR #84 review). Solutions name the middle first and end with `partition {b}`.
- **fraction-pick** `fair-or-not` answers `yes` | `no` about its `stimulus` and has no `options` (a fixed pair, like equal-share). `pick-picture` options are `fraction` pictures with ids `pic-<k>` in display order and no label. frac.partition's pick items show one shape three ways (halves, fourths, and `unequalParts` parts that are not equal, a param of its own so the set never depends on the key; the set's `denominator` feature is 2) and the prompt names one with a word clip (`word.halves`, `word.fourths`, `word.unequal-parts`), so every picture is the answer of some item. Solutions say what to look at (no action), then `answer {id}`.
- **equal-share** (div.share): `fair-or-not` and `fix` pre-deal each ± `shift` to two plates (the rest get each); `fix` asks `each` on that pre-dealt share, so the child takes back from the bigger plate (`deal {to, count: −shift}`) and gives to the smaller one. `each` solutions `deal-round` once per item each gets, then `set-aside-leftover`, and end with `answer {value}`. The number-pad `moves` item pictures the pair as an `objects` set with `layout: groups`.
- **compare** and **order** (frac.compare) show `fraction` pictures with one part shaded. Order values are the piece size in 24ths of the whole (24 ÷ den: 2 → 12, 8 → 3), direction `desc`, so the answer is biggest piece first; the order model's `magnitude` is 0 for them. With the `symbols` representation (FRA.08's abstract tier) an order card has no picture and is labelled with its part count (`"<den>"`), so the child orders by "more parts, smaller pieces" alone. FRA.08 has no fraction-cut template: cutting one shape compares nothing, so all its constructed practice orders pieces of wholes cut differently (PR #84 review round 2).
- **MC.fraction-unequal-parts** predicts `yes` on an unfair fair-or-not item, the unequal picture with as many parts on a halves or fourths pick, a cut moving half a part from the first region to the second (`unequalRegions`), a partition with the first mark moved 0.4 of a part (`unequalCuts`), the pre-dealt share left as it is on `fix`, and 0 on `moves`; it matches every cut or partition with the right count that is not even. **MC.fraction-bigger-denominator** predicts the side cut into more parts, or the order reversed. **MC.unequal-share** has no prediction: it matches a `share.fair` response with unequal shares, or a leftover that could go round again.

### Data formats (K01: data.sort, data.chart; the bar-graph-read and bar-graph-build models are U05's, see "Patterns and data models")

- **Charts** (`ChartSpec`) use scale 1 and two or three categories. Category ids are the island object (noun) ids (`fish`, `crab`, `shell`, `firefly`: art-kit sprites, so every chart and sort draws; shared things are `shell`, `fish`, `crab`, `pebble`) and labels `noun.<id>.many`. Picture graphs, tally charts and tables are horizontal, bar graphs vertical; `axisMax` is at least 5.
- **bar-graph-read** answers `number` for `how-many` (the one category in `question.categories`), `total` (every category) and `difference` (first − second of `question.categories`, always positive), and `choice` with a category id for `most` and `least`, whose `question.categories` lists every category. A most or least item never has a tie, and the chart's categories are its options (the property test needs two or more). Solutions use `count-pictures {id}` (picture graphs, tally charts, tables) or `read-axis {id}` (bar graphs) per category, then `answer`.
- **bar-graph-build** shows `data` (`objects` to tally first, `tally` marks or a `table` of counts; `data.values` in chart category order) and an empty chart: its categories carry value 0, so the widget never shows the counts it asks for. The response is `{ values }`, the count the child built for each category in chart order, whatever the marks are (bars, pictures or tally marks), and `chart.values { values }` checks it exactly. Solutions use `tally {id, count}`, `add-picture {id, count}` or `raise-bar {id, to}` per category. The property test's near misses add or take away one mark in one category.
- **compare** (data.chart): two one-bar charts on one scale (category a and category b, sides shuffled); `ask` `more` or `fewer`, and equal counts answer `same`.
- **number-pad** (data.chart) shows a picture graph (`kind: picture` only) as a `scene` stimulus, one group of pictures per category, because StimulusView draws no `chart` (PR #84 review), and asks for the total or the difference. StimulusView wraps the groups, so two can share a line: its hints talk about groups, never rows; (data.sort) an `objects` picture of one kind among `distractors` of another, counting the asked kind.
- **shape-sort** sorts (data.sort): object cards carry props `{ kind }` with bins `noun.<kind>.many`; shape cards carry `{ shape, color, size }`, sorted by colour (`word.red`, `word.blue`, `word.yellow`), shape (`shape.<kind>.many`) or size (`word.big`, `word.small`, scale 1.5 or 0.6). Response `{ bins }` (`sort.byRule`, as for the geo sorts). A sort shows no count or order, so it is DAT.01 practice only: DAT.10 (count each group and order the groups) has no shape-sort template (PR #84 review round 2).
- **order** (data.sort): one objects picture per group, no label, put in order from the fewest; values are the counts, which are all different.

### Patterns and data models (U05 #14: pattern-extend, bar-graph-read, bar-graph-build)

The three models state and enforce the domain their widgets support. Every bound is a fixed number, the same in every widget area and age mode; the widget stories show each one in the smallest area (906 × 373) at kindergarten sizes. A config outside the domain fails the model's `configSchema`, so content-check property 3.widget refuses the item.

| Format | Input | Bound |
|---|---|---|
| pattern-extend | places in a pattern | 2 to 12 (`PATTERN_LENGTH_MAX`); numbers or tile stacks 6 (`PATTERN_TYPED_LENGTH_MAX`); `translate` 6 (`PATTERN_TRANSLATE_LENGTH_MAX`) |
| | blanks (`extend`, `fill`) | 1 to 4 (`PATTERN_BLANKS_MAX`) |
| | different units: shown, palette, `translateTo` | at most 4 (`PATTERN_UNITS_MAX`); a picture palette has at least 2 |
| | numbers | whole, 0 to 999 (`PATTERN_NUMBER_MAX`, three digits on the pad); a number pattern has no palette; the schema does not guess a pattern's rule from its shown terms: whether the terms asked for can be entered is checked against the item's answer (`patternAnswerIssues`: a number 0 to 999, a stack of 1 to 20) |
| | tile stacks | 1 to 20 tiles (`MAX_TILES`) |
| | `rule` | the shown numbers grow by one whole step of 1 or more |
| | `table` | not supported yet: the schema refuses the mode (the widget has no table layout for the smallest area; the model keeps the ops) |
| bar-graph-read, bar-graph-build | rows of a picture graph, tally chart or table | at most 3 (`GRAPH_ROWS_MAX`); only bars stand upright |
| | rows of horizontal bars, or of a picture graph with a key (scale above 1) | at most 2 (`GRAPH_BAR_ROWS_MAX`) |
| | bar graph axis | at most 10 steps of the scale (`GRAPH_BAR_STEPS_MAX`): the widget draws the axis to a labelled line at or above the tallest bar and labels every step, every second or every fifth, so a bar is read from a labelled line plus at most 4 steps |
| | columns of vertical bars | at most 3 (`GRAPH_COLUMNS_MAX`); the top as drawn (the steps rounded up to five, times the scale) at most 99 (`GRAPH_VERTICAL_TOP_MAX`): tens stop at 50 |
| | picture graph top | a whole number of pictures (`axisMax` a multiple of `scale`) |
| | line plot scale | starts at 0 or above |
| | category name | one word of at most 9 letters (`GRAPH_LABEL_CHARS_MAX`; `labelIssues`, property 3.label) |
| | tally row, table count | at most 20 (`GRAPH_TALLY_MAX`) |
| bar-graph-read | pictures in a row | at most 10 (`GRAPH_PICTURES_MAX`) |
| | line plot | at most 13 positions (`GRAPH_LINE_POSITIONS_MAX`), 6 Xs on one (`GRAPH_LINE_STACK_MAX`) |
| | values and the answer | whole numbers; the answer 0 to 999 (`GRAPH_ANSWER_MAX`) |
| | `most`, `least` | asked of every category the chart shows (the widget offers each as a choice); never of a line plot |
| bar-graph-build | blocks in a bar | at most 10 (`BUILD_BAR_MAX`) |
| | pictures in a row | at most 6 (`BUILD_PICTURES_MAX`) |
| | line plot | at most 4 positions (`BUILD_LINE_POSITIONS_MAX`), 6 Xs on one |
| | data board | at most 20 objects (`BUILD_DATA_OBJECTS_MAX`), 10 measurements (`BUILD_DATA_MEASUREMENTS_MAX`), 10 marks in a tally row (`BUILD_DATA_TALLY_MAX`) |

- **One source for the answer** (`FormatModel.answerIssues`, content-check property 3.answer). bar-graph-read: the item's answer must equal `barGraphReadAnswer(config)` (the count or the category the question asks for; a tie or a count the pad cannot type fails the schema). bar-graph-build: the `chart.values` target must equal `buildTargets(config)`. pattern-extend: `extend` and `fill` expect one token per blank that the widget can hold (a palette unit, a number 0 to 999, a stack of 1 to 20 tiles); `core` expects the first repeat (places 0 to p − 1, p the smallest period); `rule` expects the step the pattern shows; `translate` expects `{ source: sequence, units: translateTo }`.
- **Any whole repeat is the core.** `coreValues` answers a marked run that is exactly one repeat (it starts on a multiple of the period and is one period long) as the first repeat, so marking the second AB of AB AB AB is as right as marking the first. A run that starts inside a repeat is sent as marked.
- **bar-graph-read** `answer {}` (no id) puts a picked category back; `answer {value}` takes only a whole number 0 to 999.
- **bar-graph-build** `add-picture` takes only a step that fits: a picture that would pass the axis top, or more than the row holds taken away, changes nothing (clipping would leave part of a picture no step can undo). `answer {values}` takes only counts the marks can show.
- **pattern-extend** `rule`: `answer {}` (no value) erases the typed step, so the model holds what the pad shows.

### Time formats (K01: time.clock, time.sequence; the clock-set and clock-read models are #14's, see "Time and money" below)

- **clock-set** answers state `clock.time { h, m }`. The response is `{ h, m }`, the time the geared hands show: `h` the hour the short hand has reached (1–12), `m` the minute the long hand points at (0–59). The checker compares face times, so any `h` for the same hour on the face counts (12 and 0, 3 and 15); a minute outside 0–59 is not a reading. K01 items start at `start` 12:00 with `precision` 5, so a swapped setting (12:15 for 3:00) can be made. Solutions use `highlight-hand {hand: 'minute'}`, `drag-minute {to: m}`, `highlight-hand {hand: 'hour'}` and end with `drag-hour {to: h}` (the hour hand then sits between `h` and the next hour by `m`). The property test's near misses move the short hand one hour or the long hand five minutes.
- **clock-read** `digital-pad` answers `numbers` `[h, m]`, ordered, with `h` 1–12. `pick` (K01: TIM.09, `ask: hour`) asks only which hour it is after: the options are hours with the numeric pick ids `opt-<h>` and labels `"<h>"`, the run of consecutive hours the hour is in, from a fixed partition of the face (`hourClass`: 1–4, 5–8, 9–12 with diagnostic distractors, otherwise runs of three). Every hour of a run gets the same options and is the key of some item, so the options never give the hour away (PR #84 review); MC.hour-hand-next and MC.hour-minute-swap predict an option only when it is in the run. Solutions use `point-hour`, `point-minute` and end with `answer {values}` or `answer {id}`.
- **Clock features**: time.clock emits the 03 §5.5 clock format features itself. The precision features read the target time (the finest step it needs: half, quarter, five or one minute), not the widget's snapping, and the hour pick reads no minutes, so it has none. `turn` is how far the hands travel from the start, the shorter way round (half a day = 1).
- **MC.hour-minute-swap** and **MC.hour-hand-next** read a buggy face time and answer with the item's own kind (`rules/clock.ts`): numbers `[h, m]` on the pad, the state `{ h, m }` on a clock-set (null when the long hand cannot reach the minute), the `opt-<h>` option on the hour pick. On the pick the long hand at 6 for 5:30 is also the next hour, so only MC.hour-hand-next claims it.
- **order** (time.sequence): one objects picture per daily event (sprite `event-<id>`: wake-up, breakfast, lunch, dinner, bedtime), no label; values are the event's place in the day (1–5), `direction: asc`. On the timeline template one event is pre-placed through `fixed` on its own slot. Solutions start with a line that places nothing, then `drag {id, slot}` for every slot that is not fixed.
- **shape-sort** `sort` (time.sequence): `event` cards (no `isPm`, which would show the bin), target props `{ part: 'morning' | 'night' }`, bins `b0` (`word.morning`) and `b1` (`word.night`); `sort.byRule`. Solutions `drag-card {id, bin}`.

### Sharing and grouping models (U04 #13: equal-share, equal-groups)

Both models state and enforce the domain their widgets draw. Every bound is a fixed number, the same in every widget area and age mode; the widgets' layout tests fit every config of the domain in the smallest area (906 × 373) at Grade 1 sizes, and kindergarten content (small counts) at kindergarten sizes. A config outside the domain fails the schema, so content-check rejects it (property 3).

| Format | Input | Bound |
|---|---|---|
| equal-share | `items` | 1 to 24 (`SHARE_ITEMS_MAX`) |
| | `recipients` | 2 to 4 (`SHARE_RECIPIENTS_MAX`); `even-odd` shares between 2 |
| | `predealt` | one count per recipient, each at most `shareZoneMax(recipients)` (15 of two recipients, 10 of three or four), together at most `items`; a share to judge (`fair-or-not`) leaves fewer than one round (`items − sum < recipients`) in the basket |
| | what one recipient holds while dealing | `shareCapacity(config)`: the next whole five above a fair share, at least 10 (or all the items), at least the largest pre-dealt count; never above `shareZoneMax(recipients)`, and always more than a fair share, so a full recipient is never part of the answer. `deal` stops there; `deal-round` does nothing while one recipient is full |
| equal-groups | `groups`, `maxGroups` | 1 to 6 (`GROUPS_MAX`); `groups` ≤ `maxGroups` |
| | `perGroup`, and what one container holds | 1 to 10 (`GROUP_CAPACITY`). Groups of tens (MUL.11) are not supported yet: the schema refuses them |
| | the pile of a `build` whose total is given (`unknown` `size` or `groups`) | `groups × perGroup` at most 40 beside up to four container places, 20 beside five or six (`groupsPileMax(groupsPlaces(config))`: the places are `maxGroups` where containers are added, else `groups`), so every sprite is drawn at least about 22 px wide in the smallest area; `fill-group` never puts more in the containers than `groupsSupply(config)`. A build from the bucket (`unknown: total`) and a picture to `read` go to 6 × 10 |
| | the answer control's range | `groupsAnswerMax(config)`: 0 to 10 for a size or a number of groups; for a total 0 to 20 when it is at most 20, otherwise 0 to 60 |

- **One source for the answer** (`FormatModel.answerIssues`, content-check property 3.answer). equal-share `each` and `leftover`: the answer is `share.fair` with a target of this config's `items`, `recipients` and `allowLeftover`, and `value` the fair share (items ÷ recipients, rounded down) or what is left over; `fair-or-not`: `yes` exactly when every pre-dealt count is the same; `even-odd`: the parity of `items`. equal-groups `read`: the number is `groupsUnknown(config)`; `build`: `groups.equal` with this config's `groups` and `perGroup`, and `value` the unknown.
- **Every op a child can do has an undo.** equal-share: `deal {to, count: -1}` returns an item to the pile; `set-aside-leftover {back: true}` returns what the seagull holds. equal-groups: `fill-group {index, count}` with a smaller count; `add-group {remove: index}` takes an empty added container away again (only where the number of groups is asked; a filled container stays).

### Array and area models (U04 #13: array-build, area-tiles)

Both models state and enforce the domain their widgets draw. Every bound is a fixed number, the same in every widget area and age mode; the widgets' layout tests fit every config of the domain in the smallest area (906 × 373) at Grade 1 sizes (and at kindergarten sizes wherever the kit's answer control itself fits). A config outside the domain fails the schema, so content-check rejects it (property 3).

| Format | Input | Bound |
|---|---|---|
| array-build | `maxRows`, `maxCols` | 1 to 10 (`ARRAY_SIDE_MAX`): every sprite is drawn at least 22 px wide |
| | `rows`, `cols` (`build-dims`, `read`, `split`) | 1 to the board's; a built array may fit turned when orientation is free; `split` needs 2 columns |
| | `total` (`build-total`, `new-way`) | some rectangle of that total fits the board |
| | `found` (`new-way`) | at most 2 rectangles (`ARRAY_FOUND_MAX`), each of `total` and on the board, none listed twice (3 × 4 and 4 × 3 are the same), and one new rectangle is left |
| | the answer control's range (`read`, `split`) | `arrayAnswerMax(config)`: 0 to 20 on a board of at most 20 cells, otherwise 0 to 100; from the board, never from the answer |
| area-tiles | `region.w`, `region.h` to read (`count`, `multiply`) | 1 to 10 (`AREA_SIDE_MAX`): every unit square at least 26 px |
| | `region.w`, `region.h` to work on (`tile`, `decompose`, `partition`: `areaWorked(mode)`) | at most 10 wide (`AREA_WORK_W_MAX`) and 6 tall (`AREA_WORK_H_MAX`): every unit square at least 40 px |
| | `region.mask` | not empty; one connected shape; it touches every side of its `w` × `h` box (`fillsBox`). The decimal grid's mask is exempt from the last two (it shades part of one whole) |
| | `sideLabels` | rectangles only (an L's other sides would have no label), and only on a region to read (`count`, `multiply`) |
| | `gridShown` | what the child must read is on screen: `count` and `decompose` show the unit squares (`gridShown`, or the decimal grid); `multiply` shows the side lengths or the unit squares. `tile` and `partition` may be plain |
| | `decimalGrid` | mode `count`, 10 × 10 |
| | the answer control's range | `areaAnswerMax(config)`: 0 to 20 for a box of at most 20 squares, otherwise 0 to 100 |

- **One source for the answer** (`FormatModel.answerIssues`, content-check property 3.answer). array-build `read`: the number is `rows × cols`; `build-dims` and `split`: `array.dims` with this config's `rows` and `cols`, `requireSplit` exactly for `split`, and `orientationMatters` as the config says; `build-total` and `new-way`: `array.area` with this config's `total` and (for `new-way` only) its `found` list. area-tiles `count` and `multiply`: the number is the mask's area; `tile` and `decompose`: `tiles.cover` with this mask, `value` its area, and for `decompose` the flag and the region's `w` and `h`; `partition`: `array.dims` with `rows` = `h` and `cols` = `w`, without `requireSplit`.
- **Rows are not columns.** `drag-rect {rows, cols}` keeps them apart in the state and the response; only an `array.dims` target without `orientationMatters` accepts the turned array. An empty board has neither (`drag-rect` with a zero side empties it).
- **Every op a child can do has an undo.** array-build: `drag-rect` with a smaller rectangle, down to the empty board; `split-at` moves the line to any other gap, and `split-at {remove: true}` takes it out again. area-tiles: `place-tile {r, c, remove: true}` takes a tile back from where it lies (also after `fill-row`); `draw-split` on a drawn line erases it.

### Balance and story problems (U04 #13: balance, story-problem)

Both models state and enforce the domain their widgets draw. Every bound is a fixed number, the same in every widget area and age mode; the widgets' layout tests (`packages/ui/src/widgets/balance/layout.test.ts`, `story-problem/layout.test.ts`) fit every config of the domain in the smallest area (906 × 373) at Grade 1 and kindergarten sizes, with one exception that is named there: a `fill-blank` box whose range is typed (above 20) at kindergarten sizes, where the kit's number pad is taller than that area (no shipped kindergarten template asks for one). A config outside the domain is refused by the model's schema (V-rule 3, every generated item).

| Format | Input | Bound |
|---|---|---|
| balance | a number `n` | whole, 0 to 999 (`BALANCE_N_MAX`): three digits on a tile, numerals never under 32 px |
| | the values on a side | at most 2 (`BALANCE_VALUES_MAX`), joined by an operation |
| | objects on a pan | each group at least 1, at most 20 in all (`BALANCE_PAN_OBJECTS_MAX`): every sprite at least 26 px |
| | `objectWeights` | whole, 1 to 99 (`BALANCE_WEIGHT_MAX`) |
| | a `letter` | one character |
| | `fill-blank` | exactly one box |
| | `make-equal` pans | numbers, or one kind of object weighing 1 each (the child's units are the pan's own kind); each pan worth a whole 0 to 20 (`BALANCE_PAN_MAX`) |
| | the child's units (`make-equal`) | a pan holds at most 20 with them: a `place` that would pass it changes nothing. The light pan can always take what it needs. They stand on the pan's own tray beside its terms (rows of five from the tray up), or stacked directly on the terms where the pan is too narrow |
| | the answer control's range (`fill-blank`) | `balanceEntryMax(config)`: 10, 20, 99 or 999, from what the pans show (additions: the larger side's sum; a subtraction: both sides together; a multiplication: the product), never from the answer |
| story-problem | `lines` | 1 to 5 (`STORY_LINES_MAX`) |
| | `scene` | a `scene` or `none`; at most 3 groups (`STORY_SCENE_GROUPS_MAX`) of at least 1, on at most 4 rows of ten (`STORY_SCENE_ROWS_MAX`: a group starts a new row, so two groups of up to 20 or three of up to 10), 40 things at most (`STORY_SCENE_TOTAL_MAX`): every sprite at least 28 px |
| | `blanks` | one, or the two parts of `put-together/both`; `maxDigits` 1 to 3 (`STORY_DIGITS_MAX`) |
| | `workspace` | `none`, `counters`, `ten-frame` or `bar-model` (`STORY_WORKSPACES`); `number-line` and `base-ten` are not drawn yet |
| | `unit` | refused: a unit beside the box is not drawn yet |
| | the counters board | at most 20 counters in all (`STORY_COUNTERS_MAX`): an `act-out` that would pass it changes nothing |
| | `draw-bar {parts}` | 1 to 3 parts (`STORY_BAR_PARTS_MAX`), each whole and at least 1; anything else changes nothing |
| | `highlight-line {index}` | a line of the story; anything else clears the highlight |
| | the answer box's range | `storyEntryMax(config)`: what `maxDigits` digits can hold |

- **One source for the answer** (`FormatModel.answerIssues`, content-check property 3.answer). balance `judge`: `true` exactly when the two sides weigh the same; `which-heavier`: the heavier pan by the hidden weights, or `same`; `fill-blank`: a whole number in the answer control's range that makes the sides equal; `make-equal`: `balance.equal` with what the two pans weigh. story-problem: one box answers a whole number its digits can hold; `put-together/both` answers `bond.split` with a whole its boxes can hold.
- **Every op a child can do has an undo.** balance `make-equal`: `place {side, term, remove: true}` takes one unit the child added off the pan again, down to none (never the item's own objects). story-problem: the board's take-one is `act-out` with the count less one, on the group put on last. Choices are changed by picking another card; a typed digit by the pad's own key.
- **A story's colours** (story-problem): `STORY_LINE_COLOURS` is the one table from the lines that tell the scene's groups by colour (`p.story.pt.two`: red, white; `p.story.pt.three`: red, white, blue) to the colours the scene draws them in, in the order the line names them; `storySceneColours(config)` gives each group's colour (null: the thing's own). Lines that name colours for the parts of one told whole (`STORY_COLOUR_LINES_OF_A_WHOLE`) colour nothing: the scene shows the whole only. `apps/web/src/runner/storyColours.test.ts` reads the words of every shipped story line against the table.
- **When the story is told** (story-problem): the play screen tells the prompt and then the story's lines before the item takes input (`apps/web/src/workshops/play/tellItem.ts`), so answer time never includes the story; the widget reads it again on a touch.
- **The beam** (balance): the widget shows the comparison when `showTilt` is set or once a demonstration played `tilt` or `level` (both let the beam show how the pans really are); otherwise it rests on props, so a level beam is never read as "the same".
- **Child input beyond the 03 §5.5 list** (not authored demo ops; `FORMAT_SUPPORT` is unchanged): balance `place {…, remove: true}`.


### Pattern and puzzle formats (K01: pattern.repeat, pattern.grow, puzzle.grid; pattern-extend's model is U05's, see "Patterns and data models"; puzzle-grid's is U04's, see below)

- **pattern-extend** `extend` and `fill` answer state `pattern.tokens { expected }`: the response is `{ tokens }`, the tokens placed in the blanks (the `null` entries of `sequence`) in reading order, each the same unit as expected (`{ sprite, color? }`, `{ n }` or `{ tiles }`, every field equal). `fill` hides the tokens ending one before the last, after at least one whole core. `core` answers `select.exactSet { values }`: the indices of the first repeat of the core (the prompt asks to mark it from the start). `rule` answers `number`, the step. `palette` holds the units a repeating pattern uses (A, B, C order) and is empty for number patterns, which are typed. Solutions use `place-token {index, token}` per blank, or `highlight {index}` and `bracket-core {from, to}`, after a first line that places nothing. The property test's near misses take away the last token or swap one for its neighbour.
- **Pattern units** (pattern.repeat) come from the params: `theme` picks three units from `OBJECT_THEMES` (island sprites) or, with the `shapes` representation, `SHAPE_THEMES` (a shape kind as the sprite plus a colour; every unit differs in both). pattern.repeat and pattern.grow emit the pattern-extend format features they use (`core.len`, `hidden.middle`, `step.notOne`) themselves.
- **order** (pattern.repeat): the whole pattern as cards with one-object pictures and no label, values 1, 2, … in pattern order; the first `shown` cards (more than one core) are `fixed` in their slots and the child places the next `ask`, which are always different units, so no two free cards look alike. With `mode: core` (ALG.04.t3, "make the next repeat") the fixed cards are whole cores and the free ones exactly one more core. Solutions start with a line that places nothing, then `drag {id, slot}`. **MC.pattern-restart** (`rules/patternRestart.ts`) predicts the blanks filled from index 0, the free cards placed in the order of the first cards, and on core items the bracket that stops where the first unit comes back (AAB → the first A); it is null when that is the answer, and it does not apply (`applies`) to `mode: core` orders, where starting again is the answer.
- **hundred-chart** `pattern` (pattern.grow): `patternShown: 3` makes the chart shade `patternStart + k·patternStep` for k = 0, 1, 2 as given terms (`patternGiven(config)`; a tap on one changes nothing) and the child taps the next terms; how many is in the prompt (`ask`), and the answer is `select.exactSet { values }`. `hidden` is empty. Solutions highlight a row, then `tap {n}` per term.
- **number-line-jump** (pattern.grow): `goal: add`, `thenAsk: landing`, from the third term, with `allowedJumps` [1, 2, 10] so the jumps never give the rule away; `target` (the next term) is not drawn on an `add` line. The answer is `jumps.reach { start, target, allowedJumps, value }`.
- **puzzle-grid number variants** (`puzzle.satisfies`): target `{ variant, rows, cols, cells, givens, constraints, palette, nonZero? }`, with `cells` every puzzle cell as [r, c] and `givens` the shown numbers as [r, c, value]. The response is `{ fill: (number | '')[][] }` (rows × cols): each puzzle cell a whole number (from `palette` when it is not empty), the givens unchanged, '' elsewhere. `number-path` (PUZ.01) lists `cells` in path order (a snake through the grid) with one `adjacent-step` constraint (step 1): each cell is one more than the one before it. `sum-triangle` (PUZ.02) is a 3 × 5 grid with corners (0, 2), (2, 0), (2, 4) and middles (1, 1), (1, 3), (2, 2), one `line-sum` per side; its blank sets (`BLANKS` in `generators/puzzle/grid.ts`) always solve one side at a time. `all-ways` (CPS.06) has a row of two blank cells for each way to make the whole (both parts non-zero, turn-arounds once), a `line-sum` per row, and the rows must be different ways, so any order and either way round is correct (the checker's near-miss exemption). Demo op `fill {r, c, value}`; the near misses change one number by one. Solutions fill in dependency order (PR #84 review round 2): a sum triangle repeatedly names a side with exactly one empty cell (`check-line {index}`, the side's `line-sum` index) and then fills that cell, so a blank corner is found from its solved side before the side it completes; a number path fills a blank only when a path neighbour is known (counting on from the cell before it, or back from the cell after it). All ways fills row by row.
- **hundred-chart** `fill` (puzzle.grid, PUZ.01): a puzzle piece (`PIECES`) cut out of the 1–100 chart, every cell 1–99; `hidden` is the piece in reading order and the answer its numbers in that order. Solutions highlight a row and end with `answer {values}`.
- **number-bond** (puzzle.grid sum-triangle): one side of a triangle, `missing-part` with the whole the side's sum and the known part the two corners together; the answer is the middle.
- **order** (puzzle.grid all-ways): every way to make the whole as a two-group objects picture (`layout: groups`, turn-arounds included), no label, value = the first group; `direction: asc`.
- **number-bond** `new-way` with `gap` (bond.parts, CPS.06): `found` is every way but one in order (1 + (n − 1), 2 + (n − 2), …), so bond.newWay accepts only the missing way (either way round).

## Conventions the U04 formats fix (#13)

Response shapes and state-checker targets of the place-value and operations formats. Generators that build these formats emit these targets.

| Format | Response | Checker target |
|---|---|---|
| `base-ten-build` `build` | `{ thousands, hundreds, tens, ones }`: the mat | `baseten.value` `{ value }`: any pieces worth the value |
| `base-ten-build` `build-exact` | same | `baseten.exact` `{ value, exact }`: worth the value, with exactly the named counts |
| `base-ten-trade` | `{ hundreds, tens, ones, value? }`: the mat, plus the typed result | `trade.result` `{ regroupTarget }` (exact columns) or `{ result, value? }` (any mat worth the result) |
| `expanded-form` `build` | `numbers`: the cards placed (unordered answer) | — |
| `array-build` `build-dims` | `{ rows, cols }` | `array.dims` `{ rows, cols, orientationMatters }` |
| `array-build` `build-total`, `new-way` | `{ rows, cols }` | `array.area` `{ total, found? }`; a turned rectangle counts as found |
| `array-build` `split` | `{ rows, cols, split, value }`: the line after column `split` | `array.dims` `{ rows, cols, requireSplit: true }` |
| `equal-groups` `build` | `{ groups: number[], value }`: one count per container | `groups.equal` `{ groups, perGroup, value }`; empty containers are not groups |
| `equal-share` `each`, `leftover` | `{ shares: number[], leftover, value }`: `leftover` is the pile plus the seagull's | `share.fair` `{ items, recipients, allowLeftover, value }` |
| `area-tiles` `tile` | `{ tiles, value }`: row-major `'1'`/`'0'`, like the mask | `tiles.cover` `{ mask, value }` |
| `area-tiles` `decompose` | `{ splits: { dir: 'v' \| 'h', at }[], value }`: full-length lines after column/row `at` | `tiles.cover` `{ mask, w, h, decompose: true, value }`: two or more pieces, all rectangles |
| `area-tiles` `partition` | `{ rows, cols }`: the strips the lines make | `array.dims` `{ rows: h, cols: w, orientationMatters: true }` |

- **Piece kinds** in op args are `thousands`, `hundreds`, `tens`, `ones` (also `cube`, `flat`, `rod`, `unit` and the singulars). With `wholeIs: 'flat'` every value is in hundredths.
- **Tray limits** (`base-ten-build` `limits`) cap the pieces of a kind taken from the tray; fusing and splitting never use the tray.
- **Choices:** `equal-share` `fair-or-not` answers `yes` | `no` and `even-odd` answers `even` | `odd`; `expanded-form` `words` answers a `wordOptions` id.
- `expanded-form` `digitIndex` and `highlight-digit {index}` count digits from the left.
- `area-tiles` features scale by `(area − 1) / 10`; `array-build` and `equal-groups` `product` by `(product − 1) / 10`; `equal-share` `items` by `(items − recipients) / 10`, so the easiest item scores 0 (03 §5.4).
- The property test's near-miss mutations (03 §9.4 step 5) also add or remove one piece, row, column, item, leftover or tile in these shapes. A decompose split line may also be taken away. `array.dims` exempts moving the split line, and `tiles.cover` exempts taking away a line when the rest is still a valid decomposition.

### Balance, story-problem and puzzle-grid models (#13)

- **Balance** follows K01's conventions above:
  - `make-equal` answers the units added to each pan, one per block or object.
  - In `fill-blank`, `place {side, term: {n}}` fills that pan's blank.
  - In `which-heavier` the pans hold the config's terms. MEA.16's worked solution places them again, so a single placement that matches a preloaded term changes nothing. Each preloaded term can be matched once. Any other placement adds to the pan: a repeat, a new term, or a `count` above 1.
  - A placed term (`count` copies, at most `MAX_BLOCKS`) goes on its pan as `+ term`, so the pan keeps a value.
  - A side's value uses × before + and −; objects count as `count × objectWeights[sprite]`.
- **Story-problem:** `situation` is the 03 §5.5 prior itself (weight 1). `extraneous` and `inconsistentLanguage` are 0 from the config alone; the generator sets them, and generator values win.
- **Puzzle-grid** answers `{ fill }`: rows × cols, each puzzle cell's value (given or filled), with `''` outside the puzzle, checked by `puzzle.satisfies` `{ variant, rows, cols, cells, constraints, palette }`. The generic `answer {values}` fills the blanks in reading order.
  - **What the widget draws (#13), every bound in the schema with a test each** (`test/puzzle-grid-domain.test.ts`; the layout holds the largest of each to the smallest play area, `packages/ui/src/widgets/puzzle-grid/layout.test.ts`):

    | Variant | Grid | Rules |
    |---|---|---|
    | `number-path` | 1–3 × 2–4, a cell at every position, each beside the one before it | one `adjacent-step`, a whole step 1–10 |
    | `sum-triangle` | 3 × 5, the six cells | one `line-sum` a side, in the order left, right, bottom |
    | `all-ways` | 1–5 rows × 2, every cell blank | one `line-sum` a row, row by row, all the same whole; tray numbers from 1 |
    | `shape-fill` | up to 4 × 4 | one `use-each` list; the tray holds `square` and `rectangle` |
    | `cage-sum` | 3 × 3 or 4 × 4 | `row-unique`, `col-unique`, and one `cage-sum` for every cage; every cell in a cage of at most 4 cells that touch |
    | `magic-square` | 3 × 3, a cell at every position | `line-sum` along whole rows, columns or diagonals (one a line), `use-each` |
    | `missing-digit` | 3 × 2–3 | a column sum or difference (K02 slice 6g): one `column-arith`, a cell at every position, digits 0–9, at least one blank; the digit tray |
    | `rect-ways` | 2–4 × 2 | every cell blank, one `line-product` a row, row by row, all the same area; tray numbers from 1 |

    Every given, tray number and sum is a whole number 0–99; the tray holds at most 14 different cards. `digit-cards`, `clues` and `coin-ways` are refused: the widget draws no such puzzle (later grades).
  - **One source of the rules:** `answerIssues` holds an item's `puzzle.satisfies` target to its config (variant, size, cells, a path's order, givens, rules, tray). `puzzleUnmet(config, fill)` reads the first rule a fill leaves unmet (`row`, `col`, `cage`, `line`, `step`, `ways`, `pieces`, `pairs`) with its cells; the widget marks them at the grid after a Check. On a fill with every blank from the tray it is null exactly when the checker accepts (500 seeds a shipped template). `uniqueSolution` is tested there too: one solution where a generator promises one; where it does not (`all-ways`, most `shape-fill` outlines) the checker accepts every solution. `rectanglePairs` pairs rectangle cells as the checker's `pairsUp` does.
  - **Numeric variants** (`cage-sum` mini-KenKen 3 × 3 and 4 × 4, `magic-square`, `missing-digit`, `sum-triangle`) take the config's own `cells` (`{ r, c, given?, blank?, cage? }`). Given cells keep their values, and every blank holds a number from the target's `palette` (required for these variants). The model's `fill` only takes palette values.
  - **Mini-KenKen** (`cage-sum`) is an n × n grid of the digits 1–n. The schema requires a square grid with a cell at every position, and palette and given values from 1–n. The checker rejects any other value or a missing position, whatever the target's palette says.
  - **Supported constraints:** `cage-sum`, `row-unique`, `col-unique`, `line-sum` and `use-each`. `use-each` covers the blanks, or every cell when it lists one value per cell. `adjacent-step` is accepted for `number-path` only (K01's PUZ.01): each cell, in `cells` order (the path), is `step` more than the one before it. Both target forms check it: K01's `[r, c]` targets (above) and config-cell targets.
  - **Not checked yet:** `equation` and `clue`, and `adjacent-step` on any variant but `number-path`. They fail the `puzzle-grid` schema, and the checker rejects them in both target forms. One rule (`stepHolds`) checks a number path's step in both forms: whole numbers of 0 or more, each `step` more than the one before. For a number path the schema rejects only configs that are structurally ungradable: a non-whole step, or a non-whole or negative given. It does not check the palette, and it does not guarantee that a correct fill exists. Solvability is the generator's job, verified by the 500-seed property test that replays every generated item.
  - **What the schema rejects:** configs that can't be met for structural reasons. That covers:
    - a palette or a given of a number grid that is not a whole number 0–99;
    - more than one `use-each` list;
    - a numeric `use-each` that isn't palette numbers for the blanks, or the givens plus palette numbers for every cell;
    - a `shape-fill` `use-each` whose pieces aren't in the palette, don't add up to the outline's cells, or need more rectangles than the outline has disjoint side-by-side pairs (a maximum matching). `shape-fill` outline cells must all be blank (as 03 §5.5 and `geo.compose` have them), so the matching sees every cell as free;
    - only `use-each` constraints are allowed for `shape-fill`.
  - **What it doesn't check:** whether the sums and uniqueness rules have a solution. That is the generator's promise. The property test replays each generator's solution through the model and checker (03 §9.4), as it does for `uniqueSolution`.
  - `shape-fill` (K01) keeps its own rules, with `cells` given as `[r, c]`.

## Conventions the U05 formats fix (#14)

### Measurement and geometry

The models follow the K01 shapes above (geo and mea generators), so every K01 template of these formats replays its solution through them.

| Format | Response | Checker target |
|---|---|---|
| `shape-sort` `sort` | `{ bins: Record<binId, cardId[]> }`: every bin listed (empty ones too); a card in no bin is in the tray | `sort.byRule` `{ cards: { id, props }[], bins: { id, rule }[] }` |
| `shape-sort` `find-all` | `{ ids }`, in the order picked | `select.exactSet` `{ ids }` |
| `shape-sort` `odd-one-out` | `choice`: the card id | — |
| `compare-length` `longer`, `shorter`, `indirect` | `choice`: the object id `obj-<i>` | — |
| `compare-length` `order` | `numbers`: the lengths in slot order (slot 0 first) | — |
| `compare-length` `how-much-longer` | `number` | — |
| `measure-length` `iterate` | `{ units, value }`: every laid unit's start (unit lengths from the object's start, smallest first) and the typed count | `units.iterate` `{ length, gapTolerance }` |
| `measure-length` `two-units` | `numbers` `[in unit, in altUnit]` | — |
| `measure-length` `read` | `pad`: `number`; `tap-tick`: `placement`, the tapped ruler mark (the object's end mark, `startOffset` + length); `pick`: `choice` `opt-<n>` | — |
| `measure-length` `estimate` | `choice` `opt-<n>` | — |
| `perimeter-walk` `total`, `missing-side` | `number` | — |
| `perimeter-walk` `design` | `{ w, h }`: the rectangle built, in grid units | `rect.perimeterArea` `{ perimeter?, area?, differentFrom?: { w, h } }`: any whole rectangle meeting them, not the same rectangle as `differentFrom` (turned counts as the same) |
| `shape-compose` `fill-outline` | `{ pieces: { kind, at, rot }[] }` | `compose.fill` `{ outline, pieces }` |
| `shape-compose` `place-relative` | `{ at, layer }`: the item's centre in the 100 × 60 scene (y down), `front` or `back` | `compose.relative` `{ word, box, scene }` |
| `shape-compose` `draw-on-grid`, `build-sticks` | `{ points }`: the corners in drawing order when the lines make one closed loop, otherwise the walk along every line and back (which repeats a dot, so it never passes) | `grid.polygon` `{ require, grid }` |

- **Ops beyond the 03 §5.5 list** (child input, not demo ops): `compare-length` `place {id, slot}` (`slot: -1` takes it out); `drag-card` and `drag-piece` take `remove: true`; `lay-unit` takes `at` (the start, default `index`) and `remove: true`. The answer controls use the generic `answer` op: `perimeter-walk` design enters `{ values: [w, h] }`, `measure-length` two-units `{ values }`, picks `{ id }`.
- **shape-sort** `drag-card {id, bin}` sorts (`bin: 'tray'` puts it back); in find-all `drag-card {id}` picks the card and in odd-one-out it chooses it. `sortCardProps` gives a card's flat rule props (`shape` plus ShapeProps; an object's props; a number's `value` and `even`).
- **Supported domain (U05 part 1).** Each of the five models exports its bounds and a `domainIssues(config)` its `configSchema` applies, so a config outside them is refused with the bound and the value (content-check runs every generated item through the schema). The bounds are what the widgets' stress stories draw at the smallest area (906 × 373), at or above shipped content:
  - measure-length: object ≤ `ML_LENGTH_MAX` 30 units, `startOffset` ≤ `ML_OFFSET_MAX` 10 on a ruler mark and the object ending by 30, ≤ `ML_LAID_MAX` 16 units of a kind laid, ≤ `ML_OPTIONS_MAX` 4 options each 0–99.
  - compare-length: 2–`CL_OBJECTS_MAX` 3 objects, length ≤ `CL_LENGTH_MAX` 20, offset ≤ `CL_OFFSET_MAX` 8, offset + length ≤ `CL_END_MAX` 24.
  - perimeter-walk: ≤ `PW_SIDES_MAX` 6 sides each ≤ `PW_SIDE_MAX` 20 (whole on a grid), the drawn figure ≤ 20 wide and `PW_HEIGHT_MAX` 15 tall, perimeter ≤ 120; design: area ≤ `PW_DESIGN_AREA_MAX` 36 and every rectangle to build within 12 × 5 squares.
  - shape-compose: ≤ `SC_PIECE_KINDS_MAX` 4 kinds and `SC_PIECES_MAX` 12 blocks, ≤ `SC_STICKS_MAX` 20 sticks and corners, outline ≤ `SC_OUTLINE_POINTS_MAX` 16 corners and `SC_OUTLINE_EXTENT_MAX` 5 block sides across, ≤ `SC_ANCHORS_MAX` 2 anchors, dot grid ≤ 6 × 3 (`geo.draw` defaults to it and refuses larger), required sides or right angles ≤ 8.
  - shape-sort: ≤ `SS_CARDS_MAX` 9 cards in a sort (`SS_PICK_CARDS_MAX` 7 in a find-all or odd-one-out), ≤ `SS_BINS_MAX` 3 bins, shape scale 0.5–2, turn within ±360°, number cards 0–999, rule numbers within ±999.
- **Undo ops (U05 part 1).** `align {id, remove: true}` (compare-length) slides an object back to where it started; `walk-side {index, remove: true}` (perimeter-walk) un-walks a side; `lay-unit` and `drag-piece` already take `remove: true`.
- **compare-length** objects start `offset` units right of the start line (all 0 when `aligned`); `align {id}` slides one to the line (no id: all), never in `indirect`. `misaligned` is not counted for `indirect` (the objects cannot move; `indirect` is its own feature).
- **measure-length** units are drawn to scale with `UNIT_SIZE` (cube 1, shell 2, stick 4, the generator's `NONSTANDARD_UNIT_SIZE`); a laid unit's id is `<unit>-<index>`. `slide-ruler {to}` puts ruler mark `to` under the object's start; `align-zero`, `read-end` and `count-units {unit?}` only mark.
- **perimeter-walk** sides go clockwise from the top left: a `rect` is `[top, right, bottom, left]`, an `L` is `[W, h1, w2, h2, W − w2, h1 + h2]`, and a `poly` is drawn convex with its corners on one circle (`polygonPoints`; every side exactly its length). `resolvedSides` works out the missing side.
- **geo.draw dot grids are `cols` × `rows`** (#14): the params `cols` and `rows` (each falling back to the older square `grid`, then 5) set the widget's `grid` and the `grid.polygon` target from the same values, and the worked example fits them. The K and G1 templates (GEO.02.t1, GEO.09.t1, GEO.09.t2) use wide grids, 3 rows × 6 columns: every dot is its own touch target (80 px in K, 64 in G1, 12 px apart), and five rows of K targets (about 448 px) do not fit a widget area's height, while six columns fit its width. Triangles, squares, rectangles, pentagons and hexagons all have 3-row examples.
- **shape-compose** fill-outline copies are `p-<kind>:<n>`; `rotate {id}` turns a tray piece by `rotationStep` (a placed copy about its centre). Place-relative `drag-piece` takes the item's sprite id (`relation.item`). The `rotations` feature comes from the generator's tiling (the model reports 0); `pieces` and `outline.linesHidden` count only in fill-outline, `require.count` only when drawing.

## Conventions the U05 formats fix (#14)

### Fractions (fraction-cut, fraction-pick, fraction-line)

The models follow K01's shapes ("Sharing and fraction formats" above). Picture geometry is `src/formats/fraction-geometry.ts`: the fraction-cut model computes its areas from it and the widgets draw exactly those parts, so a picture cannot disagree with its numbers. A rectangle-like whole is the unit box (x right, y down); a circle's parts are sectors in degrees clockwise from 12 o'clock. Parts are numbered in reading order (a circle: clockwise from 12 o'clock).

| Format / mode | Response | Checker / answer | Ops (args) |
|---|---|---|---|
| `fraction-cut` | `{ regions, shaded }` (+ `name: [a, b]` with `thenName`); null until the whole is cut | `fraction.cut { parts, shade, acceptNonCongruent, thenName? }` | `cut {line}` (guided line, from 0); free: `cut {dir: 'v' \| 'h', at}` (rect-like, 0 < at < 1; a grid snaps to cell lines), `cut {angle, through?}` (circle radius or diameter), `cut {dir, at, part}` (inside one part, only with `acceptNonCongruent`); `shade {part, off?}`; `separate`, `stack-parts` (views); `answer {values: [a, b]}` |
| `fraction-pick` `fair-or-not` | `choice` `yes` \| `no` | `choice` | `count-parts`, `highlight {id: 'stimulus'}`, `answer {id}` |
| `fraction-pick` `pick-picture`, `compare`, `equivalent`, `name` + `words` | `choice` option id (pick-picture: `pic-<k>`) | `choice` | `highlight {id}`, `overlay {a, b}`, `answer {id}` |
| `fraction-pick` `name` + `pads` (the default) | `numbers` `[a, b]` | `numbers`, ordered | `answer {values}` or `answer {value, slot}` (slot 0 top, 1 bottom) |
| `fraction-line` `partition` | `{ cuts }`: marks in units from 0, sorted; null while none | `fraction.partition { denominator, max }` | `drop {at, remove?}`, `partition {b}` (every non-whole k/b) |
| `fraction-line` `place` | `placement`, the value in units | `placement` | `drop {at}`, `hop {k}` (to k/denominator) |
| `fraction-line` `read`, `equivalent` | `numbers` `[a, b]`; `read` with `decimalLabels`: `number` | `numbers` (`equivalentOk` for equivalent) | `answer {values}` or `{value, slot}`; `label {a, b}`, `hop {k}`, `partition {b}` are visual hints here |

- **Taking back.** These are what the child's own touch sends to the model; they are not authored demo ops (`FORMAT_SUPPORT` and the widgets' demo op lists are unchanged, so a worked example cannot use them). Each thing a child does has an op that undoes it where it is: fraction-cut `mend {line}` / `mend {dir, at}` / `mend {angle, through?}` joins the parts along one cut (a joined part is filled only when every piece was; a guided line whose cut is gone can be cut again) and `shade {part, off}` empties a part; fraction-line `drop {at, remove}` takes a mark away and, in `place`, `drop {remove}` takes the point back; fraction-pick `answer {id, off}` takes that pick back.
- **Supported domain** (schema and `apply`, one test per bound in `src/formats/fraction-domain.test.ts`). fraction-cut: 2–12 parts; `shade` 0–`parts`; grids 1–12 cells a side and ≤ 100 cells; never more than 12 parts on screen; a free cut leaves no piece under 1/24 of the side or 15° (finer than any part `fraction.cut` accepts); typed names are whole numbers 0–99. fraction-line: `max` 1–3; `denominator` 1–12; `partition` 2 or more parts a whole and ≤ 6 on the whole line (a pin for every mark, a full target with its gap in the smallest area), never with `ticksShown` or `labels: 'all'` (they are the answer); a target placed on shown ticks has `denominator < 2b` (only its own tick is within the 1/(2b) tolerance, `placeTolerance`); target `b` 1–24 and the target on the line; ≤ 12 marks; typed numbers whole 0–99, a decimal 0–`max`. fraction-pick: 3–4 options (pictures stay big enough to count their parts in the smallest area); exactly 3 options when any card has no picture (word and symbol cards are wide: a fourth scrolls the smallest area in K); pictures 1–12 parts, `shaded` ≤ `parts`; overlay `b` 1–12, `a` ≤ `b`.
- **Placing** (`snapPlacement(config, at)`): a point dropped on a fraction line lands on the nearest tick when ticks are shown (a tie goes to the smaller) and otherwise where it is put, to a millionth; the widget sends the raw place and the model lands it, so the widget and the `placement` checker read one value.
- **Guided lines** (`guidedLines(shape, parts, gridSize)`; their count is `cutLines` in `generators/frac/partition.ts`): a circle's diameters for an even count (line i through i·360/parts and the opposite angle) or radii for an odd one; a rect or square in fourths the cross (line 0 vertical, line 1 horizontal); a grid strips along cell lines (columns if they divide into the parts, else rows); otherwise vertical lines at k/parts. Cutting a line again does nothing; cutting a filled part leaves both pieces filled; a circle with one radius is still whole (a slit).
- **Congruence** is the widget's rule (the response holds areas only): without `acceptNonCongruent` every cut runs the full length, and equal-area parts made that way are congruent; with it, `cut {…, part}` cuts inside one part, so equal areas of different shapes can be made (FRA.14, FRA.16).
- **Schemas.** fraction-cut: 2–12 parts, `shade ≤ parts`, `thenName` needs `shade ≥ 1`, `gridSize` exactly on the grid (≤ 100 cells, sharing evenly into the parts; guided grids need strips). fraction-pick: every mode with options shows ≥ 3 with distinct ids (03 §5.1), pick-picture options are `fraction` pictures, fair-or-not and name have a `stimulus` (fair-or-not a fraction), only `name` has `nameInput`. fraction-line: `partition` has no target and 2+ parts; the other modes have a target on the line, `read`/`equivalent` targets (and `place` targets with ticks shown) sit on a tick, `read` asks for the line's own denominator, `decimalLabels` are tenths, at most 12 parts a whole.
- **Fraction pictures** (`fractionPicture(shape, parts, equalParts)`): equal parts are the guided cut of the whole, exact by construction. Unequal parts use `UNEQUAL_WEIGHTS` (the biggest part ≥ 1.5 times the smallest, so no unequal picture passes for equal): an off-centre cross for a rect in fourths, an off-centre chord for a circle in two, otherwise strips or sectors of different sizes. The first `shaded` parts are filled.
- **Features.** fraction-pick reads only sets and maxima of what it shows (options are shuffled): `denominator` is the largest shown − 2, and `unequalDistractor` an unequal option that is not the answer. fraction-line's `ticks.hidden` is 0 in `partition` (it never shows the ticks it asks for). Where frac.partition emits a feature itself (`denominator`, `parts.hard`, `shape.circle`), its value wins.

### Time and money

Money helpers (purses, trays, multiset keys, fewest pieces) are in `src/formats/money.ts`. A dollar bill (`dollar`) is 100¢.

| Format | Response | Checker target |
|---|---|---|
| `coin-pay` `pay` | `{ coins: { penny, nickel, dime, quarter, dollar? } }`: the tray's counts (`dollar` only when the purse has bills) | `coins.total` `{ cents, purse? }`: any pieces worth `cents`, within the purse when given |
| `coin-pay` `requireFewest` | same | `coins.fewest` `{ cents, purse? }`: also the fewest pieces the purse allows (no purse: every coin unlimited, no bills) |
| `coin-pay` `new-way` | same | `coins.total` (or `coins.fewest`) with `found`: the tray's multiset key must not be in it |
| `make-change` | `{ coins }`: the change given | `coins.total` `{ cents: paid − price, purse? }` |
| `coin-count` `cents` | `number` (cents) | — |
| `coin-count` `dollars-cents` | `numbers` `[dollars, cents]` (ordered) | — |
| `coin-count` `compareWith` | `choice` `left` \| `right` \| `same` | — |

- **Multiset key** (`trayKey`): `q<n>d<n>n<n>p<n>`, quarters first, with `b<n>` in front when the tray holds dollar bills (`"q1d0n1p0"`, `"b1q1d0n0p0"`). `found` keys are compared in canonical form (a `b0` prefix is dropped), and every `found` key of a `new-way` config is a way to pay `target`.
- **Ops.** coin-pay and make-change `drop {coin, to?, index?}`: one piece from the purse into the tray (never more of a kind than the purse holds); `to: 'purse'` takes one back (the tray's `index`-th piece, else the last of that kind). coin-pay `count-up {coin?}` drops `coin` and says the new running total (no `coin`: counts the tray, biggest first), `say-total` says the tray's total. make-change `count-up {to}` gives the one piece worth `to` − (price + change so far), or nothing when no piece of the purse is. The generic `answer {coins}` sets the whole tray. coin-count `sort-coins` (biggest first, bills before coins, stable), `count-up {index, side?}` (the running total is the sum of the pieces shown up to `index`), `say-running {value}`, and `answer {value}` / `{values}` / `{id}`.
- **coin-count pieces** are drawn bills first, then the coins in config order (a `sorted` config lists them biggest first). Ids are `bill-<i>` and `coin-<i>` (config index), `r-bill-<i>` and `r-coin-<i>` for the `compareWith` purse.
- **Config rules** (`configSchema`): the purse can pay the target (make-change: the change) exactly, within its counts; at most $10 to pay (`MAX_PAY_CENTS`); `found` only in `new-way`, and a way not found yet exists. coin-count draws every piece as its own tap target: at most 12 coin slots a purse (6 each with `compareWith`), a bill ($1, $2, $5, $10 or $20) taking 3.
- **Features.** coin-pay `target` and make-change `change` are `(cents − 1) / 25`; coin-pay `kinds` counts coin kinds (bills are the `dollars` feature: target ≥ 100¢); coin-count `kinds` counts bills as one kind and both purses' coins; make-change `crossDollar` is a whole dollar strictly between price and paid.

The clock models follow #84's "Time formats" conventions above. Face arithmetic is in `src/formats/clock.ts`: one face time `t` (minutes after 12:00, 0–719) drives both hands, the minute hand at 6° a minute and the hour hand at 30° an hour plus 0.5° a minute, so they never disagree (at 3:30 the hour hand is exactly halfway between 3 and 4).

| Format | Response | Checker target |
|---|---|---|
| `clock-set` | `{ h, m }`: the time the hands show (h 1–12); null until a hand moves | `clock.time` `{ h, m }` (#84) |
| `clock-read` `digital-pad` | `numbers` `[h, m]` (ordered, h 1–12) | — |
| `clock-read` `pick` | `choice`: an option id (`opt-<h>` for #84's hour picks) | — |
| `clock-read` `ampm` | `choice` `am` \| `pm` | — |

- **clock-set ops.** `drag-minute {to, dir?}` turns the long hand to minute `to`, snapped to `precision`, the shorter way round (half an hour goes forward) unless `dir` is `cw` or `ccw`; passing 12 carries the short hand to the next hour or back. `drag-hour {to}` turns the short hand to hour `to` keeping the minutes (the long hand goes round with it), so `drag-minute {to: m}` then `drag-hour {to: h}` sets h:m from any start (#84's solutions). `count-fives {from, to}` and `highlight-hand {hand}` are visual; `answer {h, m}` / `{values}` sets the time.
- **clock-read ops.** `point-hour`, `point-minute`, `count-fives {to}` (from 12) are visual; `answer {values}` or `{id}`.
- **Config rules.** Times are whole h 0–23 and m 0–59; the target and start minutes are multiples of `precision` and differ on the face; `elapsed` goes with `prompt: elapsed` and its `from + minutes` is the target. A pick (not `ampm`) shows 3 or more distinct options; the digital pad has none; `ampm` is picked.
- **Features** read the target time, not the snapping (as time.clock): `precisionFeatures` (the same table as the generator's), `afterHalf` m ≥ 30; an hour pick (every option an `opt-<h>` id) reads no minutes, so it has no precision feature.

**Supported domain (#14).** Every number a config can carry is bounded by what the widgets draw; the shared schema or the format model refuses anything else with a message that names the bound, content-check runs both (V13), and `formats-u05-time-money-bounds.test.ts` has a test for each. Constants are in `packages/shared/src/items/widgets.ts` and `core.ts`.

| Input | Bound |
|---|---|
| A time (`target`, `start`, `time`, `elapsed.from`, the `clock` stimulus) | whole `h` 0–23, whole `m` 0–59 |
| clock-set `precision` | 60, 30, 15, 5 or 1; `target.m` and `start.m` are multiples of it; `start` is not already the target |
| clock-set `elapsed.minutes` | 1–719 (`CLOCK_ELAPSED_MAX`: under 12 hours, so the answer is never the start time again); target = from + minutes |
| clock-read pick `options` | 3–4 (`CLOCK_READ_OPTIONS_MAX`), distinct ids and labels, labels 1–8 characters (`CLOCK_READ_LABEL_MAX`) |
| coin-pay `target`, make-change `paid` | 1–1000¢ (`MONEY_CENTS_MAX`); make-change `price` 1–999¢ and under `paid` |
| A purse count | 0–12 of a kind (`PURSE_COUNT_MAX`) or `'unlimited'` |
| A purse's kinds on a narrow board (make-change, with or without its count-up line; coin-pay `new-way`) | at most 4 stack units, a coin kind 1 and the dollar bill 2 (`PURSE_NARROW_UNITS_MAX`): one row |
| Pieces in the tray (coin-pay, make-change; one count-up hop a piece) | coin-pay `pay`: at most 12 (`TRAY_PIECES_MAX`), in two rows of piles. A narrow board (make-change; coin-pay `new-way`): at most 5 (`TRAY_NARROW_PIECES_MAX`), in one row (`payTrayCapacity`, `changeTrayCapacity`). A drop into a full tray does nothing; a config whose fewest-piece answer needs more is refused; a new-way item needs an unfound way that fits the tray |
| coin-pay `found` | at most 3 ways (`COIN_FOUND_MAX`), each a way this purse and tray can pay, at most 5 pieces (`COIN_FOUND_WAY_PIECES_MAX`), none twice |
| coin-count purse, the `coins` stimulus | 1–12 coin slots (`COIN_SLOTS_MAX`; a bill takes 3, `BILL_SLOTS`), 6 a purse with `compareWith`; bills of 1, 2, 5, 10 or 20 dollars (`BILL_DOLLARS`) |

- **No dead ends in make-change.** The tray holds 5 pieces because that is what one row of piles by kind holds at the K target size (80 px) in the 408 px the tray has beside the tags and the count-up line at 906 × 373, with 24 px of every piece showing (three or four piles and two more pieces); at the standard size the same tray has room to spare. So a config is refused unless the count-up it teaches (`countUpPath`: from the price, always the biggest piece the count so far is a whole number of, never past the amount paid: pennies to the next five, a nickel to the next ten, and so on) fits the tray, not only its fewest pieces: 10¢ paid with $1.00 is refused (four dimes and two quarters), 65¢ is accepted (a nickel and three dimes). A full tray that is not the change is a state the widgets name: a note over the dimmed purse and a spoken line ("The tray is full. Take a coin back."), with the one cue on the coin that went in last. coin-pay does the same.
- **A coin item's answer is the one its config implies** (`coinAnswerSpec`, `coinAnswerIssues`; content-check property 3.coins). The `coins.total` and `coins.fewest` checkers take `purse` and `found` as optional (no purse: every coin unlimited, no bills), but the widget judges a full tray with the config's purse to tell a child when it is not the answer. So a coin-pay or make-change item must carry exactly: the checker (`coins.fewest` with `requireFewest`, else `coins.total`; make-change `coins.total`), `cents` (the target, or paid − price), `purse` equal to the config's (never left out), and for `new-way` the config's `found`. Anything else is a content-check error, so Check and the full-tray note never judge against different purses.
- **No tolerance band.** The clock-set response is always a snapped time (the model snaps the long hand to `precision` before it answers, and the generic `answer` op does nothing for a minute off that grid) and `clock.time` compares face minutes exactly, so a hand left near the target is either on it or not, the same for the model and the checker.
- **a.m. / p.m.** (`clock-read` `ampm`): the clue is the scene, a daily event drawn and named beside the clock (`AMPM_SCENES`: wake-up, breakfast, lunch, dinner, bedtime; the `event-<id>` sprites), each of which happens in one half of the day. `ampm.scene` is one of them, `time.h` is the time of day meant (7 p.m. is `h: 19`) within the hours that event happens, and `ampm.isPm` agrees with it. The sky then (`isDaylight`, 6:00 to 17:59) is drawn beside the scene as a second, agreeing clue.
- **A clock or coins stimulus is not shown in any format yet.** No format's layout is proven to hold one in the smallest area (a clock face with numbers needs 280 px), so a `clock` or `coins` stimulus anywhere in a generated item (a format's own picture, a choice card, a compare side, an order card, a hint overlay) is a content-check error (`misplacedTimeMoneyPictures`, property 3.picture). The clock and coin formats draw their own.
- **Taking back.** Each thing a child does is undone where it sits: a coin in the tray goes back with `drop {coin, to: 'purse'}` (the widget: tap or Enter on the coin, then on the purse; or drag it back), which also removes that coin's hop from the count-up line; a hand is turned back the way it came. A typed digit is rubbed out with the pad's backspace.

## Tests

- `pnpm exec vitest run --project engine`: unit tests under `src/` and the fixture property test under `test/`. Seeds come from `CONTENT_PROPERTY_N`: 50 locally, 100 on PR CI, 500 nightly.
- `pnpm content:validate` also runs the property test on every template, through `tools/content-check`.
- `pnpm test:sim`: the 04 §8 simulated-learner harness in `test/sim/` (`vitest.sim.config.ts`; CI runs it in `verify`, and nightly). Synthetic children with a hidden, downward-closed mastery set answer real generated items. The harness compiles the current content sources, so it moves from the fixture graph to the full graph as the curriculum lands. It prints a metrics table and asserts only the 04 §8 thresholds, never exact numbers. `@number-island/engine/sim` exports the simulated learner for the progression benchmark (`apps/web/benchmark`, `docs/BENCHMARK.md`) and tests; the app never imports it.
