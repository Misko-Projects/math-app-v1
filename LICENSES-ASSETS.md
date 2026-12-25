# Third-party assets and licences

The code in this repository is MIT-licensed (see `LICENSE`). This file lists everything that ships with the game and was not written for it, with its licence, and says where something is original. Everything is self-hosted: nothing loads from a CDN at runtime.

**Rule for contributors:** when you add a font, sound, image, dataset or other asset you did not create, add a row here in the same pull request (AGENTS.md, "Content and art rules").

How this list was checked (2026-12-12): every image, font and audio file tracked by git, the fonts imported by `apps/web/src/main.tsx`, the runtime dependencies of the web app, the API Worker and the packages they use (`pnpm licenses list --prod`), and the files in a production build (`apps/web/dist`).

## Fonts

| Asset | Used for | Source (npm) | Copyright | Licence |
|---|---|---|---|---|
| Andika | Instructions, captions and any number inside them (designed for early readers) | `@fontsource/andika` 5.3.0 | © 2004–2022 SIL International | SIL Open Font License 1.1 |
| Baloo 2 | Short headings, button labels and the numerals a child works with | `@fontsource/baloo-2` 5.3.0 | © 2019 The Baloo 2 Project Authors (Ek Type) | SIL Open Font License 1.1 |

Both are self-hosted from the npm packages above, Latin files only (`apps/web/src/main.tsx`). `scripts/felt-guide.test.ts` fails when a row here and the installed version differ, or when a stylesheet asks for a remote font. The full OFL text ships inside each npm package (`apps/web/node_modules/@fontsource/andika/LICENSE`, `apps/web/node_modules/@fontsource/baloo-2/LICENSE`).

## Audio

| Asset | Used for | Source | Licence |
|---|---|---|---|
| Sound effects: pebble chime, wood knock, fuse, pop, boat horn, firefly twinkle, coin clink, page turn, construction tap (05 §12) | Game feedback and events | Original procedural Web Audio synthesis in `packages/ui/src/audio/sfx/`, written for this project. No samples or recordings. | MIT (this repository) |
| Music: island loop, festival theme, sunset theme, four workshop-family loops (05 §12) | Background music | Original procedural compositions in `packages/ui/src/audio/music/`, written for this project and synthesised at runtime. No samples or recordings. | MIT (this repository) |
| Narration clips (`apps/web/public/audio/*.ogg`, 07 §3) | Spoken narration, number words and clip sets | Generated at build time by `tools/narration` from this project's own narration text (`packages/content/narration/*.yaml`) with Google Gemini TTS (`gemini-3.8-flash-tts`; voices Sulafat, Puck and Achird, set in `packages/content/narration/voices.yaml`), encoded to Opus with ffmpeg from `ffmpeg-static` 5.3.0. | MIT (this repository) for the text; generated audio used under the Gemini API terms (owner to confirm, below) |

Whether build-time rendering for a children's app is permitted, and the terms the generated audio is used under, are open owner-verification items (07 §3, [`docs/PLAYTEST.md`](docs/PLAYTEST.md)). If Google says no, the clips are rendered again with Kokoro (`onnx-community/Kokoro-82M-v1.0-ONNX`, an Apache-2.0 model).

No third-party or CC0 audio ships. Any CC0 sound effects added later are listed here with their source URL. The ffmpeg binary (`ffmpeg-static`, GPL-3.0-or-later) is a build-time tool only: it is downloaded on first local render and never shipped or committed.

## Art and icons

None: all original. Every picture in the game is an SVG React component written for this project (`packages/ui/src/art/`). The only image files that ship are:

| File | What it is | Source | Licence |
|---|---|---|---|
| `apps/web/public/icon.svg`, `icon-maskable.svg` | App icons | Original art for this project | MIT (this repository) |
| `apps/web/public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` | App icons | Rendered from the SVGs above by `scripts/render-icons.mjs` | MIT (this repository) |
| `packages/ui/src/tokens/felt-grain.webp` | The felt texture of "Felt & Stitch" surfaces | Generated noise, baked by `scripts/render-felt-grain.mjs` | MIT (this repository) |

`apps/api/scripts/assets/smoke-drawn-face.svg` and `.jpg` are an original drawing used only by the AI smoke test; they do not ship in the game.

## Curriculum data

None: all original. Skill names, item templates, misconceptions and narration are this project's own wording (`packages/content/`). Standards are stored as codes only (Common Core State Standards and Wisconsin Standards for Mathematics 2021, in `packages/content/standards/*.txt` and the skills' `ccss` fields), never their text (03 §2.3). No Achieve the Core or other third-party material is used. If standards text is ever shown, it needs its publisher's notice and a new row here.

## Third-party code that ships

The game and the API Worker depend on these open-source libraries at runtime (`pnpm licenses list --prod`; a build may leave unused parts of a library out). Each package's own licence file (in `node_modules`) holds its copyright notice.

| Runs in | Libraries | Licence |
|---|---|---|
| The game (browser) | `react`, `react-dom`, `scheduler`, `react-router`, `motion`, `framer-motion`, `motion-dom`, `motion-utils`, `pixi.js` (and its `eventemitter3`, `colord`, `@xmldom/xmldom`, `gifuct-js`, `ismobilejs`, `js-binary-schema-parser`, `parse-svg-path`), `workbox-core`, `workbox-precaching`, `workbox-routing`, `workbox-strategies`, `zod` | MIT |
| The game (browser) | `dexie`, `dexie-react-hooks`, `uuidv7` | Apache-2.0 (Dexie ships a NOTICE file) |
| The game (browser) | `earcut` | ISC |
| The game (browser) | `tiny-lru` | BSD-3-Clause |
| The API Worker | `hono`, `@hono/zod-validator`, `zod`, `cookie`, `set-cookie-parser`, `json-schema-to-ts`, `ts-algebra`, `@babel/runtime`, `standardwebhooks`, `@stablelib/base64`, `undici`, `ws` | MIT |
| The API Worker | `openai`, `@anthropic-ai/sdk`, `drizzle-orm`, `@opentelemetry/api` | Apache-2.0 |
| The API Worker | `fast-sha256` | Unlicense |

**Shipped with the built game.** The production build keeps no licence comments in its JavaScript files. Instead, `vite build` writes `apps/web/dist/THIRD-PARTY-LICENSES.txt` (`apps/web/third-party-licenses.ts`): every third-party package whose code or files are in the app or service-worker bundle, with the licence and notice files that package ships (Dexie's `NOTICE` included), so a copy served to other people carries them. It is a text file beside the game, not JavaScript, and it is not precached. It lists what the bundle holds, so it can be shorter than the table above: a library that no shipped screen imports (today `pixi.js` and `motion`, used only by effects the game does not show yet) is left out until a screen uses it. A bundled package with no licence file and no licence field stops the build. The API Worker's libraries run on the server and are not sent to players, so the file does not list them.
