---
name: game-performance-inspect
description: Benchmark and inspect a running browser game, including WebGL or Three.js FPS, frame spikes, startup, crowd scaling, input and result-screen stalls. Use for a game URL, a local build, a before/after comparison, or analysis of a saved capture. Includes Tunak tunak bus scenarios. For standalone Naiveit SDK comparisons use naiveit-benchmark.
---

# Benchmark a browser game

Start from the requested game, browser, time limit and workload. If the user gave a report, read it before rerunning anything. For a URL, confirm the title and controls. If the game name and URL disagree, flag it. Track the total wall clock from the outset. Keep enough time to close the browser and report. A simulated game clock can be much longer than the real measurement.

## Capture

Run one workload at a time from the repository root with Bun and Playwright installed. The [collector](scripts/measure.mjs) resolves Playwright from the working directory. It launches a fresh headless Chrome with GPU enabled and output muted. Use the project's pinned installation and browser where possible. Check `raw.json` for version, GPU probe, viewport, canvas, scripts and errors. SwiftShader and other software renderers cannot substantiate hardware performance. Use a new output directory per run.

```sh
probe=".agents/skills/game-performance-inspect/scripts/measure.mjs"
mkdir -p .scratch
bun --no-env-file "$probe" --url "$GAME_URL" --ready '#play:enabled' --start '#play' --seconds 15 --out .scratch/game-first
```

Replace the example selectors with observed selectors. For games already running, omit both. Inspect the end image and check that gameplay continued. The generic `sample` mode observes browser callbacks and can count an idle menu or game-over screen. Adapt the script in scratch for ongoing controls, phase filters, iframes, nonstandard render loops or deterministic replays when needed. Do not infer gameplay FPS from an unverified scene. Prefer engine counters, a compositor trace or physical-device measurements when the user needs actual displayed frames.

For **Tunak tunak bus**, use [the bus scenarios and regression checklist](references/tunak.md). They exercise the real controls and a separate accelerated load test.

## Inspect a slowdown

1. Reproduce the suspect event, including cold startup, first action, peak load, fall, results and restart as applicable. Record the worst gap and time, p95/p99 interval, counts over 25 and 50 ms, and state around each outlier. A 60 Hz interval is about 16.7 ms. Keep transition wall times separate from gameplay.
2. Rerun a short diagnostic with `--profile` for a Chrome CPU profile or `--inspect` for WebGL 2 calls. Compare long tasks with frames, program links and program queries. Browser work that coincides with a gap is a hypothesis. Test one change at a time. Exclude instrumented runs from the primary FPS comparison.
3. Vary resolution and CPU speed separately. Use `--width 390 --height 844 --dpr 3` for a portrait viewport and `--cpu 4` for throttling after load. Both use the host GPU. Report touch emulation separately from real devices. Compare start and end canvas dimensions, including any automatic quality changes.
4. Compare the same scenario, build settings, seed, device, viewport and duration. Alternate baseline and candidate order when time permits. Report each run or the median and range. Check the same screenshot, controls, score and restart for regressions. State any quality cost, unmeasured case or inconclusive comparison. Do not generalize a single spike or claim a root cause based only on a profile.
5. Keep fixes and deployment within the user's scope. Report which changes were local experiments. For confirmed problems, record the trigger, prevention and regression check. Keep evidence local unless the user asks to share it. Screenshots, errors and profiles can contain private content or URLs.

## Carry findings into the toolkit

For a Naiveit game, check whether the installed CLI help lists both `naiveit benchmark` and `naiveit inspect`. When available, use the first for live frame pacing and the second for separate diagnostics. Compare callback rate with Three.js render activity and check phase transitions, actual backing pixels and shadow work. Use the collector above for game-specific input, seeking or CPU profiles.

For each confirmed issue, identify the game trigger, inspect the shared SDK and CLI paths, and add a regression check where the behavior is owned. Verify shared fixes in a second consumer. Record what stays scene-specific and why, including shadow and resolution thresholds. Report remaining gaps in the benchmark or toolkit.

## Reading the evidence

- `summary.json` gives FPS as intervals divided by elapsed time, nearest-rank intervals in ms, gap counts, and optional telemetry. The first second after starting is excluded. Inspect that first second in the raw frames. The 50 ms count allows 0.05 ms timestamp rounding. The fixed thresholds assume a 60 Hz target.
- `raw.json` includes frame tuples of animation timestamp, callback wall time, phase, game ms, riders, hits, notes, draw calls and triangles. The final two are optional. Long tasks are start and duration. `programs` contains start, API and synchronous duration. All timestamps are relative to navigation in ms. `loadTaskMax` includes title idle work before input. `transitionMs` is the wall gap into results. The collector rejects backgrounding, failed requests, console errors or incomplete samples. Diagnose failures before retrying.
- `end.jpg` is taken outside the sampling window. `cpu.cpuprofile` opens in Chrome DevTools. WebGL counts cover ordinary and instanced draw calls for triangle lists, including multiple passes. They exclude multi-draw extensions and GPU execution time. A WebGL probe on a separate canvas cannot establish which renderer an arbitrary game actually uses.
