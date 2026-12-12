# Number Island v1: QA report (#35)

The final QA of v1: the golden journeys of 09 §3 in CI, the bundle budgets, and the time to
interactive on the children's tablet. Slice 1 of #35 (PR #215). Slice 2 (the bug bash of what a
child or parent sees) adds which requests the Practice Pier plays, and an accessibility audit.
The closing slice (PR #218) corrects the time to interactive, re-reads the budgets and adds the
acceptance table below.

## v1 acceptance (issue #35)

The four criteria of #35 and their evidence. CI evidence is run
[48993233298](https://github.com/Misko-Projects/math-app-v1/actions/runs/48993233298) on `b15d8eee`,
the parent of the commit that adds this section (this section is documentation only, so the run on
its own commit tests the same code): all 26 checks green, no test failed, none retried.

**1. The golden journeys of 09 §3 pass in CI.** Journeys 1, 7a and 7b are the `golden-setup`
project and run first in each of the ten e2e shards (tablet profile); the others run in the
`chromium-desktop` and `android-tablet` projects, or the tablet only where marked.

| Journey | Spec › test | Where it ran green in run 48993233298 | Duration |
|---|---|---|---|
| 1 | `journey-1-setup.spec.ts` › golden journey 1: fresh setup, two children, this device paired, a second device joins | all 10 shards | 7.9–12.0 s |
| 2 | `journey-2-first-run.spec.ts` › golden journey 2: a kindergartner’s first run, by taps, to the sunset | shard 3 (desktop), shard 8 (tablet) | 18.4 s, 21.9 s |
| 3 | `journey-3-placement.spec.ts` › journey 3: grade 2, above grade, every answer right: grade-3 skills assumed | shard 3 (desktop), shard 8 (tablet) | 20.7 s, 14.6 s |
| 4 | `journey-4-returning.spec.ts` › golden journey 4: a returning child completes requests in three themed workshops, builds, and the day winds down | shard 3 (desktop), shard 9 (tablet) | 3.3 min, 3.5 min |
| 5 | `journey-5-mistake-path.spec.ts` › golden journey 5: wrong answers bring hints, an easier tier and an alert for the parent | shard 9 (tablet only) | 28.7 s |
| 6 | `journey-6-offline-sync.spec.ts` › golden journey 6: a request played offline reaches the second device once the tablet is back online | shard 4 (desktop), shard 9 (tablet) | 45.8 s, 43.6 s |
| 7a | `journey-1-setup.spec.ts` › golden journey 7a: AI feedback on and off, with the mock provider | all 10 shards | 46.5–50.1 s |
| 7a | `journey-1-setup.spec.ts` › golden journey 7a: the weekly summary, AI off then on, with the mock provider | all 10 shards | 19.9–22.3 s |
| 7b | `journey-1-setup.spec.ts` › golden journey 7b: a look from a drawn photo, with the mock provider; the child confirms it | all 10 shards | 8.8–10.9 s |
| 8 | `journey-8-parent-child.spec.ts` › golden journey 8: a parent sees a skill’s evidence, marks it learned and leaves a gift; the child opens it and hears the message | shard 9 (tablet only) | 7.4 s |
| 9 | `journey-9-backup.spec.ts` › golden journey 9: save a backup, wipe the device, restore it: the same family comes back | shard 9 (tablet only) | 12.7 s |

What each journey proves is in the table of the next section ("Golden journeys").

**2. Budgets and performance.** Bundle (below): initial JS 349.1 of 350 KB, every workshop chunk
11.1 to 24.4 of 120 KB; CI's `bundle-size` job passed in the run above. Time to interactive (below,
`pnpm perf:report`, 960×600 tablet, 4× CPU): every step under the 3 s target except the K child's
request tap → first widget taking input, 4.9 s cold median (the problem is on screen at 0.7 s; in
K mode input opens only after the prompt's narration step, which this probe did not time); the
reported target is not enforced (02 §6). Narration: 0 clips to
render, no spend.

**3. A clean clone plays.** One timed run of the README quick start, without keys
(`MATH_APP_SECRETS` pointing at a file that does not exist): `git clone` over HTTPS of the PR
branch (3.4 s), `pnpm i` (7.4 s), `pnpm secrets:link` (no file: it says how to add keys and
exits 0) and `pnpm dev` until `Local: http://localhost:5173/` (9.8 s together), then in a browser the setup
wizard (family, one kindergartner, this device, AI helpers left off) and the child's first run (guide,
character, the placement's start) to the first answered problem: **35.4 s**
from the first command. The pnpm package store and the Playwright browsers were warm (this
machine had installed the same lockfile before); the taps were scripted, so no reading or typing
time is included. A cold store downloads the packages first and takes longer.

**4. The demo.** Two parts recorded on the PR branch from the built game served by the soak's own
local server (`demo K` and `demo 2` in `e2e/soak/soak.spec.ts`; the command is in
`e2e/soak/README.md`): Playwright video at 960×600, real speed, no sound track, sample children,
one wrong answer per part, and no console or page error (the run fails on one). Kindergarten (K
mode, no text labels): 86.0 s, of which 84.0 s is real-speed play and one marked cut skips five
problems (72 s). Grade 2 (text mode): 59.9 s, uncut. Each shows the profile picker, the island and
its request cards, one request in its workshop with right answers and one wrong answer and its
cue, the reward, and the island again with the Storehouse. The videos are **not stored in the
repository**.

### Known gaps

- Offline play at home needs a certificate the tablet trusts (`docs/SELF-HOSTING.md`); offline
  was verified in Chromium only (journey 6, in CI), never on a tablet's own browser.
- No real tablet was used in this QA: every tablet run is Chromium's tablet emulation. The owner
  verification checklist in `docs/PLAYTEST.md` covers a real tablet.
- The performance numbers come from a local server without network throttling.
- The K widget step of the time to interactive is over the 3 s target (above). The code opens
  input after the prompt's narration step; the probe times input opening, not the clip's
  playback, so how much of the gap is the clip itself is not measured.
- Left from the closing slice, as follow-ups: the shape-sort e2e compares slot ids, not the cards'
  identities; journey 4 does not assert that the warm-up prompt clip ended before its timer stops;
  journey 8 checks that each evidence row has a question, not that it is that try's question.
- The Profile Picker card is reported by axe's label-in-name rule and kept by design (the
  accessibility section).

## Golden journeys (09 §3)

From CI run [48964664259](https://github.com/Misko-Projects/math-app-v1/actions/runs/48964664259) on
`d59f973b` (all 25 checks green; e2e in 10 shards, 2 workers, retries 1; no retry was needed; the
longest shard ran 6.6 min in Playwright, 7 min 45 s as a job). The tenth shard came with this PR:
with journey 4 playing its recorded narration, shard 8 of 9 took 8 min 45 s (09 §2).
Durations are each test's own time in that run. Journeys 1, 7a and 7b are the `golden-setup` project
and run in every shard first, on the tablet profile: their duration is the range over the ten shards.
The others run in both Playwright projects unless marked: "tablet" journeys skip the desktop.

| Journey | Spec › test | Shard | Duration | Green | What the test proves |
|---|---|---|---|---|---|
| 1 | `journey-1-setup.spec.ts` › golden journey 1: fresh setup, two children, this device paired, a second device joins | every (golden-setup) | 7.4–10.7 s | ✓ | On a fresh database the parent's setup wizard creates the family and two children and pairs this device; a second device pairs with a code and opens the parent area through the gate. |
| 2 | `journey-2-first-run.spec.ts` › golden journey 2: a kindergartner’s first run, by taps, to the sunset | 3 desktop, 8 tablet | 19.9 s, 19.1 s | ✓ | A kindergartner's whole first day, by taps alone, from the first-run steps to the sunset (the other tests of the file cover Home and reload, siblings, day 2). |
| 3 | `journey-3-placement.spec.ts` › journey 3: grade 2, above grade, every answer right: grade-3 skills assumed | 4 desktop, 9 tablet | 18.7 s, 25.2 s | ✓ | A second-grader working above grade, every answer right (the third day played in the real widgets): the placement ends with grade-3 skills assumed, and the island plans from there. |
| 4 | `journey-4-returning.spec.ts` › golden journey 4: a returning child completes requests in three themed workshops, builds, and the day winds down | 4 desktop, 9 tablet | 3.3 min, 3.7 min | ✓ | A returning child plays three themed workshops (Lantern Grove, Road Crew, Builders' Yard; the Practice Pier does not count), every answer right; the profile tap → the first answer taken is ≤ 10 s (and the app's first-problem measure), the session's first try is the warm-up; she builds what the day paid for, decorates, and the day winds down at the K budget. |
| 5 | `journey-5-mistake-path.spec.ts` › golden journey 5: wrong answers bring hints, an easier tier and an alert for the parent | 9 (tablet) | 32.1 s | ✓ | Off-by-one counts bring the hint ladder, the tier step-down to concrete and a misconception alert the parent sees in the Overview, with its activity. |
| 6 | `journey-6-offline-sync.spec.ts` › golden journey 6: a request played offline reaches the second device once the tablet is back online | 4 desktop, 9 tablet | 41.0 s, 40.9 s | ✓ | Offline, the page reloads from the service worker and a full request is played with no `/api/sync` answered; back online the sync carries it, and the second device's Storehouse count rises by exactly the request's net (then its log holds the request's id). |
| 7a | `journey-1-setup.spec.ts` › golden journey 7a: AI feedback on and off, with the mock provider | every (golden-setup) | 46.1–49.5 s | ✓ | With the mock provider, a parent turns AI hints on: a wrong answer brings the helper's line, logged; turned off, only the game's own feedback plays. |
| 7a | `journey-1-setup.spec.ts` › golden journey 7a: the weekly summary, AI off then on, with the mock provider | every (golden-setup) | 19.5–22.4 s | ✓ | The weekly summary is the game's own with AI off, the mock provider's (labelled as AI) with it on, and the game's own again when off. |
| 7b | `journey-1-setup.spec.ts` › golden journey 7b: a look from a drawn photo, with the mock provider; the child confirms it | every (golden-setup) | 8.5–10.6 s | ✓ | A photo look: the privacy note first, one small EXIF-free image sent, nothing of it kept in the browser, and the child confirms the look in the creator. |
| 8 | `journey-8-parent-child.spec.ts` › golden journey 8: a parent sees a skill’s evidence, marks it learned and leaves a gift; the child opens it and hears the message | 9 (tablet) | 9.0 s | ✓ | In one paired test: the parent sees the played skill's own tries as its evidence rows, newest first, marks it learned (the override is saved), leaves a gift, and the child opens it and hears the message. |
| 9 | `journey-9-backup.spec.ts` › golden journey 9: save a backup, wipe the device, restore it: the same family comes back | 9 (tablet) | 14.9 s | ✓ | A backup saved through the real button, the browser's data wiped, and the restore brings back the same island, skills, goals and settings. |

Journey 4's time numbers in that run (test annotations):

| Project | App's first-problem measure (`performance.measure('first-problem')`) | Profile tap → first answer taken (page clock) |
|---|---|---|
| android-tablet | 771 ms | 4760 ms |
| chromium-desktop | 717 ms | 4139 ms |

Both are asserted ≤ 10 s. The profile-tap time is 09 §3's measure: the tap on the child's name →
the first screen that takes an answer (the warm-up item, its widget loaded, its recorded prompt
said: a kindergartner without text labels answers once the prompt is over), on the page's clock,
which the test does not move in that span (real time). The first-problem measure is the app's
own (request tap → first task on screen, 05 §2). Journey 4 plays the recorded narration
throughout, as a child hears it.

## Bundle (`pnpm bundle-size`, 02 §6)

Gzip sizes from a local build of the closing slice's branch (#35, after its fixes: the road stone's
accessible name and the island row's inset add 0.1 KB to the initial JS); CI's `bundle-size` job
checks the same budgets on every head.

| Bundle | gzip | Budget | Status |
|---|---|---|---|
| initial JS (19 files) | 349.1 KB | 350.0 KB | ok |
| workshop bakery | 24.1 KB | 120.0 KB | ok |
| workshop brick-factory | 13.9 KB | 120.0 KB | ok |
| workshop builders-yard | 19.2 KB | 120.0 KB | ok |
| workshop clock-tower | 12.8 KB | 120.0 KB | ok |
| workshop garden-terraces | 13.7 KB | 120.0 KB | ok |
| workshop lantern-grove | 11.8 KB | 120.0 KB | ok |
| workshop market | 24.4 KB | 120.0 KB | ok |
| workshop practice-pier | 12.2 KB | 120.0 KB | ok |
| workshop puzzle-tower | 11.1 KB | 120.0 KB | ok |
| workshop rhythm-orchard | 20.5 KB | 120.0 KB | ok |
| workshop road-crew | 11.4 KB | 120.0 KB | ok |
| workshop ten-boat-dock | 13.2 KB | 120.0 KB | ok |
| workshop treasure-beach | 12.8 KB | 120.0 KB | ok |
| workshop weigh-station | 19.2 KB | 120.0 KB | ok |
| engine item core (1 file, loaded at boot) | 224.3 KB | none | lazy |

Narration (`pnpm narration:render --dry-run`, same branch, content version `7362a70a11d66961`):
6314 clips needed, 6314 rendered, 0 to render; no text-to-speech call and no spend ($0.0000).

## Time to interactive (`pnpm perf:report`)

Measured with `pnpm perf:report` (`e2e/perf/`, not run in CI) on the closing slice's branch (#35),
after its widget target was corrected to wait until the item takes input (below).

**No network throttling, and the server is local** (the built app served by the Worker on the same
machine): the numbers are CPU-bound. The CPU is slowed 4× through CDP
(`Emulation.setCPUThrottlingRate`); a fixed loop timed on the measured page showed 2.9× to 4.2×.
Profile: Chromium, 960×600 CSS pixels at 2×, touch, an Android tablet user agent. Machine: 12 cores;
1-minute load average before each run 0.95 to 3.55 (median 2.83).

**Definition.** A target is *usable* when it is visible (opacity and visibility), not disabled, and
not inside an inert or `aria-hidden` part, first seen in an animation frame. It is *interactive* when
usable and then 500 ms pass with no long task (a main-thread task of 50 ms or more, from
`PerformanceObserver` `longtask`). The time to interactive is the end of the last long task before
that quiet window, or the moment the target became usable if no long task followed it. Boot is
timed from the navigation start, the other steps from the tap's `pointerdown`.

- boot → picker: navigation start → "Tap to start" interactive;
- picker tap → island ready: the tap on the child's name → the first request card interactive;
- request tap → first widget: the tap on that card → the item's widget interactive and taking
  input: its own code loaded (`.ni-widget` holding neither the `.ni-widget__loading` mark nor the
  coming-soon `.ni-placeholder` drawn when a widget fails to load; a run that shows it fails), on
  a play screen whose `data-phase` is `answer`. In K mode an item takes input only once its
  prompt has been told (06 §5; `tellItem` resolves when its lines are said, cut off or stopped), so
this step includes that narration step. The probe records when input opens; it does not record the
clip's start, end or source.

**Cold:** a new context, service worker blocked, HTTP cache cleared. **Warm:** the service worker
active and the whole path loaded once in the context; the page is then loaded again. A
Kindergarten child and a second-grader (both working above grade), 5 runs each per mode.

| Measure | Child | Cold median | Cold worst | Warm median | Warm worst |
|---|---|---|---|---|---|
| boot → picker | K | 450 ms | 662 ms | 601 ms | 654 ms |
| boot → picker | G2 | 392 ms | 616 ms | 486 ms | 514 ms |
| picker tap → island ready | K | 899 ms | 971 ms | 966 ms | 1052 ms |
| picker tap → island ready | G2 | 956 ms | 1003 ms | 1343 ms | 1429 ms |
| request tap → first widget, taking input | K | **4856 ms** | **5005 ms** | **5034 ms** | **5095 ms** |
| request tap → first widget, taking input | G2 | 755 ms | 771 ms | 844 ms | 1000 ms |
| app's first-problem measure | K | 714 ms | 733 ms | 776 ms | 805 ms |
| app's first-problem measure | G2 | 729 ms | 734 ms | 783 ms | 951 ms |

Reading them:

- **The K widget step misses the 3 s target of `bundle-budgets.json` (`tti.targetMs`, reported,
  not enforced, 02 §6) by 1.9 to 2.1 s.** The first problem is on screen in 714 ms (cold median),
  and the widget-taking-input median is about 4.1 s higher (a difference between the two
  medians, not a paired delay: the app's measure starts in the tap handler, this one at
  `pointerdown`). In K mode the play screen enters `answer` only
  after the prompt's narration step (`tellItem`), so the expected gate is the prompt; this probe
  times input opening and did not time the clip's playback, so it does not show how much of that
  difference the clip takes. A kindergartner is meant to hear the question before
  answering (06 §5; journey 4 holds the profile tap → first answer to 10 s with the prompt
  included, 4.1 to 4.8 s in CI). Every other step, and every G2 step, is under 3 s at 4× CPU.
- Warm is slower than cold here: with a local server the network costs almost nothing, and the
  service worker's fetch handling adds work on the throttled main thread. On a real network warm
  would gain what cold spends on downloads; these runs do not measure that.
- The earlier table (slice 1) timed the widget drawn and quiet but still locked during the K
  prompt (740 ms cold median); the review of PR #215 caught it and these numbers replace it.

## Requests played on the Practice Pier (planner check, slice 2)

A ten-day planner run per profile (the real planner, content and routing; a generous island where
every unlocked workshop is built; the child picks the recommended card). A card plays on the pier
when the workshop that asks for it does not play its strand (05 §4 "Strands"), or for a strand's
mini-placement (04 §4).

| Profile | Cards in 10 days | On the pier | of which mini-placements | Share on the pier |
|---|---|---|---|---|
| Kindergarten, advanced (placement assumed K) | 93 | 48 | 9 | 52 % |
| Kindergarten, not advanced | 90 | 26 | 4 | 29 % |
| Grade 2, advanced | 114 | 10 | 8 | 9 % |

Why they are on the pier: no standing workshop that owns the request's strand hosts the format the
planner chose for it. Routing follows 04 §6.3 and 05 §4 and does not skip a workshop that could
play the request. A rule that sent such a request to a standing strand owner before the pier was
built and measured: over grades K, 1 and 2, every strand, four island layouts and six visits each
(3,162 planned requests, 894 of them routed to the pier) it moved none, and the ten-day tables
were identical. It was not merged.

The skill and format pairs behind most of the pier cards (asking workshop, skill, formats):

- Brick Factory, Rhythm Orchard, Ten-Boat Dock: CNT.11 in number-pad (18 cards). Road Crew owns CNT
  but hosts its hundred-chart and number-line-jump templates, not number-pad.
- Rhythm Orchard: MON.01 in number-pad or numeral-pick (13); CMP.09 in number-pad or numeral-pick
  (8; its number-line-place template has no host).
- Ten-Boat Dock, Rhythm Orchard: CNT.14 and SUB.03 in number-pad, numeral-pick or tenframe-fill (18).
- Lantern Grove, Road Crew: GEO.07 and CNT.09 in numeral-pick (4); Brick Factory: ALG.06 in
  number-pad (2).

Which themed workshop should host number-pad, numeral-pick and number-line-place for these strands,
each dressed for that workshop (art and words), is a content decision after v1 (follow-up 1 of #35
slice 2).

## Accessibility (slice 2 audit)

A one-off audit at 960 × 600 (the small tablet, 06 §1) on this branch, against 06 §4, §5 and §7,
in Chromium: the welcome screen, the Profile Picker and the island for a kindergartner (K mode), a
second-grader (text mode) and a kindergartner with `prefers-reduced-motion`, and one item of each
of the 39 widget formats from the content browser, for both children (87 screens). On each
screen: axe-core with the WCAG 2.0–2.2 A and AA rules (`e2e/support/axe.ts`, no rule changed),
every visible control's size and its distance to the others, its accessible name, a Tab walk
(each stop, its focus ring, whether it is on screen) and the animations running.

| # | Check | Where | Result | Fixed or listed |
|---|---|---|---|---|
| 1 | axe, parent area (WCAG 2.2 AA) | 25 screens and dialogs, in CI: journeys 1, 5 and 9, `parent-gate`, `parent-skills`, `gifts-milestones` | green in CI | covered by CI, not repeated |
| 2 | axe, child screens | the 87 screens above | no colour-contrast, name or role finding; `label-content-name-mismatch` on 6 screens (the picker card and the next road stone); `target-size` once (the make-set pile's pad) | label in name: the road stone fixed (#35 closing slice), the picker card kept by design, below; the pad: passes, below |
| 3 | Keyboard: reach, operation, traps | Tab walk on the 87 screens; per widget, the 43 story and test files in CI that drive keys | every enabled control is reached; a grid or group (hundred chart, pattern, shape compose, tap count, sort) is one Tab stop and arrow keys inside it (06 §7); a disabled Check is skipped; focus moved on every Tab, never held | pass |
| 4 | Focus visible | every Tab stop | each has its ring and is on screen | pass |
| 5 | Touch targets (K ≥ 80 px, grade 1+ ≥ 64 px, 12 px apart) | the 87 screens; per widget, 41 stories in CI at their designed sizes | the island's guide, its line and the replay stood 4 px apart; in K mode the clock-read number keys are 78 px (TIM.01 is grade 1, met by an advanced kindergartner); the parent gate's button is 64 px (a grown-ups' control) | the island row fixed (12 px, `island-layout` measures it); in text mode the row's last caption keeps 12 px from the first card's star (13 px at 960 × 600 and 1280 × 800, measured, closing slice); clock-read keys: the documented exception, below |
| 6 | Contrast (≥ 4.5:1 for numerals and controls) | axe colour-contrast on the 87 screens; the disabled Check | no finding; a disabled label is ink-soft on pebble, 6.2:1, and a disabled button differs from an enabled one by its dashed edge, flat face and grey glyph, not by colour (PR #213's evidence) | pass, no change |
| 7 | Reduced motion | welcome, picker, island; the confetti | with `reduce`, no CSS or Web Animation runs (8 or more looping on each screen without it); confetti is off (`Confetti.tsx`); the Pixi canvas was not measured | pass |
| 8 | Speech: a spoken name for every child control in K mode | every control on the K screens | the kit's buttons are named by a narration key (`IconButton` `label: NarrationKey`) and every line has its clip (`narration:render --dry-run`: 0 to render); an item's objects ("Box 3", a coin) and request cards are spoken by the item's prompt, the card's line, or a tap when `speakOnTap` is on (06 §5, as built) | pass |

Findings kept, and why:

- **The make-set pile's pad** (`target-size`): the pad lies under the pile's own objects on purpose
  (`isPad` in `packages/ui/src/test-support/controlChecks.ts`), and a tap on an object in the
  container sends it to the pile, so the same action has a full-size target (the "equivalent"
  exception of WCAG 2.5.8).
- **The clock-read number keys in K mode at 960 × 600 are 78 px.** This is the owner's named
  exception for this pad, recorded in `packages/ui/src/widgets/clock-read/clock-read.css` and in
  06 §4: at 80 px the 3 × 4 pad (keys with their 4 px ledge, 12 px apart) needs 372 px of the
  366 px beside the clock. Every other target on that screen is 80 px. Not a defect.
- **Label in name** (`label-content-name-mismatch`, WCAG 2.5.3), 6 screens:
  - the next road stone, 3 screens: fixed in the closing slice. Its accessible name now holds the
    numeral drawn on it ("Lay the next stone 12"), in K mode and in text mode; the spoken label
    and the caption are unchanged (`IconButton`'s `nameSuffix`).
  - the Profile Picker card, 3 screens: kept by design. The card's accessible name is the child's
    name, which is what a speech-input user says and what a screen reader should announce; the
    letter on the doll's badge is decoration (the first letter of that name). axe counts the
    badge as part of the card's visible text, so it reports the card. No change and no follow-up.
