# Art kit (`packages/ui/src/art`)

All Number Island art is SVG React components, parameterised by state (05 §11). The Storybook
**Art Gallery** shows every piece; **Art Gallery / Style guide** is the visual version of this file.

## Rules

- **Paint only with the tokens.** Use `paint('sea')` (→ `var(--color-sea)`); never a hex, `rgb()`
  or a colour outside `PALETTE` in the files `art.test.ts` lists. One felt palette drives every
  piece (there is no other palette: Felt slice 9 deleted the pre-felt one), and a
  `data-lighting="sunset"` scene re-tints them all (theme.css remaps only the environment colours;
  ink, pebble, paper and cloud stay put).
- **Felt & Stitch, no outlines.** A piece is cut felt: its colour, a running stitch (`Stitch`,
  `core/felt.tsx`) and grain on big pieces. No ink outline, no gloss highlight, no shadow oval. No
  gradient on a piece either; the only one is the soft puff inside the stuffed characters (guides
  and avatar). Lift is a CSS drop-shadow on the placed piece, never a shape.
- **An edge needs a reason.** Start with none, and never use black:

  | Case | Edge | Where it comes from |
  |---|---|---|
  | The felt holds 3:1 on its ground | none | the colour does the work |
  | A piece a child must read, under 3:1 on its ground | thin, same hue, only as dark as 3:1 needs, drawn under the fill (`paint-order: stroke`) so the piece does not grow | `SHADE_OF`, a building's `FELT_EDGE`, `--felt-edge` |
  | A control or an answer box | one even edge in a deeper shade, the same width on all four sides | the primitive draws it; the picture inside gets none |
  | A state (next, counting, focus, disabled) | an ink or navy ring, or a dashed edge | the component's state, never the art |
  | Scenery that would melt into its neighbour | soft, same hue, 1.5 to 2.2:1 | `FELT_SCENERY_EDGES` |

- **Grain stays off the numerals.** Paint in this order: colour, grain, stitch, numeral.
  - A numeral is one solid colour, drawn last. Nothing is blended over it and no stitch crosses it.
  - In CSS, grain is a background layer (`background-blend-mode: soft-light`), so text is above it.
  - In SVG, put `Grain` before the `<text>`. Never set `mix-blend-mode` on a group that holds one.
  - A small numbered piece (road stone, signpost) has no grain at all.
  - The tile is neutral grey, so it does not shift a colour. If you make it stronger, the style
    guide's play function fails when a numeral drops under 4.5:1 on more than 1% of its face.
- **Two fonts, one job each** (05 §11). `--font-body` (Andika) is for text a child reads:
  instructions, captions, bubbles and any number inside them. Its letters are drawn for beginning
  readers. `--font-display` (Baloo 2) is for short headings, button labels and the numerals a child
  works with, at ≥ 32 px: it is heavy and round, so it holds its shape on felt, and too heavy for a
  sentence. Both are self-hosted; a new family, weight or script needs a `LICENSES-ASSETS.md` row.
- **Never put `data-part` on decoration inside a widget:** the fit test reads every `[data-part]`
  in a widget as a counted piece (mark stitches `data-felt` instead).
- **Contrast (06 §7):** numerals and enabled controls (their label or glyph) ≥ 4.5:1; other icons,
  rings and state outlines ≥ 3:1. That holds by day, on dark felt *and* at sunset. Add each new
  meaningful mark/background pair to `core/contrast.ts`; `art.test.ts` checks every row in both
  lightings and the style guide displays them.
  - *Day:* ink on pebble, cream, cloud or wood; cloud on denim or deep sage; navy on mustard (4.6:1,
    the tightest pair, so never darken that mustard or lighten that navy).
  - *Dark:* there is no dark theme, only dark felt grounds (Lantern Grove's navy and moss, the
    digital clock's screen). A numeral or control keeps its own light face there; a numeral or word
    drawn straight on dark felt is cloud or foam.
  - *Sunset:* only scenery warms. Controls sit outside the lit scene and do not change.
  - *On wood* a child's control draws its glyph in ink (`tone="ink"`, 5.2:1), never navy (3.9:1).
- **Never colour alone:** a state differs by shape, outline style (solid/dashed), an icon, lift or
  motion. Check every new state in a CVD story (`CvdCompare` in `gallery/Gallery.tsx`).
- **Motion:** idle loops are CSS, marked `motion-loop` plus an `art-*` class from `art.css` or a
  theme token (`--animate-bob`, `--animate-blink`, `--animate-sway`, `--animate-smoke`,
  `--animate-flutter`, `--animate-shimmer`, `--animate-pulse-soft`). Every loop must stop under
  reduced motion (OS setting and `data-reduced-motion="true"`). Motion (`motion/react`) is for
  one-off effects; Pixi only where many particles animate at once, lazy-loaded.
- **Deterministic:** no `Math.random`; use `seededRandom(hashSeed(...))`, so visual snapshots are
  stable.
- **Decorative by default:** `ArtSvg` is `aria-hidden` unless given a `title`. Children's words
  never live in components (AGENTS.md); titles come from the caller.
- **Originality (05 §1):** original characters and shapes only. Pebblings are shore critters whose
  shell holds pebbles in a 2 × 5 ten-frame, never stacked blocks with faces (Numberblocks) or
  DragonBox Nooms.

## Structure

| Folder | What |
|---|---|
| `core/` | `ArtSvg` root, `paint`/`SHADE_OF`, the felt kit (`Stitch`, `Grain`, `FeltGrainDefs`), shared types (`BuildingStage`, `BuildingArt`, `ItemArt`), the contrast table |
| `island/` | the island scene: geometry (`plotBox`, `plotCenter`, outlines), sky, layered sea with parallax, land, terrain tiles, plot markers, numbered road stones |
| `buildings/` | `buildingArt`: `building/<id>` → component taking `stage: 'construction' \| 1 \| 2 \| 3` |
| `characters/` | the guide, Glim and the Pebbling generator |
| `decor/`, `materials/` | `decorArt` (`decor/<id>`) and `materialArt` (`material/<id>`) |
| `effects/` | sparkle, confetti, firefly, splash |
| `gallery/` | story-only helpers and sample data (not exported) |

GameData `art` ids (02 §5.8) are `<group>/<id>` and resolve with `buildingArtFor`, `decorArtFor`
and `materialArtFor`; each group's map is keyed by the bare `<id>` (`buildingArt['road-crew']`).
The Numbered Road is a linear board (05 §3): `planRoad` draws every stone of the shown range once,
at its own spot, in order. Where a stone's full extent (`stoneExtent`: rings, lift, flag, shadow)
has room it is a numbered stone; where stones crowd it is an evenly spaced bead, and signposts
carry 1, the tens, the hundreds, the next and the counted stone. Every numeral on the map is one
size (`SIGN_NUMERAL`, about 21 CSS px at the default zoom). `roadShape` fixes each stone's form
from the whole road, so nothing changes form as the road grows. The next stone's tap target
(`data-hit="next"`, ≥ 80 CSS px) is drawn above everything on the island.
Anything that stands on the island is positioned with `plotBox(plot, footprint)` in scene units.
