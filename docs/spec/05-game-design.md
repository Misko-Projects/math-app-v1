# 05: Game design: Number Island

## 1. Fantasy and tone

Two siblings wash up on a tiny sandbar with **their guide**, a felt plush friend each child chooses: **Shelly** the turtle or the bunny **22** (the name is the numeral, said "twenty-two"). More guides can follow (for example the children's own stuffed animals). Every guide says the same lines in one shared guide voice and behaves the same; only the character and the name differ. A guide's name is written only on its name tag and said only in the guide chooser, so "22" never stands as a bare number inside a maths prompt or speech bubble. The guide stands beside the island's line on the home screen and cheers for about a second at the stage corner on a right answer (an overlay that takes no room); it is not drawn in the play header, where it would take the prompt's room. The island grows into a busy, cozy town as they do math in its workshops. Island critters called **Pebblings** move in, ask for help, and become friends. The tone is warm, gently funny and never scary. Even storms are cozy ("let's batten down together!").

**Originality rule:** do not imitate existing IP. In particular, Pebblings must not resemble Numberblocks (stacked blocks with faces) or DragonBox Nooms. Use sea and shore critters with pebble-filled shells. No characters, names, art or music from existing games or shows.

## 2. Core loop (one session ≈ 10–20 min)

```
Open app → pick profile (avatar tap + picture password)
 → Island: the guide greets by name; 2–3 residents show request bubbles (from the session planner, 04 §6.3)
 → Child picks a request (autonomy) → walks/boats to that workshop
 → Workshop: 2–4 min of math-mechanic play; every correct action visibly PRODUCES material
 → Materials parade to the Storehouse; resident cheers
 → Build moment: place or upgrade something, or decorate (capped, see §8)
 → Next request … → Sunset wind-down: the guide recaps what you learned (spoken), Pebblings wave goodbye
```

**First problem within 10 s:** on a returning session, the recommended request is pre-highlighted. One tap goes straight into the workshop, with the walk skipped or playing over the loading time.

## 3. The island

- **Map:** a gently tilted top-down island on a 12 × 8 plot grid, layered sea with parallax, day/sunset lighting. It starts as a sandbar (3 plots) and expands in rings as projects complete. Coordinates exist in data from day one; they become a math mechanic in later grades.
- **Numbered Road:** a winding path whose stepping stones are numbered 1→20 at first, extended by Road Crew (§4) to 100, then 1,000 (counting by tens and hundreds). Moving along it always counts aloud (the Siegler & Ramani linear-board effect). The road is the island's spine, and buildings sit beside numbered stones.
- **Storehouse:** shows each material as countable piles, arranged in ten-frames (K) or base-ten bundles (G1+). Inventory is a math display, never a bare number for K.
- **Shared island:** both siblings play on one island. Each child's avatar appears. Each has their own requests and workshop progress; materials go to the family Storehouse, tagged by who made them (shown with tiny avatar badges, never as a score).

## 4. Workshops (v1)

Each workshop is a building with one mini-game hosting specific item formats (02 §5.2), themed around what it produces. **The math action is the production action**: no separate quiz screen. Every workshop uses shared widgets from `packages/ui` with workshop theming.

| # | Workshop | Unlock | Strands | Formats hosted | Produces | The math is the action |
|---|---|---|---|---|---|---|
| W1 | **Road Crew** (Numbered Road) | start | CNT, CMP | `hundred-chart`, `number-line-jump`, `tap-count`, `order` | road stones | Lay the next stones by counting on/back, filling missing numbers, and hopping by 1s, 2s, 5s, 10s. The road physically extends. |
| W2 | **Lantern Grove** | start | SUB, CNT | `dot-flash`, `tap-count`, `make-set`, `numeral-pick` | light | Fireflies blink in groups. Catch them by tapping the lantern with the matching number, or gather exactly N into a jar. Lanterns light up homes. |
| W3 | **Ten-Boat Dock** | 1st home built | CPS, ADD | `tenframe-fill`, `number-bond`, `rekenrek`, `number-pad` | planks | The Ten-Boat only sails with exactly 10 Pebblings aboard: combine groups (7 + 3), split crews, make ten to cross. Each sailing brings back planks. |
| W4 | **Treasure Beach** | road ≥ 20 | CMP, PV (rounding) | `number-line-place`, `compare`, `order` | gems | A crab buried treasure "at 37". Tap where it is on the beach line; the dig shows hot/cold closeness. Compare chests (more/less, <, =, >). |
| W5 | **Brick Factory** | CPS.04 practiced | PV, MDA | `base-ten-build`, `base-ten-trade`, `expanded-form`, `number-pad` | bricks | 10 clay units fuse into a rod and 10 rods into a pallet. Fill orders like "346 bricks", trade a rod for 10 units to "borrow", ship add/subtract orders. |
| W6 | **Garden Terraces** | MUL.02 ready | MUL, MEA(area) | `array-build`, `equal-groups`, `area-tiles`, `number-pad` (MUL and MEA only, so the break-apart skill, whose lesson is a number pad, plays here; the Rhythm Orchard will share MUL `number-pad` by the planner's ranking) | produce | Plant arrays ("4 rows of 6"), split a bed with a fence (7×8 = 7×5 + 7×3), count by groups, tile garden plots for area. |
| W7 | **Bakery** | FRA.01 ready or MUL.05 ready | FRA, MUL (division) | `fraction-cut`, `fraction-pick`, `fraction-line`, `equal-share` (no `number-pad`: the garden keeps MUL's number-pad skills; FRA.05 and comparing stay on the pier) | bread | Slice pies fairly for guests, share loaves equally among Pebbling families (the seagull gets leftovers = remainder: the room's own seagull holds exactly what cannot be shared, after an accepted answer), place fractions on the counter's measuring line (a long loaf from 0 to the fraction's tick, the fraction on a framed sign before the 0). |
| W8 | **Market** | MON.01 ready | MON, ADD/MDA (story) | `coin-pay`, `coin-count`, `make-change`, `story-problem` (no fifth format: MON.01, a `number-pad` lesson, and MON.08, an `order` lesson, stay on the pier; nothing leaves the dock or the factory, only the story-problem lessons ADD.12, MDA.06/19/20 come here) | coins (the island coin: a scalloped gold token with a palm, never a round coin, so it is never taken for money) | Run a stall: pay exact amounts, count the till, make change for customers. Story problems come from customers. After an accepted make-change answer the table holds the count up: the price (on the room's "Buy it for" card's look), each of the child's coins smallest first over the hop to the count it reaches, ending on what was paid ("They gave"); a pay or count answer shows the pieces biggest first and one total in the item's own unit; a story problem, the island coin on the stall; a wrong try, an empty paper bag. |
| W9 | **Clock Tower & Ferry** | TIM.01 ready | TIM | `clock-set`, `clock-read` (no third format: elapsed time, TIM.06/07, plays as setting the clock; TIM.08, an `order` lesson, and TIM.05, a `shape-sort` lesson, stay on the pier) | ferry tickets (a stub with a boat) | Set the tower clock for ferry departures, read arrival times, work out how long until the ferry. **The ferry brings new residents** (tickets → arrivals): tickets pay for the tower's next levels, and each level's Clockfish comes by the ferry. No time is ever drawn around the clock: the tower's face has no hands; a right answer stamps a ticket at the ticket window, a wrong one leaves a blank ticket. At the summary the ferry waits at the jetty beside the Build hammer when the tower's next level can now be built, and is out on the water otherwise. |
| W10 | **Builder's Yard** | GEO.01 ready | GEO, MEA | `shape-compose`, `shape-sort`, `measure-length`, `compare-length`, `perimeter-walk` (MEA skills with no yard format stay in the Garden Terraces or on the pier) | glass & beams (a window pane; a sawn beam) | Fill window outlines with shapes, sort tiles by attributes, measure beams with unit blocks then a ruler, walk fence perimeters. The tray shows, in pay order, which product each right answer makes (glass, beam, glass, …); a right answer makes that product at the yard's end, a wrong one shows the next product waiting, not made. No length or number is drawn around the question: the band's beam has one fixed length, at a slant. At the summary the glass and the beams go to the Storehouse in two groups, no digits. |
| W11 | **Weigh Station & Lookout** | ALG.01 ready | ALG, DAT | `balance`, `pattern-extend`, `bar-graph-read`, `bar-graph-build` | rope & flags (a coil by a bollard; a flag at the top of its mast) | Keep the cargo scale level (= means "the same as", `__ = 3 + 4`), extend bead-rope patterns, survey Pebblings and build bar graphs at the Lookout. The tray, in its own sewn pocket, shows in pay order which product each right answer makes (rope, flag, rope, …); a right answer makes that product at the quay's end, a wrong one shows the next product waiting, not made. The band draws no scale, no number and no "=": the question's balance is the only one. At the summary the rope and the flags go to the Storehouse in two groups, no digits. |
| W12 | **Rhythm Orchard** | any fact-fluency skill practiced | ADD, MUL (fact strands) | `number-pad`, `numeral-pick` | fruit | Fruit ripens to a gentle beat and answering a fact picks it. Per-fact adaptive pacing. A "beat your best" ghost appears for G1+ only if `timedChallenges` is on. Never a fail state. |
| W13 | **Puzzle Tower** | G1+ or any child after 10 mastered skills | PUZ + any | `puzzle-grid`, `balance`, `story-problem` | star shards (rare decor) | Optional "spicy" challenges: mini KenKen, magic squares, missing-number puzzles, a 24-style game, Hidato paths. Challenge is the reward. |
| — | **Practice Pier** | start | any | **all formats** | any requested material | The fallback host (04 §6.3): a plain pier where the guide brings crates of tasks. Used only when no themed workshop hosts a needed format. |

**Road Crew and the road.** A Road Crew request that makes at least one stone lays the road's next stone with one of them at its parade, for the same cost as the island's "Lay the next stone" (one stone; 02 §5.6). The request's other stones go to the Storehouse, where buildings need them, and the island's button stays for laying more.

**Rhythm Orchard, as built (#33 W12).** *Which requests come here:* the planner sends every fact-fluency skill that is practiced and not yet fluent (04 §6.5) to the orchard once it stands, whatever strands it declares; the orchard plays ADD and MUL (`routeStrands`) but gives the planner no strands to rank by (`strands: []`). Declared strands would only add a strand-affinity pull, and in the routing sweep that pull took about a third of the requests of six skills that are not fact fluency and are taught well elsewhere (ADD.21, ADD.23, ADD.25 at the Ten-Boat Dock; MUL.07, MUL.08, MUL.23 at the Garden Terraces), to a place made for speed on known facts. With no strands they stay where they were (routing tests, one skill a test), and the six fact-fluency skills (ADD.02, 06, 14, 22, MUL.09, 17) come here. *The fruit is ripe from the start:* the one fruit on the bough is ripe when the question appears and stays ripe however long the child takes; it never ripens, fades or falls with time, so nothing on the screen counts down or gets worse while a child thinks (a minute's wait changes nothing). Each right answer picks it into the basket and the tray; a wrong try leaves it on the bough. *The beat:* the fruit sways ±3° with a period P = clamp(L / 3, 1.5 s, 3 s), where L is the median of the child's last five correct unhinted first tries on that fact (`3 + 4` and `4 + 3` are one fact; a third factor and a turn-around, `3 × 4 = 4 × ?`, make another), else on the last ten of the skill, else the content's fluency median (× 1.5 in kindergarten mode), else 8 s; it is set when the question appears and never changes while it is open, and it changes nothing else. *The ghost:* for grade 1+ with `timedChallenges` on, a stitched leaf over the tray marks where the child's own best finished orchard run had got by this request's thinking time so far (compared over the fruit each run was paid, at most this request's: requests pay 7 or 9; from the log, play session by play session, recomputed only when a fruit is picked and kept through a break); it shows no number, time or word, says nothing, and looks the same whether the child is ahead or behind.

**Workshop design rules**
1. **Remove-the-math test:** if the math were removed, the workshop would not function.
2. **Feedback is diegetic first:** the boat tips when unbalanced, the brick doesn't fuse, the pie slices look unequal. Narration explains next.
3. **Celebrate the product:** each correct action yields a visible, countable product (a plank, a brick) that flies to a tray. At the end of a request the tray parades to the Storehouse.
4. **CPA inside the workshop:** a workshop renders the item's `tier`: concrete (draggable objects), pictorial (drawn), or abstract (symbols with a number pad). Same theme throughout.
5. **Lessons in-world:** a skill's first appearance plays its worked example as the guide demonstrating in the workshop, then a faded example, then hands over (03 §6).
6. **Exit anytime:** a big "home" button returns to the island with whatever was produced so far.
7. **Unlocks are family-wide:** a workshop unlocked or built by either child is available to both. The `Unlock` column uses `UnlockRule` (02 §5.8), with skill rules satisfied when *any* child reaches them.
8. **Data, not code:** buildings, recipes, residents, decor and unlock rules are `GameData` in `packages/content/game/*.yaml` (02 §5.8), authored by U02.

## 5. Pebblings (residents and collection)

- **Look:** small shore critters (crab, turtle, snail, hermit crab, starfish, seal pup, puffin chick…) whose shell or back holds pebbles in a **2 × 5 ten-frame layout**. A Pebbling's number is shown by its lit pebbles (5-grouping visible). Numbers above 10 are families riding together: a Ten Turtle carries a full ten-shell, and teens are a Ten Turtle plus a small friend. Later: Hundred Whale, Half-Crab (fractions), Clockfish (time), Coin Clams (money).
- **Personalities:** each has a name, a likes/dislikes line, a home preference, and 3–6 narration lines (requests, thanks, idle chatter).
- **Arrival:** building a home (or ferry tickets from W9) brings a new resident. They then make requests tied to their workshop affinity.
- **Collection Book:** a page per Pebbling with a portrait, number, home, and "favourite math" note. v1 has **≥ 40 Pebblings**: 0–20 individuals, Ten Turtle, families to 100, and special ones per strand. Collection grows from **building and helping**, never from random draws.
- **Buddy:** at character creation each child picks a Pebbling buddy who follows their avatar and stars in their lessons.

## 6. Building, materials and projects

- **Recipes** use small, countable costs for K (≤ 10 of each, shown as ten-frame icons) and larger, base-ten-displayed costs for G2 ("needs 34 planks"). Reading a recipe is itself light math.
- **Placement:** tap a highlighted plot, then the building pops in with a short construction animation (avatar and buddy hammering, ≤ 6 s, skippable).
- **Upgrades:** buildings have 3 levels. Levels unlock new decor and new residents, not new math gates (math gating comes from the skill graph).
- **Shared projects:** large builds (Lighthouse, Bridge to East Beach, Festival Stage) need materials from **both** children's workshops. A progress picture shows each child's contributions as their avatar badges stacking up, with no numbers compared.
- **Decor:** flowers, lamps, flags, paths, fountains; earned through projects, festivals, gifts and Puzzle Tower stars. Decorating time is capped (§8).

## 7. Motivation systems (healthy by design)

| System | Design | Guardrails |
|---|---|---|
| Visible growth | The island grows; the road extends; residents multiply | Driven by math produced, not time spent |
| Collection | Pebblings, decor, avatar outfits | Earned by building and helping; never random or purchasable |
| Weekly goal | "Help 6 Pebblings this week": a jar fills with shells | Accumulates only; never resets mid-week; never lost |
| Festivals | Every ~7 days of play (or a mastery milestone): a festival scene plus a mixed-review **"Storm Watch"** co-op event (both kids contribute) that reveals a rainbow decor | No timer for K; can't fail. The storm passes when items are done. |
| Personal bests | Rhythm Orchard ghost, Puzzle Tower stars | Self-comparison only; opt-in timing; never sibling vs. sibling |
| Surprise gifts | Parent leaves a wrapped gift (decor plus an optional typed message, read aloud on-device via `sayText`); random "The guide found something!" moments | Unexpected, not contingent per problem |
| Real-world milestones | Parent-defined ("When the Lighthouse is built: pancake breakfast!") shown as a treasure chest card | Parent-controlled |
| Mastery moments | When a skill reaches `mastered`: the buddy gets a badge and the guide announces "You've really got this now!" | Informational praise ("you made a ten first!"), never "you're smart" |

**Hard nos** (see research 03 §3.5): no ads, purchases, loot boxes, lives, game-over, negative points, streak loss, FOMO timers, guilt notifications, or leaderboards.

## 8. Pacing and math density

- **Non-math time cap:** building, decorating and walking outside workshops ≤ 25% of session time. After the cap, decor mode shows "Decorating is open after your next request!", and the guide points to a request. The parent may allow a free-build period after the session's math budget is complete.
- **Session length:** from settings (04 §6.1). At the budget, the child finishes the current item, the request ends with its parade, and the sunset wind-down starts (04 §6.4). There is no further overrun.
- **Math density** is measured per session (04 §7) and shown to the parent.

## 9. Character (avatar)

- **Attribute creator:** skin tone (12), face shape (4), hair style (16, including covered/hijab and short/long/curly/coily/braids/locs), hair colour (10 natural + 6 fun), eyes (6 shapes × 8 colours), eyebrows, glasses (6), freckles/beauty marks, outfits (top 12, bottom 8, shoes 6; colours), hats/accessories (unlockable), plus buddy choice. Renders as layered SVG with idle animations (blink, bob, wave, cheer, think) and expressions (happy, proud, curious, oops).
- **Photo option (parent-gated, AI):** "Make my look from a photo": the parent uploads or takes a photo in the parent area. AI maps it to the creator's attributes (07 §4), the result pre-fills the creator, and the child adjusts and confirms. No AI-generated images of the child are made: provider policies bar it for minors. The animated SVG avatar is the likeness. The photo itself is never stored.
- **Where it shows:** the profile picker, walking the island, inside workshops as the guide's helper (hands doing the manipulatives), festivals, and the wind-down.
- **Unlocks:** new outfits and accessories through festivals, projects and the Collection Book, all informational and visible in the creator.

## 10. Child onboarding (first run per child)

1. **Choose your guide** (once per child, before the first session; also for an existing child whose profile has no guide yet): every guide on a big card, the question spoken and repeatable, a tap picks a guide (it cheers and says its name), one big "Let's go!" confirms. The child can switch at any time by tapping the guide on the island home (Home leaves without a change), never in the middle of an item.
2. **Create your character** (or confirm the photo-based one) and pick a buddy.
3. **Name the island** (first child only; shown later to the sibling as "Welcome to <name> Island!").
4. **Placement adventure** (04 §5): framed as "help the guide sort the shipwrecked cargo". Probes appear as mini scenes using the real widgets (count crates, place a float on the line, fix a 10-boat, read the ferry clock…). It is split across days for K, and every answer is celebrated the same way.
   As built (#26 slice 26a): the beach is the ground of the story screens' card (sand along the bottom inside the stitch, a band of sea with a wavy felt edge, a felt sailboat on the water), the guide and the boxes stand on the sand, and the bubble and the keys stand above it; the invitation (spoken, repeatable, one big "Let's sort!") also shows the "not yet" key itself, a sprout in a pot, which there only says "Not learned it yet? Tap the little plant." (on a probe, the first box of a set says it after its prompt, and the same line follows the prompt whenever it is heard again from the bubble) A probe is the Practice Pier's own question screen, so the widget has exactly a lesson's room: the round wood "I haven't learned this" key (the sprout, spoken label, no caption, 80 px in kindergarten mode) stands where the lightbulb sits, and a row of boxes (24 px, tied with a bow once sorted) replaces the beads as the only progress mark. No right or wrong, no hint, no second try. After every answer and every "not yet" the same beat, 800 ms: the guide cheers in the card beside a box getting its bow, then the next box opens into its question (reduced motion: a still). One mini-session a local day for every grade (K 12 boxes × up to 4 days, grade 1 up 20 × up to 3, `placementBudget`); its end, by budget or by a frustration stop, is the same happy "Great sorting! More boxes tomorrow!" under a felt moon, then the island; the end of the placement is "All sorted!". Home leaves to the island at any time and nothing is lost. As built (#26 slice 26b): the first child's island opens with the name sheet open (the game data's names, each said when tapped; nothing typed), and when the welcome has been said the invitation opens by itself; a sibling is welcomed by name on the island. Every box gives one unit of material whatever the answer (the first home's stones and lights in turns), and a new child's first round always gives at least the first home's cost. While the first build is owed the end of today's boxes says "Let's build!" with the hammer; the island opens with the build sheet on Shell Cottage, its key in a sunshine ring. When it stands the guide says "A new friend lives here now!", Hobb (a sibling: the cottage's level 2 and Lark) stands at the door and on a card with his own line for at least 4 s, the guide says "What a great first day! The sun is going down.", and the sunset shows the stones, lights and the cottage. A child who played before the adventure gets its boxes' materials and none of this; a new child on an island whose cottage is at level 3 gets the island as usual with the materials in the Storehouse. Every automatic move waits until nothing is being said and moves the keyboard's focus.
5. **First build:** the first Pebbling home, using materials from placement. The first resident moves in.
6. **Wind-down.**

## 11. Art direction

- **Style:** cozy flat vector with soft rounded shapes, 2–3 px outlines in a darker shade of the fill, one soft highlight and a contact shadow. No gradients beyond gentle sky and sea washes.
- **Look: Felt & Stitch** (chosen 2026-11-20). Felt pieces with visible running stitches, warm and handmade. Every felt surface lays one fine grain tile over its colour (`packages/ui/src/tokens/felt-grain.webp`, rendered by `scripts/render-felt-grain.mjs`). A stitch is a dashed thread set in by the same distance on every side. A piece is lifted a little: a short soft shadow from one light, never a solid ledge or a dark slab underneath. A border is the same width on every side in every state. Pressed is the soft squish (96% × 94% about the centre, an inner shadow all round; a colour change under reduced motion). Disabled is an unlifted piece: flat, faded, dashed edge. A 50% radius is used only on a square box: no ovals, no stretched shapes.
- **Palette:** denim `#3f5e8a`/navy `#2b4467`, linen `#e9ddc4`, cream `#f6eedb`, mustard `#e2a62a`, terracotta `#c5633d`, sage `#7f9c78`/`#4a6649`, wood `#c89a69`, warm ink `#3a2d29`. The token names stay the island's (sea, sand, sunshine, coral, leaf, wood, ink); `packages/ui/src/tokens/theme.css` holds the values. Sprites, scenes and characters keep the pre-felt palette, pinned on their SVG roots, until each is redrawn in felt. Use only colour-blind-safe pairs for anything math-relevant, and never encode an answer in colour alone.
- **Implementation:** all art is **SVG React components** in `packages/ui/art`, parameterised by state (under construction / level 1–3, day/sunset), with CSS/Motion idle animations (smoke, flags, waves, blinking). A Storybook "Art Gallery" shows everything. Particles (fireflies, confetti, sparkles) use Pixi only where many sprites animate at once.
- **Typography:** Baloo 2 for titles and numbers; Andika for any child-facing text (single-storey a and g for early readers). Numerals in math widgets are ≥ 32 px.
- **Optional AI art:** build-time-generated raster backdrops (sea, sky, title card) are allowed only if 07 §6 permits that provider use. SVG remains primary, so the game must look complete without it.

## 12. Audio direction

- **Voices:** a warm, unhurried narrator (instructions, lessons, feedback) and the guide voice (brighter, playful; one voice shared by every guide for now). Pebblings use short non-verbal chirps plus narrator lines. **Glim** (a lantern-robot helper) voices AI feedback when it is enabled (07 §7). Everything is pre-rendered at build time (07 §3), with number words composed from clips.
- **Music:** gentle island loop, workshop loops (one per workshop family), festival theme and sunset theme. Sources: original procedural/Web Audio compositions or verified CC0 tracks with licences recorded in `LICENSES-ASSETS.md`. Music is off by default during lessons and ducked under narration.
- **SFX:** pebble chime (correct), soft "hmm" wood knock (try again, never a buzzer), fuse/pop, boat horn, firefly twinkle, coin clink, page turn, construction tap. Procedural Web Audio or CC0, recorded in the asset licence file.

## 13. Scaling beyond grade 3 (design only, not v1)

The workshop list extends naturally:
- **G4–5:** multi-digit shipments, decimal Market, fraction equivalence Bakery, coordinate treasure maps.
- **G6–7:** recipe ratios, ferry rates, Market discounts and Bank interest, underwater depth (integers), scale-drawing Builder's Yard.
- **G8+:** conveyor "function machines", Pythagorean bridge spans, reservoir volume, two-ferry systems.

The island becomes a town economy that older kids model with equations. New workshops plug in through the same module contract.
