# Naiveit performance plan

The first measurements below came from the local `perf/soak` candidate based on `b7198e6`, before the round-earth update in #28. See the [benchmark guide](performance.md) for the implemented checks, usage and limits. Each benchmark now has a 15-minute total limit. The capacity target and physical phone checks require separate evidence.

## What success means

Keep motion smooth over a full play session, release resources when a creator replaces a puppet, and let a Three.js developer use the same optimizations outside this repository.

**Proposed 10× goal** — sustain ten times as many independently animated, visible rigid puppets on the same device at the same quality and frame budget. Report the result for each device and workload. Track single-puppet responsiveness, IK throughput and game performance separately. A reduction in draw calls alone cannot establish the capacity gain.

## Initial application measurements

The baseline ran for 90 seconds per scene and the candidate for 180 seconds after warm-up. Chromium 145 used Metal on an Apple M4 with a 390 × 844 touch viewport at 2× density. These are desktop measurements. Timings use rendered frames. Memory columns use MiB after garbage collection.

| Workload | Mean FPS | Slowest 10 s FPS | Baseline → candidate JS heap | Candidate heap change during run | Candidate backing storage | Peak draws before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 67 sheep | 60.0 | 59.9 | 46.47 → 5.92 | −0.04 | 23.70 | 1,881 → 81 |
| Studio, 50 replays | 60.0 | 59.9 | 18.78 → 6.94 | +0.41 | 30.56 | 204 → 204 |
| Chomp 3D, 11 wins | 59.7 | 59.1 | 3.68 → 3.63 | +0.03 | 0.66 | 2 → 2 |

All three had a 16.7 ms p95 frame interval. The flock's mean browser task time fell from 2.50 to 1.45 ms per frame. Backing storage barely changed. Studio retained the most backing storage and showed the largest heap increase. Investigate repeated replacement and teardown there first. Three minutes cannot establish a slow leak or rule one out.

The flock changed both rendering and SDK source, Chomp warm-up changed, and the original FPS calculation used a different clock denominator. Repeat with one harness before attributing gains to a single change. The flock has small shading differences to review.

## Packed SDK measurements

