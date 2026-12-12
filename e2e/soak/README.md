# Soak: a scripted play-through with measurements (#34)

A kindergartner and a second-grader play the real app on the tablet profile (960×600, touch-capable,
CPU slowed 4×), with Playwright pointer actions (mouse-type pointer events, not touch events), against the local app and API. It records what a child
would see and hear, then `report.mjs` turns it into one JSON and one table. It is not a test of
behaviour: it asserts only that each run reached the place it was driving to, and never on
elapsed real time. Where the compare-length lanes ignore a pointer tap, the script falls back to a
DOM click; the report header prints how many such fallbacks the runs used. It is not part of CI (`e2e/playwright.config.ts` runs `e2e/tests` only).

```sh
pnpm soak                      # every run (several hours); pick runs with --grep
pnpm soak --grep "tour K"      # one grade's workshops
pnpm soak:report m             # out/soak.md and out/soak.json for pass "m"
pnpm soak:test                 # unit tests for the report's audio rules (lines, overlaps, effects)
node e2e/soak/itemloop.mjs before after   # the item loop (#34): density old/new, prompt→answerable, locked after wrong, guide, praise by format
pnpm soak:accept               # the acceptance (#34): accept tours + first runs, then accept.mjs (exit 1 on a miss)
SOAK_PASS=s20 pnpm soak --grep "^soak "   # the 20-minute soak per grade; then: node e2e/soak/accept.mjs s20
SOAK_PASS=demo SOAK_VIDEO=1 SOAK_CPU=1 SOAK_WRONG_EVERY=1000 SOAK_PORT=8798 pnpm soak --grep "demo [K2]$"   # the #35 demo: one request per grade at real speed, one wrong answer; videos in e2e/soak/out/test-results/
```

**Acceptance (`accept.mjs`).** From the app's own telemetry only, gated on every returning
session (the accept tours): math density is `session.ended.mathMs / activeMs` of the run's
session (04 §7a), at least 70%; first problem is the app's `first-problem` performance measure
(tap on a request → its first widget mounted, `island/firstProblem.ts`, 05 §2), at most 10 s.
RESULT is PASS when every gated run passes (a pass with none is a miss). Beside them, not gated: tap → first answerable,
and session start → first answerable (⚠ over 10 s). Errors are console errors, page errors
(uncaught exceptions; Playwright reports unhandled rejections there too) and the probe's own
`unhandledrejection` / `error` events; console warnings are listed once per class. A soak run
passes with zero errors. Tables: `out/report-accept-<pass>.md` and `.json`.

A measure that is missing or not a number is a miss, never a pass, and so is a run file of the
pass that cannot be read. A pass's files are the ones whose recorded `pass` is its name. An accept
tour plays a request card that shows its workshop's material, or, for a workshop that makes none
of its own, whose place tag is its building; with no such card the tour fails and the report
misses it. The Lantern Grove and Ten-Boat Dock tours seed a child not marked advanced, as their
own specs do: an advanced child's grade prior is a grade up (04 §5), and the planner then sends
their requests elsewhere. `pnpm soak:accept` (`accept-run.mjs`) first removes the run files of an
earlier invocation of the pass, then runs the pass and the report, and fails if any run did not
complete even when the rest would pass.

First runs are played and printed with where their time went (onboarding, placement, play), not
gated: a first day is the onboarding session: it ends at the first build; reported, not held to
the 70% bar (04 §7a). They use the child's default session length (`settings.ts`, K 10 min). A
first run with errors still misses.

Runs (`soak.spec.ts`):

- `tour <grade> <workshop>`: home → one request in the workshop → parade → home, for all 14
  workshops. For three workshops per grade the tour goes on: build, decorate, the book, the jar, a
  festival request, then play until the wind-down.
- `plain <grade>`: one session at a believable level and default settings, the recommended request
  again and again until the app's own wind-down. Its `session.ended` gives the math density.
- `first-run <grade>`: a new child from the guide chooser to the first sunset.
- `accept tour <grade> <workshop>`: one request in each workshop on the grade's level, then the
  island's exit (the session ends, `child-exit`), for `pnpm soak:accept`.
- `soak <grade>`: plain sessions back to back for `SOAK_MINUTES` (20), heap at each session end.

Environment:

| variable | default | meaning |
|---|---|---|
| `SOAK_PORT` | 8797 | the local API and app port |
| `SOAK_PASS` | `measured` | a prefix for this pass's files in `out/` |
| `SOAK_CPU` | 4 | CPU slow-down (CDP); 1 for normal speed |
| `SOAK_SHOTS` | off | `1`: screenshots at fixed moments into `out/shots/` |
| `SOAK_VIDEO` | off | `1`: Playwright video of each run |
| `SOAK_FULL` | on | `0`: tours play the request only (no build-to-sunset) |
| `SOAK_MINUTES` | 20 | the soak's length |
| `SOAK_WRONG_EVERY` | 3 | every n-th answerable item is answered wrong first; the others right from the item on screen |

Files: `probe.ts` (in-page recorder: screen states, frames, sounds and their bus, taps),
`record.ts` (console, heap, CPU throttle, load, the run file), `play.ts` (drives one request),
`answer.ts` (answers by widget format, right from the logged item or wrong on purpose),
`island.ts` (seeds and island moves), `report.mjs` (the tables).

What the script cannot read off a widget it learns from a wrong first try (the item is logged with
the attempt), so formats without a reader always get a wrong first try; the report shows the share
per workshop. A request it cannot finish ends as `stuck` with the widget's HTML in `out/dumps/`.
