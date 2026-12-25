# 06: UX, screens and accessibility

## 1. Device targets

| Target | Notes |
|---|---|
| **Amazon Alexa Tablet 8 / 11, Kids Tablet 8.7 / 11** (Android 16, Chrome) | Primary. Landscape-first, also usable in portrait. 4–8 GB RAM. Installed as a PWA from Chrome ("Add to Home screen" / install prompt). Add the URL to the Amazon Kids allowed list if a kids profile restricts browsing; how Amazon Kids profiles behave on the new tablets is unverified (research 05). It is an **owner verification** item on real hardware, not an acceptance criterion for any issue. |
| Desktop / laptop browsers (Chrome, Edge, Firefox, Safari latest) | Mouse plus keyboard; same UI scaled. Keyboard input for the number pad. |
| Other tablets (iPad Safari, Android) | Best effort; a Playwright WebKit smoke test runs in the non-required nightly CI job (09 §2). |

Design viewport baseline: 1280 × 800 CSS px landscape (tablet) and 800 × 1280 portrait. Minimum supported is 960 × 600. Use container-relative layout; the island map scales to fit.

## 2. Child screens

| Screen | Purpose | Key rules |
|---|---|---|
| **Profile Picker** | Choose who's playing | Big avatar cards (≥ 160 px). Tapping an avatar plays its name. Picture password (3 of 9 pictures) if set. A small parent-gate entry sits in the corner. |
| **Island** | Hub | Requests as speech bubbles over residents, with the recommended one pulsing. Each card shows where it is played (05 §2): the routed workshop's building on a square tag under the bubble (the pier for a request routed there and for a strand's mini-placement), its name as a caption from grade 1, and the card's name and spoken line end with that place. Storehouse, Collection Book, Character, Decorate and "All done" buttons as big icons with spoken labels on tap. "All done" (a tick, not the house) ends the play session and returns to the Profile Picker; every "Go home" (the house) returns to the island (#35). No text-only controls. |
| **Workshop** | Math play | Full-screen scene: widget area (≥ 60% of the screen), product tray, buddy, hint button (lightbulb), replay-prompt button (speaker), home button. Progress shown as products earned, not "3/8". |
| **Lesson overlay** | Worked → faded → scaffolded | the guide demonstrates in the same widget. The child can tap "show me again". |
| **Build / Decorate** | Spend materials | Recipe cards with countable costs; tap a plot to place; drag decor with snap. |
| **Collection Book** | Pebblings, decor, outfits | Swipe pages; tapping a Pebbling plays a line. |
| **Character Creator** | Avatar | Category tabs as icons; live preview with idle animation; "random" dice button; "done" plays a cheer. |
| **Festival / Storm Watch** | Weekly event | Scene plus mixed-review items (via `TaskRunner`); co-op progress picture. |
| **Wind-down** | End of session | Sunset; the guide recaps one or two learned things (spoken); "See you tomorrow!"; returns to the Profile Picker. |
| **Placement adventure** | First run | 04 §5 and 05 §10. |

## 3. Parent area (behind the parent gate)

**Parent gate:** hold the gate button for 2 s, then enter the parent passphrase (or a 4–6 digit parent PIN set at setup). The in-app parent gate session lasts 10 min idle; it is separate from the 12 h passphrase login cookie used on parent devices (08 §3).

| Screen | Contents |
|---|---|
| **Setup Wizard** (first run) | Create family (passphrase and PIN); add children (name, birth year, grade, optional "working above grade"); pair this device; set the AI keys status (read-only display of whether the server has keys); choose AI features on/off. |
| **Dashboard** | Per child: this week's minutes and sessions, accuracy band, math density, skills mastered this week, the next skills up, misconception alerts, AI weekly summary (if enabled). |
| **Skill Map** | Interactive graph by strand with status colours plus icons (never colour alone). Tap a skill for evidence: last attempts, formats and tiers, P(ref), next review, assumed/override flags. Override actions: mark mastered / reset (with confirmation). |
| **Settings** | Session length per child, daily cap, quiet hours, `timedChallenges`, music, voice speed, AI feature toggles, picture passwords, reset placement, export/import backup. |
| **Character photo** | Upload/take a photo → AI attribute mapping → preview → send to the child's creator for confirmation. Shows the clear privacy note from 07 §4. |
| **Gifts & Milestones** | Leave a gift (decor plus an optional typed message ≤ 140 characters, read aloud on-device via `AudioManager.sayText`); define real-world milestones tied to projects or skills. |
| **Devices** | Paired devices list; pair a new device (6-digit code / QR); revoke. |

