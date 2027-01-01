# FREEZE and the portrait CLI

Use `naivemation portrait` from the installed CLI. `nam` remains a shortcut. Generated FREEZE projects keep the local `bun run nam` entry without the story toolchain.

A Bun toolkit for scripting a portrait game around an animationless 3D actor. FREEZE is both the playable example and the source copied by the generator.

## First round

Use Bun 1.4.4. For Sculta stories see [Web Game Lab](../README.md#quick-start). From the repository root run

```sh
bun install --frozen-lockfile
bunx playwright install chromium
bun run dev
```

Open the printed local URL. Hold to advance while the guard looks away. Release as the screen dims. She sometimes bluffs. Reach 100 to escape. Space and Enter also work. Share a result to generate a portrait PNG and a challenge URL. Use HTTPS or localhost for native browser sharing. When file sharing is unavailable the fallback downloads the card and offers the link.

## Make a game

```sh
bun run nam create ../my-game
cd ../my-game
bun run studio
```

The target must be empty. The generator copies editable packages and installs them as a local workspace. There is no registry publication or link back to this checkout. Run the studio and game in separate terminals. Edit these files in the generated directory, or under games/freeze in this repository.

1. In src/plan.json change a yaw or roll in radians. Cue times are seconds. Save and use the studio slider, play button and named marks to check the change.
2. In src/rules.ts change the feint timing or implement new timestamp rules. Keep the input journal and the cue times consistent. Journal times and the slider are milliseconds.
3. In src/scene.ts change lights, materials, framing and props. In src/main.ts edit input handling and the Traditional Chinese, Japanese and English tuples. Update the example's playtest.ts for new controls and contrast regions.
4. Run `bun run verify`. Serve the resulting dist directory as static files on Pages. The monorepo example outputs games/freeze/dist. Relative paths support a subdirectory. Configure HTTP compression for GLBs as well as HTML, JS and CSS. The gate sums gzip level 9 sizes for **all** files. Actual network transfer depends on the host.

## Commands

Use `bun run nam` followed by a command.

| Command | Result |
| --- | --- |
| dev / studio | Loopback Vite preview / scrubber |
| doctor | SHA-256 receipts, decoded Meshopt streams, skeleton, ten face channels, asset budget and optional tool availability |
| cast [mei or hand] | Export one or both uncompressed rigs into .scratch/cast |
| pack | Replace both public GLBs and the receipt from those exports after verification |
| bake [fps] [ms] | Render the studio at exact timestamps into .scratch/reel.mp4, 1080×1920, silent, default 24 fps for one loop |
| build | Validate the plan and produce a static build below 500,000 gzip bytes |
| values / playtest | Build and measure rendered contrast / drive touch journeys in Chromium |
| verify | Run doctor, build, values and playtest |

Run `bun run check` in the monorepo for TypeScript, Oxlint, Biome, Bun tests and build. `bun run bench` checks simulation seek. `bun run proof` generates an independent temporary workspace, edits a cue and a rule, checks reverse scrubbing and a baked frame, then verifies the modified game. The proof prints its temporary path and leaves the artifacts there for inspection. It needs FFmpeg with libx264 and Playwright Chromium.

## Cast pipeline

The template includes the packed rigs. Rebuilding them uses Blender 5.3 with MPFB 2.0.18 and the MakeHuman packs listed by doctor. Set BLENDER for a custom executable. MPFB_DATA overrides the data directory checked by doctor. Configure the same asset location in Blender. The default paths target macOS. Run cast before pack. The example's rig contract uses mei.glb and hand.glb. Replace the character through packages/cli/art/cast.py while preserving that contract. Freeform rigs need their own binding and validation.

The actor, hand, asset workflow, timing, foley and visual checks derive from the studio's check-bf-iphone revision f8d5220. The suit crop at 0.87 m reproduces the shipped mesh. Preserve the original asset terms when distributing a new cast.

See [architecture](architecture.md) and [acceptance checks](specs/engine.md).
