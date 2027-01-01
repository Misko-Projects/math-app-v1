# The progression benchmark

Plays invented families through the game's own rules and reports what their menus offered, what
their requests paid and how long their buildings took. Use it before and after a change to
planning, recipes, workshop access or difficulty, with the same seeds, and compare the two runs.

It answers questions such as "do fewer menus lack light?". It cannot say whether a child enjoys a
change: the children are simulated, and their times are modelled. That is what
[`PLAYTEST.md`](PLAYTEST.md) is for.

## Running it

```sh
pnpm content:build                       # once, and again after content changes
pnpm benchmark --out main                # the full set: 32 scenarios × 20 seeds, about 3 minutes
pnpm benchmark --out mine                # the same on your branch, or with --intervention <id>
pnpm benchmark compare benchmark-reports/main.json benchmark-reports/mine.json
```

Each run writes `benchmark-reports/<name>.json` (every run, for a script) and `<name>.md` (tables,
for a pull request). `pnpm benchmark --help` lists the options: `--set fast` plays eight scenarios
on one seed in a few seconds, `--scenario <text>` only some scenarios, `--seeds 1-40` other seeds.

**Reports stay on your machine.** The folder is ignored by git. A report holds totals about
invented children: no event log, no names, no dates and no paths. The benchmark reads no family's
data, and the game sends it none. Put the tables you need in the pull request, not the JSON.

**The same inputs give the same bytes.** The random numbers come from the seed, the time is
simulated, and the time zone is UTC. If two runs of one commit differ, that is a bug.

`pnpm test:benchmark` runs the benchmark's own tests, the fast set among them. CI runs it in the
`sim` job.

## What is played

A scenario is one family for 14 days, reported as week 1 and week 2. There are eight paths, each
for a kindergarten (`k`) and a grade 2 (`g2`) child, on level and advanced:

| Path | Who plays | What the family does |
|---|---|---|
| `solo` | One child, 5 days a week | Takes the recommended card 60% of the time and builds whatever it can pay for |
| `sibling` | The child and one of the other grade (on level), 5 days each | As `solo`, on one island |
| `unequal` | The child 6 days a week, the sibling 2 | As `solo` |
| `casual` | One child, 3 days a week, 5 minutes a session | Picks any card, builds half the time it could |
| `saver` | One child, 5 days a week | Saves for the next new workshop and spends on nothing else |
| `solo-unplaced` | As `solo` | **Placement is skipped** |
| `menus-starter` | As `solo` | **Fixed island**: only the workshops of the first day, nothing is ever built |
| `menus-full` | As `solo` | **Fixed island**: every workshop stands from the start, nothing is ever built |

- **Workshop access.** On an evolving island the family starts with the pier, Road Crew and Lantern
  Grove, and gets the other workshops by unlocking, paying for and building them, as in the game.
  The two fixed islands show what the planner does when access is not the limit. Read them for the
  menus only: they have no builds, no eligible menus and no stock.
- **Placement.** Every scenario but `solo-unplaced` plays the placement adventure first, and its
  boxes pay for the first build. `solo-unplaced` starts from what the child's grade suggests and an
  empty Storehouse, as the seeded test profiles do. Do not compare it with the others as if only the
  child differed.
- **Starting balance.** Nothing, in every scenario.

**What is real.** The plan, the placement, the choice of items, the judging of answers, hints,
what a request pays, the build sheet, the plots offered to build on, prices, unlocks, the road,
arrivals and the first run are the app's own functions, called in the order of the app's screens.
Nothing is copied. `test/app-trace.test.tsx` opens the app's real child home at chosen moments of a simulated family's
log and requires the same menu, the same build sheet, the same request when the same card is
tapped, and the same events from a build. `test/store-parity.test.ts` does the same for the
in-memory log against the app's database.

**What is assumed.** The child's hidden ability, answers and speed are the engine's simulated
learner (04 §8). What the child picks and builds is `policy.ts`. Every number of both is in the
report's policy digest. The app stays open for the whole run, so a lesson queued at the end of one
session opens the child's next menu; a real app that was closed in between has forgotten it.

**What is left out.** Badges and their cards, decorating, gifts, milestones and the weekly event:
no menu, price or payment reads them.

## What the numbers mean

Every report carries these definitions (`definitions`), from `apps/web/benchmark/metrics.ts`.

A **menu** is what the child saw when a card was picked. The island plans again after every
request and every build; menus nobody picked from do not count.

