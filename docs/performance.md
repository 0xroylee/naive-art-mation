# Benchmark the packed SDK

Run benchmarks locally. GitHub Actions does not run these workloads. In a Naiveit checkout, ask the [local benchmark skill](../.agents/skills/naiveit-benchmark/SKILL.md) to choose a comparison and interpret the results. For example, `Use $naiveit-benchmark to compare 64 ordinary and batched puppets and explain what changed.`

Each `bun run bench` or `bun run soak` command has a **15-minute total limit** including setup, warm-up, all workloads and retries. The runner rejects fixed durations that cannot fit before it builds. Dynamic sweeps check the remaining time before each probe. A deadline stops the run with a nonzero exit and leaves any recorded samples in place. Incomplete runs cannot establish capacity.

Run these commands from the checkout root with Bun 1.4.4. The [application soak guide](advanced.md#measure-sustained-playback) covers Studio, Chomp and the flock. The SDK suite creates a separate Three.js app outside the checkout, installs the packed archive and checks that imports resolve inside that app. All measurement code stays in the test build.

```sh
bun install --frozen-lockfile
bunx --no-install playwright install chromium webkit
bun run bench smoke
bun run bench mobile-test
```

The smoke test runs short trials and checks that the puppets actually move. It compares matching poses at three times, verifies actor placement, triangle counts and draw reduction, then exercises teardown, IK and crowd playback. Diff captures are kept on disk. At most 0.1% of pixels may differ by more than 15 levels in any RGB channel. The mobile test exercises pause, resume, download and an intentionally frozen scene in Chromium and WebKit touch emulation.

## Measure a running game

Run from a built game with the checkout CLI or a version whose help lists both commands. The starter uses a Start button with the selector `#play`.

```sh
naiveit build
naiveit benchmark --ready '#play:enabled' --start '#play' --seconds 15
naiveit inspect --ready '#play:enabled' --start '#play' --seconds 15
```

For Chomp use `#start`. For another site add `--url "$GAME_URL"` and choose selectors from its actual page. Omit `--start` for autoplay. The CLI waits for a visible canvas or the supplied ready selector, clicks once if requested, then excludes the first second from the sample. Use a dedicated scenario for repeated inputs, touch gestures or seeking. Without a URL the CLI serves existing `dist` files through Playwright. Rebuild after each edit. Unlike the paused clock in `playtest`, these commands use real browser time.

- Both commands accept `--seconds 15` (1–600), `--width 1440 --height 900 --dpr 1`, `--cpu 1` (try 4 for slowdown after readiness) and `--channel chromium` or `--channel chrome` for installed Chrome. Match browser, GPU, inputs and actual canvas dimensions. A phone-sized desktop window still uses the host GPU.
- The browser session times out after 14 minutes. Each successful trial writes `raw.json`, `summary.json` and `end.jpg` in the printed folder under `.scratch`. Treat captures, selectors and browser errors as private. Confirm the scene changed and check for software rendering. A game can hold a pose on purpose.
- `callbacks` measures animation intervals. `callbacksByPhase` groups intervals within the same `data-phase`. `transitions` records the wall gap between callbacks around each phase change, including startup. Compare gameplay and results separately. `readyMs` records when the CLI observed the ready selector, in milliseconds since navigation. Long tasks are grouped by whether they started before or during the sample.
- `three` counts callbacks where the observed Three.js renderer advanced and reports the last render's calls and submitted triangles. It is null without a single observable renderer. Multiple passes, held poses and other engines can produce different render and callback rates. Neither rate measures physical display delivery.
- `inspect` additionally observes WebGL 2 shader links and the Three.js shadow pass. Use its suggestions to choose an experiment. Shader link timings cover the synchronous call only. Repeat the comparison without the additional diagnostics with `benchmark` before claiming an improvement.

For a regression, isolate the game trigger, check the shared SDK and CLI for the same failure, then add a check at the owning layer. Keep scene-specific quality limits in the game. Verify a second consumer before generalizing a change. Run `bun test --timeout 120000 ./tests/game-performance.e2e.mjs` locally from this repository to exercise both commands.

## Reproduce the flock benchmark

The [README chart](../README.md#performance-benchmark) follows the entire [Zero to sheeeeep film](../examples/zero-to-sheep/SCRIPT.md) as it loops. The chart uses the optimized film before [the round-earth update](https://github.com/0xroylee/naiveit/pull/28). The current film has 60,900 grass tufts and different terrain, so a new run measures a different workload. The scene starts with one sheep, brings in 66 more, then adds the meadow and changes the light. The work varies within each loop.

With dependencies and Playwright Chromium installed, run this from the repository root on an otherwise idle machine.

```sh
bun run soak --check --seconds 860 flock
```

The 15-minute limit covers the build, browser startup, a 31-second warm-up, 860 seconds of measurements and shutdown. That leaves nine seconds for setup and shutdown. Shorten the measurement on slower machines.

Replace `<run-directory>` with the path printed after `Reports in`. The next command reads the completed log and writes `flock.svg` and `flock.csv` beside it without launching a browser.

```sh
bun scripts/soak-chart.ts "<run-directory>/flock.jsonl"
```

Read the [five-second samples](performance/flock.csv) alongside the chart. The yellow band marks warm-up. Each point sits at the end of its window, measured from the start of playback.

- **Frame rate** uses actual elapsed time. A frame falling on a window boundary can push a single sample just above 60 FPS.
- **Browser work** is the increase in Chromium task time divided by rendered frames. It includes sampling overhead and excludes GPU execution time.
- **JavaScript heap** includes temporary allocations. Compare the two post-collection readings in the final log entry for retained memory. The heap excludes GPU and other process memory.

### Recorded run

On 2 January 2027 the optimized film ran in Chromium 145.0.7632.6 on an Apple M4 with 16 GB of memory, macOS 15.6 and Metal. The browser emulated a 390 × 844 touch viewport at 2× density and rendered a 1080 × 1920 canvas at a 60 Hz refresh rate. This is a desktop result.

| Playback | Mean FPS | Browser work per frame | Mean sampled JS heap | Intervals over 25 ms |
| --- | ---: | ---: | ---: | ---: |
| First 5 minutes | 60.00 | 0.74 ms | 6.74 MiB | 0 |
| Last 5 minutes | 60.00 | 0.99 ms | 6.66 MiB | 0 |

Across **51,602 frames**, the 95th percentile frame interval was 16.7 ms. No interval exceeded 25 ms. Browser work peaked at 2.60 ms per frame in the 10:01–10:06 window. That window averaged 59.98 FPS. Draw calls peaked at 81 per frame. After garbage collection, JS heap differed by only 880 bytes between the start and end. The renderer kept 46 geometries, 6 textures and 11 shader programs throughout the measured windows.

The run used the local performance changes based on `b7198e6`. The production build SHA-256 was `7b68381074338379df1a89852efdc0cc356b8f1d3c4b70de5f3dd221ff56e008`.

## Measure one change

Use the same computer, display, GPU and browser for both versions. Close other GPU-heavy workloads. Run `bun run bench phone` on the reference checkout and keep the printed run's `candidate.tgz`. Then switch to the candidate checkout.

```sh
bun run bench compare --base /path/to/reference.tgz --count 64 --check
bun run bench compare --base /path/to/reference.tgz --rig --count 8 --check
bun run bench compare --base /path/to/reference.tgz --batch --model stout --check
```

The default comparison runs the reference with separate rigs and the candidate with [rigidBatch](../packages/puppet/README.md#draw-a-rigid-crowd). Leave out `--base` to isolate batching within one SDK build. Use `--rig` to compare ordinary actors with moving limb, chain and spring targets on both builds. Use `--batch` to compare two archives that both support batching. Each pair uses identical generated assets, camera, seed, actor count, resolution and lighting. Three pairs alternate order. Change `--pairs`, `--count`, `--seed`, `--model biped|stout` or `--seconds` as needed. Durations are multiples of five seconds per trial, with a default of 30 seconds plus five seconds of warm-up.

Look in `.scratch/bench/<run>/` for the archive, build identities, matched PNGs, per-window JSON Lines and `report.md`. Rebuild a report from saved data with `bun run bench report .scratch/bench/<run>`. Each trial logs the cold time through the first render, browser and renderer identity, observed refresh cadence, resolution, frame intervals, draws, triangles and post-collection memory. Pose time includes IK and, for a batch, copying transforms. Browser task time includes sampling overhead and excludes GPU execution. Neither collected JS heap nor backing storage measures total process or GPU memory.

The command fails on broken motion, lifecycle or resource checks. Add `--check` for the 60 Hz timing budgets in the [soak guide](advanced.md#measure-sustained-playback). For identical rendering paths it also fails when a majority of pairs show an increase above both margins below.

| Measurement | Absolute margin | Relative margin |
| --- | ---: | ---: |
| Browser task time per frame | 0.2 ms | 20% |
| Mean draw calls | 0.5 | 0% |
| Collected JS heap and backing storage, each | 1 MiB | 10% |

## Measure shadow cost

```sh
bun run bench compare --shadows --count 64 --seconds 10 --pairs 3 --check
bun run bench crowd --shadows --batch --count 64 --seconds 10
```

Add `--shadows` to a crowd run or crowd comparison to make every puppet cast and receive shadows from one directional light. Both sides use the same 1024 × 1024 shadow map. The harness checks that every actor submits its full geometry to both passes and that the poses still move. The report shows actual canvas dimensions, total draws, camera triangles and shadow triangles per frame. Batching can reduce draw calls while leaving the second pass just as expensive in triangles. Compare against a separate run without `--shadows` to isolate its cost.

## Compare independent poses and shared poses

```sh
bun run bench compare --batch --base /path/to/reference.tgz --count 4520 --seconds 10 --pairs 3 --check
bun run bench compare --batch --shared-poses 64 --count 4520 --seconds 10 --pairs 2 --check
```

The first command measures a different pose for each actor. The second gives both sides the same 64 repeating phases. Its reference evaluates the animation for each actor. The candidate computes those 64 poses once per frame and [reuses each pose](../packages/puppet/README.md#reuse-a-pose-at-different-placements) at different placements. The camera, triangle checks, per-actor motion checks and matched images stay the same. Keep these workloads separate when reporting speed. For `crowd --batch`, `--shared-poses` also enables reuse. The number must be positive and smaller than the actor count. The default stays independent.

## Compare animation level of detail

```sh
bun run bench compare --batch --lod-fps 15 --count 4520 --pairs 3 --seconds 10 --check
```

Both runs place one quarter of the actors five units in front of the camera and the rest eleven units away. The orthographic camera keeps the grid and screen coverage identical. The reference evaluates all poses every frame. The candidate uses [animation level of detail](../packages/puppet/README.md#animation-level-of-detail) beyond eight units. Only the distant actors can hold a pose between updates. Every actor keeps an independent phase.

The three comparison pictures check exact seeks. During live playback the runner verifies that held face transforms stay fixed, the front row keeps moving and distant poses refresh on schedule. The report gives the fraction of all actor updates skipped. Lower animation frequency can make distant motion appear stepped. Compare this workload separately from full-detail capacity.

Use `--lod-fps` from 1 to 30 with `compare --batch` or `crowd --batch` and at least two actors. Leave out `--shared-poses`. For the phone test page use `?phone=1&mode=crowd&path=batch&count=64&lodFps=15&lod=1` and change `lod=1` to `lod=0` for the full-rate control.

## Check a tenfold load in about six minutes

```sh
bun run bench target --count 384 --base /path/to/reference.tgz --check
```

Choose an ordinary count from the last run on this machine. The example tries 384 ordinary actors for 180 seconds, then 3,840 batched actors for 180 seconds. Omit `--base` to use the same archive for both. Both paths use the same seed, model, camera rules and budget. The runner checks matching poses with up to 16 actors first. The total includes ten seconds of warm-up, plus build and startup time. `--count` accepts 1 to 819 and `--seconds` accepts multiples of five from ten. A miss on either load fails `--check`. Read `target.json` and `report.md` for both results. A pass at fixed counts cannot establish the capacity ratio.

## Find the capacity boundary

```sh
bun run bench crowd --count 64 --seconds 30 --check
bun run bench crowd --batch --count 64 --seconds 30 --check
bun run bench capacity --max 1024 --seconds 10 --memory-mib 128
bun run bench capacity --max 8192 --seconds 10 --memory-mib 128 --check
```

Use `crowd` to retest a single count in the current archive. For `capacity`, both paths start at one visible puppet. The sweep tries eight actors, doubles up to the limit and refines the first failing interval. A budget miss narrows the search. The memory ceiling applies to collected JS heap plus backing storage. The same 1 MiB growth budget applies separately to each. Keep the ceiling fixed across both paths. Five-second probes omit the ten-second check. Choose longer probes for less noise.

Capacity sweeps are exploratory. Each path tries a count at most once. The default probe lasts ten seconds. A ceiling hit produces a bound and no ratio. Short results always have `confirmed: false`. The old `--confirm` protocol exceeds the time budget and is disabled. Use `target` for a repeatable check at fixed counts. Report the measured counts and durations alongside the frame and memory results.

For `capacity` and `target`, a pair of adjacent five-second samples below 55 FPS makes a pass impossible. The runner reports the measured duration and stops that attempt immediately. A temporary drop in the running average or a high early share of slow frames can recover, so neither ends an attempt early. Every passing run lasts the full requested duration. Standalone `crowd`, `compare` and `rig` measurements keep running for diagnostics.

## Test repeated use

```sh
bun run bench lifecycle --cycles 100
bun run soak --check --cycles 100 editor
bun run bench rig --seconds 180 --check
bun run soak --seconds 120 --check studio flock chomp
```

Lifecycle checks keep one renderer alive. After three warm-ups the SDK replaces two painted actors, their bindings and the meadow. It checks that one actor still animates after the other is released, and that shared paint survives until its final user is removed. The editor checks the actual controls and carving worker. It exercises polished paint during warm-up and every tenth cycle, then checks weak references to replaced coat geometry and carved caps after collection. A live replacement fails even when total heap growth is small. Both compare idle states every ten cycles and at the end. Uninterrupted runs collect garbage only before and after playback. Compare early and late windows to see whether duration changes frame pacing.

## Test a physical phone

```sh
bun run bench phone
```

Serve only the printed `candidate/dist` directory on a trusted test server. Append `?phone=1&mode=rig&count=8` for IK, or `?phone=1&mode=crowd&path=batch&count=64` for the crowd. Replace `batch` with `ordinary` for a matched control. On each phone record model, OS, browser, refresh rate, power mode and temperature conditions. Play for up to 15 minutes total. Background and resume once, tap Pause and Resume, then Export. Playback stops at the limit and export remains available. Check for a single moving loop after each resume and compare the first and final five minutes. The file separates pause events from playback and marks unavailable memory counters as null. Record native memory readings separately if available. Repeat the session with an exported Chomp game and check input and retry behavior. Keep browser emulation and physical results separate.

Add `&device=phone-A` to identify a test phone without a serial number. The export records the SDK and consumer build hashes, Three.js version, display density, user agent, timestamps, pose counts and frame intervals. The device label is self-reported. Record hardware and operating system separately.

```sh
bun run bench phone-report /path/to/puppet-crowd.json
```

This local command recalculates active FPS, p95, stutter counts and the first and last minute of playback when at least two minutes are available. It excludes deliberate pauses. A lost context or frozen scene returns a nonzero exit code. Browser heap estimates, where available, are sampled without forced collection. Native process memory, GPU bytes and collected heap stay unavailable. `mobile-test` saves separate Chromium and WebKit exports labelled `emulated` in the run directory. They exercise the controls and simulated background transitions only.
