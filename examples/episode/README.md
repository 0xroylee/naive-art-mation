# The Last Lantern

Bring Mika’s last lantern home through a ferry slip, a wind bridge and a hill house. At each stop the player picks one of two actions and sees the outcome. The ending album shows a still for each mishap encountered on that run. Each photograph can be saved as a clean 1080 × 1920 PNG.

The episode keeps one Three.js scene, camera and canvas. A versioned browser checkpoint stores choice history and the current phase. It resumes on the pending choice, the current result, or the finished album. The stills are rendered again from the recorded outcomes after a reload. English, Traditional Chinese and Japanese captions can be switched at any time.

## Run and replay

Install [Bun](https://bun.sh/) 1.4.4, [Node.js](https://nodejs.org/) 22.18+ or 24 LTS and [uv](https://docs.astral.sh/uv/) with Python 3.10 or later. From this folder run `bun install --no-save` then `bun run dev`. Run `bun run build` for a static export in `dist/`. Copy this entire folder to build it as an independent project.

The first build downloads two regional Noto sources, verifies their pinned checksums and caches them under `.scratch/fonts/`. `fonts/subset.py` derives the required glyph list from `src/strings.json`, builds two WOFF2 files and includes the font license in `dist/fonts/`. A cold build needs network access for dependencies and fonts. See [font provenance](fonts/SOURCES.md) for the source revision and license.

With the Web Game Lab CLI on PATH, run `naivemation browsers` once, then run `naivemation playtest` from this folder. The project-owned scenario plays every scene with touch in Chromium at 390 × 844 and pointer input in WebKit at 320 × 568. It checks both outcomes, reloads during play and after finishing, switches all three languages and downloads the three mishap stills. Reports and screenshots go in `.scratch/playtest/`.

## Edit the episode

- `art/` contains the original editable Sculta recipes for Mika, the cat and the lantern. The recipes use millimetres, Z up and −Y forward. GLB export gives +Y up and +Z forward.
- `src/strings.json` contains the captions, choices and result text for each language.
- `src/episode.ts` contains the choice rules, scene order and checkpoint schema.
- `src/stage.ts` stages the sets and actors, drives the live frames and renders the stills.

`naivemation critique` inspects `ferry`, `bridge` and `house` along with their `-mishap` variants. `naivemation film --take ferry-mishap --out ferry.mp4` exports a silent vertical take with the same deterministic pose sampling as the album. Film export requires FFmpeg.