The **target** is the unlocked building or level with the least missing: the first one on the
build sheet that cannot be paid for yet. The **next workshop** is the same among new workshops,
leaving out three: the pier, Road Crew and Lantern Grove. The game as shipped lets a family use those
before they are placed. That list is fixed and only says how the reports count. If a change gives one
of the three a price, it still does not count as a new workshop. The family then has to build Road Crew
or Lantern Grove before it works; the pier always works, whatever it costs, because the planner needs it. The target is nearly always an upgrade, so the two are counted apart.

| Number | Counted | Out of |
|---|---|---|
| All-pier menus | Menus on which every card is played on the pier, as the cards show it. The short check of a new strand is played there whatever its workshop, so it counts as the pier | Menus |
| Played on the pier | Requests played on the pier, strand checks included | Requests |
| No stone; no light; neither | Menus on which no card pays it; three separate counts, so a menu without light may still pay stone | Menus |
| Eligible menus | Menus shown while something unlocked lacks materials | Menus on evolving islands |
| Match (offered) | Eligible menus with a card that pays something the target lacks | Eligible menus |
| Any recipe (**proxy**) | Eligible menus with a card that pays something *any* unlocked recipe lacks. It is always at least as high as a match, and says less | Eligible menus |
| Picked | Picks of a matching card | Eligible menus |
| Credit | Requests that really brought something the target lacked. A card's promise is not a credit: answers can go wrong, and Road Crew lays one stone on the road | Eligible menus |
| Saving for a workshop; card for it; credit for it | The same three for the next workshop | Menus on evolving islands; the menus while saving |
| Materials that match | Materials the target lacked (in the JSON and in `compare`) | Materials brought by requests picked on eligible menus |
| Reviews done | Skills due for review at the start of a session and no longer due at its end, answered right or wrong. Read it with **reviews due a session**: about a week after placement, the skills placement assumed fall due together, far more than a session holds, and the share drops without fewer reviews being done | Skills due |
| Same template; same item | Items on a template already met this session; items with a template and numbers already met this run | Items |
| First try | Items right on the first try | Items |
| Seconds an item; minutes a session | **Modelled**, not measured | Items; sessions |

**Items** are the items of requests. The boxes of the placement and the items of a strand check are
counted apart (`probes`): they are chosen to find the child's level, so they are often wrong. A
session's time holds them all, and a session with only boxes in it still counts as a session.

Whole runs on evolving islands also have:

- **New workshop built**: the first one besides those three, with the family requests
  played before it.
- **First card in one**: the first menu with a card played in such a workshop, for each child. A
  workshop can stand for days before it suits anything the child is learning.
- **Requests waited** (requests to completion): the family requests between first seeing a recipe
  unlocked and building it. What costs nothing is left out, because nobody waits for it.
  Recipes not built by the end are in **unfinished** and not in the mean, so read the two together.
- **Locked again**: recipes that were unlocked, were not built, and are locked when the run ends. A
  recipe can need a skill that placement assumed, and a failed review takes that skill away.
- **Menus in a row without a match** and **requests in a row without credit**: the longest streak
  for one child.
- **Stalled run**: 12 or more family requests in a row while something unlocked was short and
  nothing was built.
- **Stock**: stone and light in the Storehouse at the end of each week. The JSON has every material.

A number with nothing to count is a dash, not 0.

## Trying a change

**A change in the code.** Run the benchmark on `main` and on your branch.

**A change you only want to try.** Add a file to `apps/web/benchmark/interventions/` and run it
with `--intervention <id>`; nothing of the baseline is edited. An intervention can replace the
content (a recipe, for example), the starting materials, the plan, or the menu's last step (`menu`,
where a friend asks for what is short). `example-start-with-light.ts` is one to copy. Raise its
`version` when you change what it does.

An intervention's `menu` may also name a building to suggest. Nobody in the simulation reads a hint,
so what a family makes of it is an assumption the intervention states: `follows` is the share of
visits to the island on which the child goes by the building suggested with their own last menu. On
such a visit they put it first and spend nothing on another card that would leave less than it
costs (`following` in `policy.ts`). Try a suggestion with families that always, half the time and
never follow it.

`fittingWorkshop.ts` holds what #366 tried this way, none of it adopted (04 §6.3). Seeds 41 to 60
were left unused there. They are kept for a fresh judgement of `keep-basics`; do not run it on them
before its limits are written down.

Seeds 61 to 80 were used once, by #368's trial of another look for a skill that comes back
(04 §6.3).