Parent-area UI uses normal-density, accessible web UI (still touch-friendly, ≥ 44 px targets).

## 4. Touch and interaction rules (children)

- Hit targets **≥ 2 cm (≥ 80 CSS px) for K, ≥ 64 px for G1+**, with ≥ 12 px spacing, at every supported viewport and in both orientations. The only exceptions are the rows of the table below. Each row names one viewport (or one band of landscape viewports, every size from its smaller corner to its larger in both width and height, both corners included), one age mode, one format and its templates, one control, the screen it is on (the item's first screen, unless the row names the answer step of a two-step layout) and the least that control may be; it excuses nothing else: not the same control at another viewport or in portrait, not another control or format at that viewport, not the same control on the other screen, not the other age mode, not a size under its floor, and never a gap under 12 px, overflow, scrolling, clipping or a counted piece under its floor. The pier's fit checks hold this table and `TOUCH_TARGET_EXCEPTIONS` (`apps/web/src/workshops/practice-pier/pierKFitAllowlist.ts`) to each other, row for row, and fail on a row no screen needs any more.

  | Viewport | Age mode | Format | Templates | Control | Floor | Why |
  |---|---|---|---|---|---|---|
  | 960 × 600 to 1038 × 605 | K | `clock-read` | `TIM.01.t3`, `TIM.02.t3`, `TIM.04.t3`, `TIM.09.t2`, `TIM.10.t4`, `TIM.11.t3` (the typed times without the minute lens) | `ni-pad__key` (the number-pad keys) | 78 px | The 3 × 4 pad at 80 px is 4 × 84 + 3 × 12 = 372 px tall, and the area beside the clock is under that below 606 px tall (366 px at 600); the 4 × 3 pad's row (the 284 px face, the answer and a 356 px pad) needs 912.2 px even with its gaps at 12 px, and the widget's content is the viewport's width less 126 px (834 px at 960, 912 px at 1038). The owner's decision at 960 × 600, recorded in `packages/ui/src/widgets/clock-read/clock-read.css`. The widget takes 78 px keys only where neither pad fits at 80 px, even with 12 px gaps (`kClockPadFit`); the answer boxes and Check stay 80 px. |
  | 960 × 600 to 1022 × 605 | K | `clock-read` | `TIM.03.t2` (the typed time beside the minute lens) | `ni-pad__key` (the number-pad keys) | 78 px | The same area under 372 px tall; beside the lens the face is 268 px, so the 4 × 3 pad's row needs 896.2 px with 12 px gaps, more than the 896 px at 1022. |
  | 960 × 600 | K | `base-ten-trade` | `MDA.03.t1`, `MDA.05.t1`, `MDA.07.t1`, `MDA.08.t1`, `MDA.10.t1`, `MDA.12.t1`, `MDA.17.t1`, `MDA.18.t1`, `MDA.18.t2`, `MDA.21.t1` | `ni-btn` (Check, Next and the trade buttons) | 64 px | The widget's content is 850 × 354 px (its 858 × 366 px room less the padding), and kindergarten's 80 px parts fit it in no arrangement. On one screen the side is 470 px tall (the 3 × 4 pad's 372 px, 12 px and Check's 86 px), 374 px with the problem in it (86 + 12 + 276). In two steps the one-row pad is 1000 px wide, 150 px over 850, and the two-row and 4 × 3 pads leave the mat 162 and 66 px, which the rods miss by 106 and 202 px, the disks by 72 and 168 px and the algorithm by 80 and 176 px (`packages/ui/src/widgets/base-ten-trade/layout.k960.test.ts`). So the trading widget takes grade 1's sizes and its two-step layout there (the owner's exception from #36). |
  | 960 × 600 | K | `base-ten-trade` | `MDA.03.t1`, `MDA.05.t1`, `MDA.07.t1`, `MDA.08.t1`, `MDA.10.t1`, `MDA.12.t1`, `MDA.17.t1`, `MDA.18.t1`, `MDA.18.t2`, `MDA.21.t1` | `ni-btn` (the answer step's buttons) | 64 px | The same 850 × 354 px, where no 80 px arrangement fits (the one-row pad is 150 px too wide, the others leave the mat 72 to 202 px short): the answer step's Back and Check at grade 1's 64 px. |
  | 960 × 600 | K | `base-ten-trade` | `MDA.03.t1`, `MDA.05.t1`, `MDA.07.t1`, `MDA.08.t1` | `ni-draggable` (the tray's pieces) | 64 px | The same 850 × 354 px, where no 80 px arrangement fits (the one-row pad is 150 px too wide, the others leave the mat 72 to 202 px short): the tray pieces at 64 px, on the templates that draw them under 80 px there. |
  | 960 × 600 | K | `base-ten-trade` | `MDA.03.t1`, `MDA.05.t1`, `MDA.07.t1`, `MDA.08.t1`, `MDA.10.t1`, `MDA.12.t1`, `MDA.17.t1`, `MDA.18.t1`, `MDA.18.t2`, `MDA.21.t1` | `ni-pad__key` (the answer step's number pad) | 64 px | The same 850 × 354 px, where no 80 px arrangement fits (the one-row pad is 150 px too wide, the others leave the mat 72 to 202 px short): the answer step's number-pad keys at 64 px. |
  | 960 × 600 | K | `base-ten-trade` | `MDA.07.t1`, `MDA.18.t2`, `MDA.21.t1` | `ni-btt__box` (the answer step's answer boxes) | 64 px | The same 850 × 354 px, where no 80 px arrangement fits (the one-row pad is 150 px too wide, the others leave the mat 72 to 202 px short): the answer step's answer boxes at 64 px, on the templates that answer in boxes. |

  The two `clock-read` rows are bands because the widget's rule (`kClockPadFit`) is geometric: its keys are 78 px on every landscape screen in the band and nowhere else, measured at each template's corners. The checks play each band's corners and a size inside it, and hold 80 px with a full answer typed just outside it (1039 × 600, or 1023 × 600 and 1024 × 600 beside the lens, and 960 × 606), at 960 × 640, 1024 × 640, 1024 × 768, 1040 × 600, 1100 × 600, 1280 × 600 and up, and in portrait.

  Outside the sizes the table names, kindergarten trading also takes grade 1 sizes in short or narrow landscape rooms (1024 × 640, 1024 × 700 and 1280 × 600, for example); these are known defects, recorded in `KNOWN_TOUCH_DEFECTS` (`pierKFitAllowlist.ts`) where the checks play them, not exceptions.
- Every drag interaction has a **tap-to-select → tap-to-place** alternative. Snap to targets within 48 px. A mis-drop returns the item gently with no sound penalty.
- No multi-finger gestures are required. Rotation (shapes) uses a rotate button.
- No hover-only affordances. No long-press requirements for children, except the parent gate.
- Number pad: 3 × 4 large keys, a backspace, and a big "check" button. Show the entered number large. Keyboard digits work on desktop. Where a point key is shown, it sits right after 0 on every pad (`… 9 0 . ⌫`, as on a calculator), so a child finds it in the same place on each decimal screen.
- Debounce double-taps on "check" (≥ 400 ms). Never auto-submit on partial input, except formats whose widget state is the answer (e.g. clock hands) once the child taps "check".

## 5. Audio-first rules

- Every child-facing instruction auto-plays once on entry and has a **replay** button. Tapping any number, coin or shape speaks its name (configurable).
  *As built (owner's decision, 2026-12-04):* off by default (`speakOnTap`, 02 §5.8): a tap that does something (places, picks, presses a key, moves a stepper) no longer also speaks. A tap whose only purpose is to hear still speaks: the speaker, a speech bubble, a number display, and any control that does nothing else when tapped.
- K mode: no required reading. All buttons are icons with spoken labels. G2 mode: text is shown alongside the audio.
  *As built (owner's decision, 2026-12-04):* the button labels are spoken only when `speakOnTap` is on (off by default). K mode still needs no reading: each instruction is spoken on entry and the speaker repeats it.
- **Text mode starts at once (#34).** With text labels on (grade 1+, `UiPreferences.textLabels`), the instruction's words are on screen, so the item's widget takes input as soon as it is shown. The spoken prompt plays on while the child works and stops when the child submits (`AudioManager.cancelSpeech`), so the feedback and the praise follow at once. A story problem's telling stops at the child's first input, so the widget's own read-aloud never talks over it. After a wrong try, the child may act again a beat later (0.6 s, `HAND_BACK_BEAT_MS`) while the short feedback line plays on: the hint's words go in the bubble, and its line follows the feedback line unless the child has answered again. A hint that moves the widget finishes its demonstration first, during the feedback line. Without text mode (K) nothing changes: the widget waits for the prompt, and a hint plays in full (02 §5.6 "Latency", `apps/web/src/workshops/play/itemOpening.ts`).
- Narration never overlaps itself. New speech cancels old, except feedback after the answer, which waits for the prompt to finish. A feedback line that has started is heard to its end: the next item's prompt, a replayed prompt, a hint, the break offer or the summary waits behind it (only the newest waiting line speaks), while the screen moves on at once. Leaving play, audio being suspended and, in text mode, the child's new answer still cut it. *As built:* in text mode a submit cuts a prompt still playing, so the feedback does not wait for it (above).
- Audio unlocks on the first tap of the Profile Picker. Show a big "Tap to start" if the context is locked. When the system takes audio away later (an iPad call or Siri, a backgrounded tab), the next tap anywhere resumes it.

## 6. Feedback and celebration

- **Correct:** pebble chime, product pop, buddy reaction, and a short varied praise line that is process-focused when possible ("You made a ten first!") and fits the item: no counting praise after an item that is not counting (03 §5.7, #34).
- **Incorrect:** soft knock, diegetic cue, the guide's quiet `think` look at the stage corner (05 intro, #34), then the hint ladder (04 §6.4). Language is always growth-oriented ("Let's look again together"). Never red X's or buzzers. Mistakes are never shown to the sibling.
- **AI feedback** (when enabled): the deterministic line plays immediately; a personalised AI line from Glim, the helper robot, follows if ready within 5 s (07 §2). If it isn't ready, it is skipped silently.
- **Streak moments** (3 correct in a row): buddy dance. Request complete: parade. Build: confetti burst (Pixi), max 2 s.

## 7. Accessibility

- WCAG 2.2 AA for the parent area. For child screens: contrast ≥ 4.5:1 for numerals and controls, and colour-blind-safe palette pairs (verify with a CVD simulation in Storybook).
- Never convey correctness or quantity by colour alone (use shape, icon, position and sound).
- `prefers-reduced-motion`: disable parallax and confetti, and shorten animations to ≤ 150 ms fades.
- Captions: an optional on-screen caption line for narration (on by default for G2, off for K).
- Motor: an adjustable snap radius (settings) and "tap-only mode" (disable all drags). Both are per child, set in Parent Settings ("Moving pieces", with a try-it area named for the child that grows with the snap distance, so its whole reach shows at real size; where the screen is too narrow for that, the pebble sits above the ring and the reach is drawn smaller, says so, and snaps as drawn), and reach every drag in play through `ChildUi` → `UiProvider` (#270); until a child's settings have loaded, play is tap-only. A setting that changes mid-gesture (a sync) applies at once: a press under way moves no further and lands nowhere; a press begun in tap-only mode stays a tap even if dragging returns before it lifts. A start-line pull the browser cancels is no drop, so the narrower reach of a small snap distance cannot undo a lined-up object. Tap-only: no drag, swipe or drag-select begins anywhere, decorating included; the child taps the piece, then its place (or uses the keyboard), and a press that moves still counts as a tap. A press on a piece never starts a text selection (`.ni-draggable` is `user-select: none`), so a mouse press-and-drag neither selects text nor scrolls the page. Decorating snaps a dragged piece to every legal plot as drawn (not only those given a tap button); where a wide piece's plots overlap, the one whose middle is nearest the finger wins. Snap distance: 24, 48 (default), 72, 96 or 120 px; a stored value outside 24..120 plays at the nearest end. It is the distance from the dragged piece's centre to a target's box (`findSnapTarget`). A surface whose own drop reach is not a distance to a box (a line's band, a start line, a fit in outline units) scales its default-tuned reach by the setting ÷ 48 (`scaledReach`). Rounding a value (half a bead, a ruler's precision, a clock's minute) is not a snap distance and does not change.
- Dyslexia-friendly: Andika font, generous letter spacing, no all-caps for child text.
- Screen readers: parent area fully labelled. Child widgets expose ARIA labels and keyboard operation (arrow keys and enter), so desktop keyboard play works.

## 8. Performance and offline UX

- Budgets in 02 §6.
- Skeleton loaders are forbidden on child screens. Use the island/workshop walk transition to mask chunk loading. Prefetch the recommended workshop's chunk while on the island.
- Offline: everything works except AI features and sync. Show a tiny cloud icon in the parent area only, never to children.
- Update flow: a new service worker activates on the next app launch, never mid-session.
- Recovery from an update (#302): a page opened before an update may ask for a part (a workshop, a widget) whose file is gone. This is not the update flow: the open version cannot go on, so the page reloads once by itself and opens the new version (`apps/web/src/app/moduleReload.ts`).
  - **What survives.** The visit ends as Home ends it, and the page opens on the picker; what was earned is in the Storehouse and the collection, and is not shown arriving. The child's profile is untouched. Every answer given is in the log once, and what those answers earned (materials, the shell, decor, a road stone) is written once, before the page goes: the reload waits for it, and does not come while a write has failed. A mastery badge is written then too, or when the island next opens. A question on screen without an answer writes nothing and pays nothing; the island offers the same kind of work again, perhaps from another resident. Work on the unanswered question (blocks placed, digits typed) is lost.
  - **When it does not reload.** At most once in ten minutes per tab; never when no page would load (offline without a service worker, or a server that does not answer within 4 s); never while what the child earned is not written (still being written after 4 s, or its write failed). The child then sees the calm error screen. Its Try again makes a failed write once more and waits 10 s at most for what is being written. When all of it is written and a page would load (the same 4 s check), the page loads, once; until then the same screen comes back, to try again or to go back to the island, which loads no page. What is owed is kept as long as the page stays open. A widget shows the "not ready" crate instead when it is known at once that the page may not reload (it did within ten minutes, or the device is offline without a service worker); the crate's Next ends the request without an answer.
  - **Back without a page load (#376).** The reload's rule that nothing is shown arriving is for a page that loads. When the child goes back to the island from the error screen and no page has loaded, what the request earned arrives on their next island as after any request, with the same tray, count along the road and cards (05 §7). The same holds for a request whose writing ends after its island has closed. Only what is written arrives: a piece whose write still fails arrives after a later Try again has saved it. Everything arrives once: what an island has shown does not come again with what was saved later. It arrives only for the child who earned it: a sibling who plays first sees nothing of it and does not use it up. A visit that is winding down, and the resting screen, show none of it; it waits for the child's next island. On an open island it waits until nothing covers it (decorating, building, the count along the road, a sheet, a card) or stands in its place (the guide chooser, the character's screen), and for the next island if the child leaves first; the guide then counts the stone or names the things, also when the greeting was already said or decorating has just closed. Several requests that waited are one arrival: their amounts add up, the road counts on to the furthest stone, and their cards share one queue (one mastery card, one full jar, two cards at most). A card whose code cannot load is left out, and the island stays. All this is the page's memory only (`apps/web/src/island/handover.ts`): no event is written for it, and a page load clears it and shows nothing again.

## 9. UI evidence expectations (for PRs)

Every UI PR attaches screenshots at **tablet landscape 1280×800 @2x** and **desktop 1440×900**, plus a short video for interactions (09 §4).
