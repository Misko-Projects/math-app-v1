# Number Island v1: QA report (#35)

The final QA of v1: the golden journeys of 09 §3 in CI, the bundle budgets, and the time to
interactive on the children's tablet. Slice 1 of #35 (PR #215).

## Golden journeys (09 §3)

From CI run [48952498952](https://github.com/Misko-Projects/math-app-v1/actions/runs/48952498952) on
`34b3f10d` (all 24 checks green; e2e in 9 shards, 2 workers, retries 1; no retry was needed).
Durations are each test's own time in that run. Journeys 1, 7a and 7b are the `golden-setup` project
and run in every shard first, on the tablet profile: their duration is the range over the nine shards.
The others run in both Playwright projects unless marked: "tablet" journeys skip the desktop.

| Journey | Spec › test | Shard | Duration | Green | What the test proves |
|---|---|---|---|---|---|
| 1 | `journey-1-setup.spec.ts` › golden journey 1: fresh setup, two children, this device paired, a second device joins | every (golden-setup) | 7.6–10.7 s | ✓ | On a fresh database the parent's setup wizard creates the family and two children and pairs this device; a second device pairs with a code and opens the parent area through the gate. |
| 2 | `journey-2-first-run.spec.ts` › golden journey 2: a kindergartner’s first run, by taps, to the sunset | 3 desktop, 7 tablet | 16.0 s, 21.4 s | ✓ | A kindergartner's whole first day, by taps alone, from the first-run steps to the sunset (the other tests of the file cover Home and reload, siblings, day 2). |
| 3 | `journey-3-placement.spec.ts` › journey 3: grade 2, above grade, every answer right: grade-3 skills assumed | 3 desktop, 8 tablet | 13.7 s, 15.6 s | ✓ | A second-grader working above grade, every answer right (the third day played in the real widgets): the placement ends with grade-3 skills assumed, and the island plans from there. |
| 4 | `journey-4-returning.spec.ts` › golden journey 4: a returning child completes requests in three themed workshops, builds, and the day winds down | 3 desktop, 8 tablet | 1.9 min, 2.0 min | ✓ | A returning child plays three themed workshops (Lantern Grove, Road Crew, Builders' Yard; the Practice Pier does not count), every answer right; the app's own first-problem measure is ≤ 10 s; she builds what the day paid for, decorates, and the day winds down at the K budget. |
| 5 | `journey-5-mistake-path.spec.ts` › golden journey 5: wrong answers bring hints, an easier tier and an alert for the parent | 8 (tablet) | 18.7 s | ✓ | Off-by-one counts bring the hint ladder, the tier step-down to concrete and a misconception alert the parent sees in the Overview, with its activity. |
| 6 | `journey-6-offline-sync.spec.ts` › golden journey 6: a request played offline reaches the second device once the tablet is back online | 3 desktop, 8 tablet | 30.8 s, 30.4 s | ✓ | Offline, the page reloads from the service worker and a full request is played with no `/api/sync` answered; back online the sync carries it, and the second device's Storehouse count rises by what was made (then its log holds the request's id). |
| 7a | `journey-1-setup.spec.ts` › golden journey 7a: AI feedback on and off, with the mock provider | every (golden-setup) | 46.0–49.9 s | ✓ | With the mock provider, a parent turns AI hints on: a wrong answer brings the helper's line, logged; turned off, only the game's own feedback plays. |
| 7a | `journey-1-setup.spec.ts` › golden journey 7a: the weekly summary, AI off then on, with the mock provider | every (golden-setup) | 19.6–22.4 s | ✓ | The weekly summary is the game's own with AI off, the mock provider's (labelled as AI) with it on, and the game's own again when off. |
| 7b | `journey-1-setup.spec.ts` › golden journey 7b: a look from a drawn photo, with the mock provider; the child confirms it | every (golden-setup) | 8.6–10.5 s | ✓ | A photo look: the privacy note first, one small EXIF-free image sent, nothing of it kept in the browser, and the child confirms the look in the creator. |
| 8 | `journey-8-parent-child.spec.ts` › golden journey 8: a parent sees a skill’s evidence, marks it learned and leaves a gift; the child opens it and hears the message | 8 (tablet) | 7.2 s | ✓ | In one paired test: the parent sees the played skill's evidence rows, marks it learned (the override is saved), leaves a gift, and the child opens it and hears the message. |
| 9 | `journey-9-backup.spec.ts` › golden journey 9: save a backup, wipe the device, restore it: the same family comes back | 8 (tablet) | 12.1 s | ✓ | A backup saved through the real button, the browser's data wiped, and the restore brings back the same island, skills, goals and settings. |

Journey 4's time numbers in that run (test annotations):

| Project | App's first-problem measure (`performance.measure('first-problem')`) | Profile tap → first widget (wall clock, as reported) |
|---|---|---|
| android-tablet | 741 ms | 2417 ms |
| chromium-desktop | 724 ms | 1629 ms |

The first-problem measure is the app's own (request tap → first task on screen, 05 §2), and the
10 s budget is asserted on it. The profile-tap time is reported, not asserted: it spans the
picker, the island and the first request under Playwright's installed clock.

## Bundle (`pnpm bundle-size`, 02 §6)

Gzip sizes from a local build of this branch (no app code differs from `34b3f10d`); CI's `bundle-size` job passed on `34b3f10d`.

| Bundle | gzip | Budget | Status |
|---|---|---|---|
| initial JS (19 files) | 349.0 KB | 350.0 KB | ok |
| workshop bakery | 24.0 KB | 120.0 KB | ok |
| workshop brick-factory | 13.8 KB | 120.0 KB | ok |
| workshop builders-yard | 19.2 KB | 120.0 KB | ok |
| workshop clock-tower | 12.8 KB | 120.0 KB | ok |
| workshop garden-terraces | 13.7 KB | 120.0 KB | ok |
| workshop lantern-grove | 11.8 KB | 120.0 KB | ok |
| workshop market | 24.3 KB | 120.0 KB | ok |
| workshop practice-pier | 12.2 KB | 120.0 KB | ok |
| workshop puzzle-tower | 11.0 KB | 120.0 KB | ok |
| workshop rhythm-orchard | 20.4 KB | 120.0 KB | ok |
| workshop road-crew | 11.3 KB | 120.0 KB | ok |
| workshop ten-boat-dock | 13.1 KB | 120.0 KB | ok |
| workshop treasure-beach | 12.7 KB | 120.0 KB | ok |
| workshop weigh-station | 19.1 KB | 120.0 KB | ok |
| engine item core (1 file, loaded at boot) | 224.2 KB | none | lazy |

## Time to interactive (`pnpm perf:report`)

Measured with `pnpm perf:report` (`e2e/perf/`, not run in CI) on `9d4dcb9d`'s app (no app code
changed since).