`recipeBalance.ts` holds what #371 tried: other recipes, and a gift of spare materials to the crew of
the weekly event. Nothing of it was adopted (04 §6.3). The gift uses the hook `crew`: on the day of
play a weekly event falls on it is asked after each time the family builds and when a session ends,
until it returns something, which is then spent. The simulated family gives whenever it can, so what such a run shows is an upper bound.

`planners-own-menu.ts` turns off the friend who asks for what the family is short of (04 §6.3). The
benchmark plays that rule as the app does, so a run with it and one without show what it brings on
one commit, whatever the content is by then.

```ts
const intervention: Intervention = {
  id: 'cheaper-bakery',
  version: '1',
  summary: 'The first bakery costs 5 less light.',
  content: (base) => ({ ...base, gameData: withCheaperBakery(base.gameData) }),
};
```

**A change in the game data** (recipes, unlocks, residents: `packages/content/game/`) has its own
digest in the report, because the content hash leaves game data out. `compare` refuses two reports
with different game data, so a recipe never differs unnoticed. When the recipes are the change you
are measuring, add `--allow-game-data`: the plans are seeded alike, so the runs still pair, and the
comparison says that the game data differs.

**A change in the learning content** (skills, templates, narration) gets a new content hash, and the
plans are seeded with that hash. Two such runs are not paired, so `compare` always refuses them. Try
the change as an intervention first, on the old content. Once it is in the YAML, the report's
`intervention.playedContent` shows whether the sources now hold exactly what you tried. The same
goes for a branch that also adds narration: measure its code before the content commit, or on top
of `main`'s content.

## Comparing

`compare` pairs the runs by scenario and seed and reports, for every number, the mean of both, the
mean difference with its standard error, and in how many seeds it went up, down or nowhere. It lists
first what differs by two standard errors or more. There are over two thousand numbers, so some of
those are chance. A mean here is the mean of each seed's own rate, while a report's tables pool all
seeds, so the two can differ a little. Decide what you expect to move before you look, and check what should not have.

It refuses, naming every reason, when the reports differ in the scenario set, the scenarios, the
seeds, the days, the policy or its numbers, the content hash, the game data (unless allowed), or the
definitions. It works the rates out again from the counts, so it also refuses a report whose
definitions are not those of the checkout it runs on. `pnpm benchmark summary` refuses that report
too, because its numbers would stand under the wrong names. Part of a report is never compared.

When you change the benchmark itself:

| You change | Then |
|---|---|
| A scenario, a seed set or a starting balance | Raise `SCENARIO_SET_VERSION` (a test fails until you do) |
| How a simulated child picks, builds or answers | Raise `POLICY_VERSION` (numbers and the first day are in its digest) |
| The first day (`START` in `family.ts`) | Nothing to raise: it is in the policy digest. See below for `main`'s side |
| A counter or a definition | Nothing to raise: the definitions are compared, with each other and with the checkout's |
| The report's shape | Raise `REPORT_SCHEMA` (a test fails until you do) |

Reports from before such a change no longer compare. Run both sides again.

**When the branch moves the first day**, a report of plain `main` does not compare with it, and must not: the
plans are seeded with the time, so another day draws other plans. In a scratch checkout of `main`, set `START` to
the branch's value, change nothing else, and run `main`'s side there. The runs then pair, and what differs is the
change. #367 did this: the day moved from 2026-01-05 to 2027-01-04, because the K offset rule (04 §2.4) reads
the time of a session and holds from that day on.

## When a run stops

A run stops at the first thing that cannot happen in a real family, naming the scenario and the
seed: a session, a request or a visit that never ends, a clock that stands still, a plan with
nothing to play, a request paid twice or for more than its right answers, more spent than the
family had, a Storehouse that does not match its log, two buildings on one plot. There is no report
then. Fix the cause; do not leave the seed out.

One stop can come from recipes alone: "the boxes did not pay for shell-cottage". The boxes of the
placement deal out the recipe of the cottage's level 1, unit by unit and over and over, until the last
box; a first builder gets at least as many units as the first building costs
(`apps/web/src/placement/cargo.ts`). A sibling builds level 2 from them. If level 2 takes the same
materials in another ratio, they can end up with a first building they cannot pay for, in the app too.
If it takes a material that level 1 does not, the app offers no first building at all, and nothing stops.

A home that has no place yet, because the island keeps its plots for another building, does not stop a
run: the child closes the build sheet and plays on, as in the app.