On the same Apple M4, the packed consumer rendered 64 independently posed bipeds at 780 × 1688. Three alternating pairs ran for ten seconds each after five seconds of warm-up. The table gives medians for the original SDK at `b7198e6` and the local candidate with [rigid batching](../packages/puppet/README.md#draw-a-rigid-crowd). Both submitted the same number of triangles. At three matching poses, no pixel differed by more than 15 levels in any RGB channel.

| Metric | Original | Batched |
| --- | ---: | ---: |
| FPS | 59.97 | 59.98 |
| Draws per frame | 1,664 | 4 |
| Browser task time per frame | 4.08 ms | 1.07 ms |
| Collected JS heap | 8.05 MiB | 3.31 MiB |
| Backing storage | 0.59 MiB | 0.70 MiB |

Two additional runs on the same candidate tested different loads over 180 seconds. The ordinary path at 452 puppets averaged 55.85 FPS and missed the budget with 748 of 10,053 intervals over 25 ms. The batched path at 4,520 puppets averaged 60.01 FPS with zero of 10,802 intervals over 25 ms. Browser task time reached 16.48 ms per frame at that load. The scene uses scripted poses. IK and actual game logic have separate tests. The [quick load check](performance.md#check-a-tenfold-load-in-about-six-minutes) can repeat a tenfold load comparison within the limit. Maximum sustained capacity remains unverified.

After 100 replacement cycles the SDK gained 0.41 MiB of collected JS heap and the Studio editor gained 0.84 MiB. Both met the 1 MiB budget. The editor triggered a rising heap warning. Continue tracking it across longer runs. These figures exclude GPU and whole-process memory.

## Follow-up on pose cost and retention

At 4,520 independently animated puppets, three alternating ten-second pairs compared the previous local batched SDK and the new matrix update path. On the same Apple M4, median pose cost fell from 17.91 to 10.00 ms per frame. The old build missed the pacing budget in three trials. The new build passed all three with zero intervals over 25 ms in 1,802 frames.

A different test repeated 64 exact poses across the same 4,520 placements. In two paired trials on the new build, computing each phase once reduced median pose cost from 9.88 to 3.68 ms. Collected heap rose from 3.80 to 4.14 MiB. Keep independent motion for characters whose poses differ. Both comparisons preserved the triangle count and passed three matched image checks.

A paint cache held disposed geometry after non-classic finishes were applied. In an isolated test with a live painter, the number of retained geometry clones after 100 replacements went from 100 to zero with weak keys. A separate Studio run collected all 2,600 tracked references over 100 cycles. Heap growth of 0.81 MiB still triggered a trend warning. In a diagnostic run using the previous classic-only sequence, browser code accounted for most of the heap increase. Continue checking both object lifetime and overall growth.

## Optional animation level of detail

Three alternating ten-second pairs on the Apple M4 compared 4,520 independent actors at full rate with the [distant actors at 15 Hz](performance.md#compare-animation-level-of-detail). Both paths rendered 19,743,360 triangles in four draws and averaged about 60 FPS. Neither had an interval over 25 ms in 1,801 frames per path.

| Median per run | Full rate | Animation LOD |
| --- | ---: | ---: |
| Pose work per frame | 9.78 ms | 4.94 ms |
| Browser work per frame | 10.26 ms | 5.44 ms |
| Collected JS heap | 3.86 MiB | 3.92 MiB |
| Backing storage | 7.78 MiB | 8.58 MiB |

The distant three quarters of this grid stayed in place. They reused their previous transforms for three of every four frames on average. Full-rate updates on the front quarter brought the overall reuse rate to 56.25%. Moving a root forces a new pose, so a running crowd may save less. The [README trace](../README.md#performance-benchmark) used full-rate animation before this option was added.

## Delivery order

### 1. Establish a reproducible SDK benchmark

Extend [the soak runner](../scripts/soak.ts) with an independent Three.js consumer built from the SDK archive, following [the external install test](../tests/puppet-package.e2e.mjs). Run the same consumer against archives built from the base and candidate. Check module resolution outside the workspace. Keep the three existing application workloads.

- Record archive and asset hashes, source revision and patch identity, seed, build mode, browser, GPU, resolution, refresh rate, warm-up and actual elapsed time. Use the same inputs on both sides. Alternate run order and retain all three paired trials.
- Capture cold load to first playable frame separately. During playback report p50, p95 and p99 intervals, worst ten seconds, slow frames, time in pose and IK, draw calls, triangles, JS heap, backing storage, DOM nodes and WebGL resource counts. Report unavailable metrics as unavailable. Keep detailed profiling in separate diagnostic runs.
- Require visible progress through scripted poses, game rounds and cues. Detect frozen animation even if the renderer submits identical frames. Preserve the first failure and its surrounding samples. Generate the comparison from saved data.

**Exit** — a clean checkout reproduces a paired report. Inject a frozen pose, a ten-second slowdown and a retained allocation to confirm each check fails independently.

### 2. Test endurance and resource ownership

Run uninterrupted playback and repeated teardown as separate tests. In the latter, keep the same page, renderer and WebGL context alive. Run 100 cycles of mounting two painted actors, changing build and outfit, replacing the meadow, playing an effect, resetting and disposing. Remove one actor first and verify the survivor's paint, sockets and motion. Include a Studio editor open/close cycle separately.

Track what [body bindings](../packages/puppet/src/build.ts), [paint](../packages/puppet/src/paint.ts), [skin](../packages/puppet/src/skin.ts), effects and [subtree cleanup](../packages/puppet/src/dispose.ts) own. Check listeners, workers and animation callbacks as well as geometry. Keep borrowed materials, textures and host resources live. Fix confirmed retention at its owner.

**Exit** — after warming the same assets, compare equivalent idle states every ten cycles. Require no accumulating owned resources, no stale callbacks, and at most 1 MiB growth each in collected JS heap and backing storage over the run on the reference machine. Investigate a persistent upward trend even below that threshold. Collect garbage only at the endpoints of uninterrupted playback.

### 3. Measure capacity and move proven rendering gains into the SDK

Use the same packed consumer to compare ordinary independent rigs with an opt-in batched path. Measure 1, 8, 16, 32, 64, 128 and successively doubled counts until the first failure. Refine the boundary between the highest pass and first failure. Keep every actor visible on a fixed grid for each matched pair, with identical assets, camera, lighting, shadows, resolution and distinct motion phases. Validate actor counts and poses. Disable adaptive quality and frame skipping.

Limit each benchmark to 15 minutes including startup and warm-up. Use fixed loads to test a tenfold difference in about six minutes. Keep capacity sweeps exploratory, preserve every failed attempt and report the measured duration. When a probe reaches the configured ceiling, report a bound. Apply the same predeclared memory ceiling to both paths.

Start with [the flock implementation](../examples/zero-to-sheep/src/sheep.js). Batch compatible rigid parts by geometry, material and render state. Preserve independent transforms, visibility, attachments and shadows. Keep ordinary rendering for unsupported materials, skinned parts and editable actors. Test a second model with different proportions before exposing a public helper. Dispose instance buffers without destroying borrowed assets.

**Exit** — reproduce the gain in the independent consumer and a second scene. Compare matched frames, contacts, random seeks and reset behavior. Keep 67 sheep at or below 130 peak draws. Publish the measured capacity ratio even if it misses the target.

### 4. Optimize the next measured bottleneck

| Evidence | Next experiment | Correctness check |
| --- | --- | --- |
| Pose or IK dominates | Benchmark [two-bone, chain and spring solvers](../packages/puppet/src/ik.ts) with moving targets and multiple rigs. Profile repeated world-matrix updates and allocations before changing them. | Preserve reach flags, joint limits, link lengths, blend results, spring reset and independently retained return values. |
| Buffer memory dominates | Attribute bytes to grass, meshes, textures and copies. Test reuse across Studio swaps and measure peak construction memory. | Preserve seeded terrain, winding, paint and teardown. Track backing bytes separately from JS heap. |
| Rasterization dominates on phones | Test explicitly selected live quality presets for pixel density, shadows and grass. Report each preset separately. | Preserve game rules, hit areas, pose timing, full-quality film and critique output. |
| Chomp stalls on retry | Separate play, pause, retry and imported-asset timings in a fresh game export. Trace input through the next rendered response. | Hold the rules clock, warning cadence and dodge outcomes fixed. Test both win and loss. |

**Exit** — retain a change only when paired runs show improvement beyond measured run-to-run variation, with no new visual or gameplay regression.

### 5. Make regression checks routine

| When | Proposed check | Decision |
| --- | --- | --- |
| Each relevant change | Local functional run, budget-check fixtures, copy parity, packed consumer and deterministic render counts | Investigate broken behavior and resource leaks before comparing timings. |
| Before accepting a new baseline | Run the [local benchmark skill](../.agents/skills/naiveit-benchmark/SKILL.md) on the same GPU with five-second samples, teardown cycles and the last accepted build | Keep raw results and flag regressions. Repeat a failure on the same hardware before updating a baseline. |
| SDK release candidate | Physical iPhone Safari and mid-range Android Chrome, up to 15 minutes per session on the same scene and a real game, plus pause, resume and repeated swaps | Record model, OS, power conditions, first and last five minutes, stutters and memory warnings. Separate phone results from desktop emulation. |

Use the current 60 Hz budgets for the three reference scenes. Require at least 55 FPS overall and in each adjacent pair of five-second windows, p95 at most 20 ms, at most 1% of frames above 25 ms, and stable WebGL resources. Keep the current 16 MiB collected JS heap cap for these scenes. Calibrate absolute memory budgets separately for larger crowds and phones.

The current runner uses Chromium's debugging protocol. For phones, build a test-only page that measures rendered frames, game progress and resource counts locally and exports a results file. Mark background and resume events separately so a deliberate pause does not count as a slow frame. Check that resuming starts exactly one loop. Record native process footprint and GPU memory where tooling exposes them. Never infer either from JS heap.

Keep all benchmarks local and out of GitHub Actions. The [develop smoke workflow](../.github/workflows/develop.yml) checks starter creation. Keep benchmarks and reporting outside the shipped runtime. Follow [ADR 002](adr/002-puppet-sdk.md) and the [SDK specification](specs/puppet-sdk.md). Sync editable copies through [the existing manifest](../packages/puppet/sync.ts), verify external installation, and preserve the host's renderer and clock. Existing exported games remain independent copies.

## Routine checks

From the checkout root with Chromium installed, run the existing three workloads sequentially. Each workload plays for two minutes after warm-up.

```sh
bun run soak --seconds 120 --check studio flock chomp
```

Save the [five-second reports](advanced.md#measure-sustained-playback) before changing the runner. A short capacity probe is exploratory. Report fixed-load results separately from any claim about sustained maximum capacity.
