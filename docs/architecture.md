# Naiveit

The `naiveit` CLI handles top-level help before loading Effect or rendering tools.

## Puppet SDK

[The runtime](../packages/puppet/README.md) owns the rigid binding, sockets, paint and cleanup. Studio and skits keep editable copies synchronized by `packages/puppet/sync.ts`. The SDK also compiles the stage hand and choreography helpers as isolated entries. The direct Three.js import does not load the CLI, Effect or the compiler.

Studio loads the cap editor only after a creator opens Carve. Its worker compiles bounded variations of the local Sculta template. Only the newest valid result replaces the cap on its existing socket. The browser exports the compiled GLB and the corresponding source. [ADR 002](adr/002-puppet-sdk.md) explains the boundary.

### Character proofs and game exports

Studio and the CLI share [the style list](../examples/studio/src/styles.ts) and [the browser sculptor](../examples/studio/src/browser-sculpt.ts). The proof page queues the saved Sculta sources through a WebAssembly worker, applies the recipe to the assembled puppet, then generates the geometry, paint and surface textures locally. Normal story playback still loads existing GLBs.

The CLI builds a temporary Vite page, opens it in Playwright Chromium and blocks requests for prebuilt models. Both entry points reload the generated GLB with Three.js and check its hierarchy, named parts and local pivots against the assembly. A PNG proof shows that reloaded model. The CLI replaces the requested file only after validation succeeds.

## Web Game Lab

The CLI in `packages/cli` copies the carved folk-art skit from `examples/skit` by default. The legacy Chomp modes use `packages/game`. Both install the naiveit, web-game-lab and character-direction skills in project-local Codex and Claude Code discovery folders. Each project owns its source and browser dependencies. Sculta compiles editable model sources during the story build.

Effect handles CLI success and failure, closes each Playwright browser on exit and collects both browser outcomes even when one fails. Generated Web Game Lab games have no Effect or workspace dependency.

The legacy Chomp import step validates GLB metadata and scene bounds or rasterizes images, writes the prepared asset under public/assets and points src/player.json to it. Replaced generated media goes into .scratch/previous. The 2D GLB path renders a front view. The 3D path uses the original geometry, fits its resting bounds and plays its run, walk or first available clip. The rule clock and hit area stay independent of art.

The local Vite server supports editing. LAN mode watches a static build and serves dist so files outside the public build stay on the creator's computer. Playtest runs against the production build using intercepted local requests, a deterministic browser clock and real pointer events. The rules test exercises timing independently.

A project can supply a default async scenario in `tests/playtest.ts`. The runner gives it a Playwright page, input type, and PNG capture helpers. Chromium uses touch at 390 × 844 and WebKit uses pointer at 320 × 568 for project scenarios. Existing Chomp projects use their original replay. The [copyable skit](../examples/skit/README.md) uses local Sculta source, rigid Three.js pivots and a millisecond cue sheet.


## Story formats and cast

The Handoff and The Flair Booth direct one timed decision behind a counter. The Last Elevator directs five carved characters through a 36-second ride with two decisions and three endings.

The Puppet SDK owns modular joint definitions, the courier proportions, analytic two-bone and iterative chain solvers, spring motion, retargeting and skin validation. Studio and Workshop share the same validated body links. Workshop overlays controls and sockets separately. The CLI reads the dependency-free courier measurements before project install. The sync manifest lists independent editable copies.

The carved folk-art examples bind Sculta mesh parts to named rigid pivots and contact sockets.

## Story tools

Stories own their story code. Built pages expose `window.naiveitStory` after assets load when the URL has `?naiveit=critique` or `?naiveit=film`. The CLI also recognizes the previous standalone project metadata and browser hook so existing copies can still be inspected without rewriting them. The tools load the same static `dist` files as playtest. In tool mode, the project skips its live animation loop and samples the authored scene.

`beats` lists named poses. `inspect(beat)` draws one pose and returns tagged target rectangles and UI or thumb rectangles in viewport CSS pixels. `naiveit critique` checks clipping and rectangle overlap on both phone profiles. It writes geometry and findings to JSON and marks the affected frames. Use `--fail-on-findings` when framing checks should fail a build. Check objects occluding each other and silhouette contrast in the rendered frame.

`takes` lists replay IDs and durations in milliseconds. `render(take, timeMs)` renders that instant and returns a clean 1080 × 1920 PNG data URL. `naiveit film` samples at 30 fps and streams the frames to FFmpeg for H.264 MP4. The optional `soundtrack(take)` hook returns a whole-take `data:audio/wav;base64,` URL (up to 64 MB decoded) or an empty string for silence, and the CLI mixes any supplied local audio with the story’s sound into one AAC stream. Both hooks share scene sampling with the playable examples.

## Character variations

The character CLI copies the studio, including its editable Sculta source, manifest and recipe. Choose one compatible part per slot. The courier and station attendant share a biped geometry contract, a painted finish, prop contacts and the same motion tests. The head, hair and outfit selectors change appearance. The size controls change the skeleton. Existing recipes without wardrobe fields use their original parts.

The elevator terrier has a separate articulated four-leg rig. In the lineup or the ride, adjust the head, torso length and legs with the [terrier preview parameters](../examples/elevator/README.md#adjust-the-terrier).
