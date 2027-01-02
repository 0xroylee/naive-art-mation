# Tunak tunak bus performance checks

Use the [game performance skill](../../.agents/skills/game-performance-inspect/references/tunak.md) to run these checks when changing cast geometry, lights, loading, scoring or rendering. Keep performance measurements local. Run one workload at a time and keep the same browser, GPU, viewport, device pixel ratio, chart and interval across comparisons. Record any change in the actual canvas dimensions.

## Issues to prevent

| Symptom | What to avoid | Regression check |
| --- | --- | --- |
| Frame rate falls on a packed roof | Enabling shadows on every mesh each frame overrides the upper crowd’s own policy. Instancing saves draws but each shadow caster still submits geometry again. | At 96 → 3,000 → 96 occupants, count all upper riders and verify their shadows turn off and back on. Retain shadow receiving and articulated riders. Compare triangles as well as calls. |
| A high-DPI screen misses frames even after simplifying shadows | Scaling the backing canvas with device pixel ratio alone. | In a 1440 × 900 viewport at DPR 2, compare the title, 60-second and 1,800-second Watch checkpoints. Expect 2304 × 1440 normally, 1440 × 900 on the largest roof, and full resolution again after Play now. Check 390 × 844 stays 624 × 1350 at DPR 3. |
| Loading freezes on a worker response | Preparing all poses and carving every duplicate surface in one task, or caching by part name alone. | Compare maximum pre-click task and first playable screen across fresh sessions. Check that identical meshes reuse geometry while distinct colors and proportions survive. Run the frozen-clock browser scenario too. |
| Short stalls around the first successful hit or first upper tier | Creating every effect shader for the first time on a beat. Shader linking coincided with some original gaps, but the causal link is unconfirmed. | Check the first 15 seconds with and without title idle. Compare worst frames with program-link timestamps in a separate diagnostic recording. |
| Game over appears late | First use of the repair light changes scene shader variants. Exporting the PNG can add work to the same frame. | Miss all notes twice. Measure the last fall callback to first result callback separately from play. Try immediate Play and a title pause. Verify a valid image after restart with reduced motion. |
| The previous round’s scorecard appears | Late PNG callbacks or an old object URL can outlive the score. | Cancel queued work and invalidate callbacks on restart. Check that the old link clears, the new card decodes and the 900 × 1080 export still contains the mechanic. |
| Averages hide slow frames or mobile risks | An idle menu can also produce 60 browser callbacks per second. A desktop with a narrow viewport still uses a desktop GPU. | Verify clock, rider and hit changes. Report p95, maximum interval and count over 25 ms. Compare equal CPU settings, then repeat at 4× slowdown. Reserve phone claims for physical-device measurements. |

The game skips upper-tier shadow casting above 1,024 visible upper riders. At more than 2,048 roof riders, high-DPI gameplay limits extra pixels to a 1440 × 900 budget while keeping at least one device pixel per CSS pixel. These are tuning choices for this scene. Recheck them when replacing models, changing the camera or adjusting the target hardware. Small crowds, the result screen and capture modes retain their regular resolution.

## Reproduce

1. Use Bun from the repository manifest. In a fresh worktree run `bun install --frozen-lockfile` at the root and in `site`, `examples/studio` and `examples/horn-ok-please`. The game imports Studio’s worker directly.
2. In the game directory run `bun run check`, `../../bin/naiveit playtest` and `test ! -e dist/song`. The CLI exercises the built game with Chromium touch and WebKit pointer. Its paused clock is for deterministic input and screenshots.
3. Preview the production build locally with `bun x --no-install vite preview --host 127.0.0.1`. Use the printed URL. For live timing use a fresh Chrome profile with GPU acceleration. Open `?stats`, press Play or Watch and sample animation timestamps with the real clock. Check `window.ride.phase`, `ms`, `notes` and `riders`.
4. For a repeatable crowd test open `?naiveit=playtest`, press Watch and call `window.busTest.seek(targetMs + elapsedMs)` once per animation frame. Start elapsed time at zero. Exclude the first second and measure at least six more. Compare 60, 600, 1,200 and 1,800 simulated seconds using a fresh page per trial. These jumps do not measure a continuous soak or the audio path.
5. Alternate the old and new builds. Inspect screenshots and record renderer, canvas, input, FPS, p95 and result timing. Keep profiler and WebGL interception runs separate from throughput measurements. A callback interval is a browser timing signal, not a measurement of physical display delivery.
