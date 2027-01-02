# Tunak tunak bus scenarios

Use the Naiveit checkout containing `examples/horn-ok-please`. Check the active branch and URL. Climbing and the rhythm bus are separate games. For a fresh checkout, use the Bun version in the root package manifest. Install the frozen dependencies at the root, in `site`, in `examples/studio` (the worker uses Sculta) and in the game directory. Build in the game directory. For a local preview use `bun x --no-install vite preview --host 127.0.0.1` and the printed URL. Run the collector from the repo root. Use a plain game URL without a `naiveit` parameter. Capture on a clean browser, with no other benchmark competing.

```sh
probe=".agents/skills/game-performance-inspect/scripts/measure.mjs"
run=$(mktemp -d)
bun --no-env-file "$probe" --url "$GAME_URL" --mode keyboard --seconds 16 --out "$run/keys"
bun --no-env-file "$probe" --url "$GAME_URL" --mode touch --width 390 --height 844 --dpr 3 --seconds 12 --out "$run/touch"
bun --no-env-file "$probe" --url "$GAME_URL" --mode miss --seconds 15 --out "$run/end"
bun --no-env-file "$probe" --url "$GAME_URL" --mode crowd --at 1800 --seconds 6 --dpr 2 --out "$run/packed"
```

Choose runs that fit the time budget. Each invocation adds browser launch, page load, two seconds of title idle, one second of excluded play and evidence collection. The built-in per-process timeout does not enforce a multi-run deadline.

| Question | How to check |
| --- | --- |
| Do inputs work under load? | Keyboard and touch use actual browser events guided by the next note. Check hits, notes, rider count and clock. Scripted hit rate cannot establish human timing or end-to-end latency. |
| What happens on a slower CPU? | Compare two `--mode watch` runs with equal viewport and DPR. Add `--cpu 4` only to the second. Repeat in reverse order if time permits. Watch is the game's automatic perfect run. |
| Is the result screen blocking? | Use `--mode miss`, then repeat with `--idle 0`. Include the main-thread tasks around the fall and first result callback. Confirm whether the idle warmup ran with `--inspect`. Zero idle requests the earliest practical Play. It does not guarantee a cold driver cache. |
| Does the crowd scale? | Use `--mode crowd --at 60`, 600, 1200 or 1800. These are simulated game seconds, using manual Watch and no audio clock. They do not demonstrate continuous uptime. Compare the same interval length and recorded rider count. Check both `info.canvas` at title and `endCanvas` in play. |
| What changed on the GPU side? | Repeat the large scene with `--inspect`. Compare draw calls, submitted triangles, program queries and shadow passes. Keep identical resolution for a rendering-cost claim. Explicitly report a lower backing resolution as a quality trade-off. |
| Is a hitch repeatable? | Compare a fresh run and a warmed run. Check first hit, first upper rider, game over and restart. Collect `--profile` separately. Locate long tasks relative to `mark`, `click` and phase boundaries. Avoid inferring cache state from one observation. |
| Are diagnostics changing the workload? | Use `--mode sample --ready '#watch:enabled' --start '#watch'` on the unmodified URL. Confirm the end screen shows a moving ride using an additional frame sample when needed. |

Review the [issues to prevent](../../../../examples/horn-ok-please/PERFORMANCE.md#issues-to-prevent) before editing the game. After a fix, run `bun run check` and `../../bin/naiveit playtest` in the game folder. Verify normal and reduced-motion scorecards, restart and a large-to-small crowd. The game’s playtest clock is frozen. Use the real browser clock for FPS, and ensure loading work can finish under the frozen clock. Keep production links and deployed builds unchanged unless the user requests publishing.

For crowd mode compare `checkpointMs` only with the same `--at`. It measures the gap from Watch to the first callback observing that game time. Old captures with only `clickMs` may observe the 13-rider starting screen before the jump. Recompute from the first playing frame whose game time reached the target minus the DOM click, or omit the comparison. Canvas size is sampled at the title and end only. Use a separate resize and restart test to locate the change.
