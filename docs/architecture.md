# Naive Art Mation

The `naivemation` executable dispatches the explicit `portrait` prefix to the same handler as `nam`. Top-level help runs before loading Effect or the rendering tools. The CLI archive includes both starter families. The portrait generator copies only portrait modules, cast scripts, engine, stage and game.

## Puppet SDK

[The runtime](../packages/puppet/README.md) owns the rigid binding, sockets, paint and cleanup. Studio and skits keep editable copies synchronized by `packages/puppet/sync.ts`. The SDK also compiles the stage hand and choreography helpers as isolated entries. The direct Three.js import does not load the CLI, Effect or the compiler.

Studio loads the cap editor only after a creator opens Carve. Its worker compiles bounded variations of the local Sculta template. Only the newest valid result replaces the cap on its existing socket. The browser exports the compiled GLB and the corresponding source. [ADR 002](adr/002-puppet-sdk.md) explains the boundary.

## Portrait games

The game imports engine and stage independently. The CLI consumes the stage schema and the game's playtest contract. Browser entry points have no dependency on the CLI. Tooling and Effect layers are separate exports to keep the production bundle small.

- **engine** exposes defineGame. Supply initial, advance and input. The state is mutable and a live sample is borrowed. Advance must resolve all transitions through the requested time before an input at that time. Anchor interpolation to transition times, as FREEZE does with heldSince and banked. Seeded random draws belong to transitions, never frames. Start records events. Seek reconstructs in O(inputs through time) without stepping through frames. Decode external journals once through engine/services. The testLayer supplies deterministic time, random draws, bytes and output traces.
- **stage** encapsulates bind rotations, world-space analytic IK, gaze splitting and morph channels. Bind once. Reuse vectors, gaze options, sampleCue and microLife output objects during animation. The actor exposes lookAt, expression, reach and attach. Camera projection, PiP and depth-only overlay own the Three.js rendering details. Stage/schema validates external input before preview and builds.
- **cli** runs Effect programs for local production. The studio embeds the same game with ?replay=1. The game exposes a synchronous window.__REPLAY__ with marks, duration and seek(ms). The contrast command consumes CSS eye boxes and compares the warning to the identical frame with its shadow hidden. playtest.ts owns game-specific gestures and sampling configuration. The exported dist excludes the editor and toolchain.

The default cast uses ten morph channels. Five expression presets were extracted and five added for wink, startled, sleepy, doubtful and tense poses. Audio is procedural foley. Native sharing is browser-dependent.

## Web Game Lab

The CLI in `packages/cli` copies the carved folk-art skit from `examples/skit` by default. The legacy Chomp modes use `packages/game`. Both install the naive-art-mation, web-game-lab and character-direction skills in project-local Codex and Claude Code discovery folders. Each project owns its source and browser dependencies. Sculta compiles editable model sources during the story build.

Effect handles CLI success and failure, closes each Playwright browser on exit and collects both browser outcomes even when one fails. Generated Web Game Lab games have no Effect or workspace dependency.

The legacy Chomp import step validates GLB metadata and scene bounds or rasterizes images, writes the prepared asset under public/assets and points src/player.json to it. Replaced generated media goes into .scratch/previous. The 2D GLB path renders a front view. The 3D path uses the original geometry, fits its resting bounds and plays its run, walk or first available clip. The rule clock and hit area stay independent of art.

The local Vite server supports editing. LAN mode watches a static build and serves dist so files outside the public build stay on the creator's computer. Playtest runs against the production build using intercepted local requests, a deterministic browser clock and real pointer events. The rules test exercises timing independently.

A project can supply a default async scenario in `tests/playtest.ts`. The runner gives it a Playwright page, input type, and PNG capture helpers. Chromium uses touch at 390 × 844 and WebKit uses pointer at 320 × 568 for project scenarios. Existing Chomp projects use their original replay. The [copyable skit](../examples/skit/README.md) uses local Sculta source, rigid Three.js pivots and a millisecond cue sheet.


## Story formats and cast

The Handoff uses one decision in one room. The Last Lantern runs three vignette scenes on one canvas, records choices in a versioned checkpoint, and reconstructs an ending album from the mishap poses. It builds Traditional Chinese and Japanese WOFF2 subsets from the translated strings and uses the interface's Latin face for English. Borrowed Light directs a timed handoff with one authored soundtrack.

The carved folk-art examples bind Sculta mesh parts to named rigid pivots and contact sockets. The Last Stamp bridges a self-contained skinned GLB using bone and morph aliases, bind-relative offsets, and a socket under the hand bone for its Sculta prop.

## Story tools

The skit and show own their story code. Built pages expose `window.naivemationStory` after assets load when the URL has `?naivemation=critique` or `?naivemation=film`. The CLI also recognizes the previous standalone project metadata and browser hook so existing copies can still be inspected without rewriting them. The tools load the same static `dist` files as playtest. In tool mode, the project skips its live animation loop and samples the authored scene.

`beats` lists named poses. `inspect(beat)` draws one pose and returns tagged target rectangles and UI or thumb rectangles in viewport CSS pixels. `naivemation critique` checks clipping and rectangle overlap on both phone profiles. It writes geometry and findings to JSON and marks the affected frames. Use `--fail-on-findings` when framing checks should fail a build. Check objects occluding each other and silhouette contrast in the rendered frame.

`takes` lists replay IDs and durations in milliseconds. `render(take, timeMs)` renders that instant and returns a clean 1080 × 1920 PNG data URL. `naivemation film` samples at 30 fps and streams the frames to FFmpeg for H.264 MP4. An explicitly supplied local audio file can be muxed into the result. Both hooks share scene sampling with the playable examples. Borrowed Light samples the authored score from media time during live playback and from frame time during export. The handoff at 2.25 seconds falls between frames 67 and 68 at 30 fps.

## Character variations

The character CLI copies the studio, including its editable Sculta source, manifest and recipe. Choose one compatible part per slot. The courier and station attendant share a biped geometry contract, a painted finish, prop contacts and the same motion tests. The head, hair and outfit selectors change appearance. The size controls change the skeleton. Existing recipes without wardrobe fields use their original parts.

The elevator terrier has a separate articulated four-leg rig. In the lineup or the ride, adjust the head, torso length and legs with the [terrier preview parameters](../examples/elevator/README.md#adjust-the-terrier).