**No network throttling, and the server is local** (the built app served by the Worker on the same
machine): the numbers are CPU-bound. The CPU is slowed 4× through CDP
(`Emulation.setCPUThrottlingRate`); a fixed loop timed on the measured page showed 3.5× to 4×.
Profile: Chromium, 960×600 CSS pixels at 2×, touch, an Android tablet user agent. Machine: 12 cores;
1-minute load average before each run 2.87 to 4.63 (median 3.54).

**Definition.** A target is *usable* when it is visible (opacity and visibility), not disabled, and
not inside an inert or `aria-hidden` part, first seen in an animation frame. It is *interactive* when
usable and then 500 ms pass with no long task (a main-thread task of 50 ms or more, from
`PerformanceObserver` `longtask`). The time to interactive is the end of the last long task before
that quiet window, or the moment the target became usable if no long task followed it. Boot is
timed from the navigation start, the other steps from the tap's `pointerdown`.

- boot → picker: navigation start → "Tap to start" interactive;
- picker tap → island ready: the tap on the child's name → the first request card interactive;
- request tap → first widget: the tap on that card → the item's widget interactive.

**Cold:** a new context, service worker blocked, HTTP cache cleared. **Warm:** the service worker
active and the whole path loaded once in the context; the page is then loaded again. A
Kindergarten child and a second-grader (both working above grade), 5 runs each per mode.

| Measure | Child | Cold median | Cold worst | Warm median | Warm worst |
|---|---|---|---|---|---|
| boot → picker | K | 416 ms | 525 ms | 471 ms | 488 ms |
| boot → picker | G2 | 400 ms | 410 ms | 499 ms | 562 ms |
| picker tap → island ready | K | 852 ms | 890 ms | 998 ms | 1012 ms |
| picker tap → island ready | G2 | 944 ms | 962 ms | 1312 ms | 1345 ms |
| request tap → first widget | K | 439 ms | 440 ms | 514 ms | 563 ms |
| request tap → first widget | G2 | 454 ms | 454 ms | 515 ms | 527 ms |
| app's first-problem measure | K | 712 ms | 716 ms | 781 ms | 837 ms |
| app's first-problem measure | G2 | 726 ms | 730 ms | 786 ms | 794 ms |

Reading them:

- Every step is under the 3 s target of `bundle-budgets.json` (`tti.targetMs`, reported, not
  enforced, 02 §6), at 4× CPU.
- Warm is slower than cold here: with a local server the network costs almost nothing, and the
  service worker's fetch handling adds work on the throttled main thread. On a real network warm
  would gain what cold spends on downloads; these runs do not measure that.
- The app's first-problem measure ends when the runner marks the first task shown, about 270 ms
  after the widget is drawn and the page quiet; it is reported as the app measures it.
