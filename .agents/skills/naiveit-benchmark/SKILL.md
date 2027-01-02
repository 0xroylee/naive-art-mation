---
name: naiveit-benchmark
description: Run or interpret local Naiveit puppet SDK benchmarks, game and film playback soaks, Studio replacement checks and phone exports. Use for performance regressions, crowd scaling, memory retention or explaining a saved run.
---

# Benchmark Naiveit locally

Work from the Naiveit repository root. Keep benchmarks off GitHub Actions, including self-hosted runners. For questions about an existing result, inspect the saved evidence first. The [benchmark guide](../../../docs/performance.md) lists commands and limits. The [measurement history](../../../docs/performance-plan.md) records earlier workloads and caveats.

## Choose the comparison

For a fresh checkout use the Bun version in `package.json`, run `bun install --frozen-lockfile` and install missing browsers with `bunx --no-install playwright install chromium webkit`. Run one workload at a time on an idle machine. Use the package scripts so the 15-minute limit covers setup, warm-up and all trials in each command.

- **Live game** — Follow the [CLI guide](../../../docs/performance.md#measure-a-running-game). Run `naiveit benchmark` on a real clock and `naiveit inspect` separately. Check startup, actual gameplay, results and restart. Compare reported backing dimensions and submitted geometry. Trace repeated failures to the SDK or CLI, add an owning regression test and verify another consumer.
- **Shadow cost** — Add `--shadows` to a crowd comparison to check both camera and shadow submissions. Confirm that any reduction preserves the intended actors, appearance and capture quality.
- **Batching** — Start with `bun run bench compare --count 64 --seconds 10 --pairs 3 --check`. This isolates ordinary versus batched rendering in one packed SDK. Use `bun run bench smoke` for a quick motion and teardown check.
- **SDK regression** — Run `bun run bench phone` in a separate reference checkout to produce `candidate.tgz`. In the candidate checkout append `--base /absolute/path/to/candidate.tgz --batch` to the comparison above for two batched builds. For moving IK targets use `--rig --count 8` in place of `--batch --count 64`. Without a reference archive, identical paths compare a build with itself.
- **Pose cost** — Add `--batch --lod-fps 15` or `--batch --shared-poses 4` to the single-build comparison. Run these separately. Distant stationary actors can hold poses between updates. Shared poses require repeated phases. Check live motion as well as exact seeks.
- **Playback** — Run `bun run soak --check --seconds 30 flock`, substituting `studio` or `chomp` as needed. Match the scene revision. The README flock curve predates the round-earth terrain. Use longer runs to investigate degradation.
- **Retention** — Run `bun run bench lifecycle --cycles 100` for the SDK or `bun run soak --check --cycles 100 editor` for Studio. Inspect surviving references, resource counts and post-collection trends separately. A small heap delta can hide retained paint geometry.
- **Capacity or phones** — Follow the guide for `capacity`, `target` or `phone-report`. Report sweep bounds and fixed loads separately. Neither a passing tenfold load nor fewer draws proves a tenfold increase in maximum capacity. Label desktop touch emulation explicitly. Only physical runs support phone claims.

When changing the harness itself, check the gates and rig parity locally before trusting new measurements.

```sh
bun test ./tests/benchmark.test.ts ./tests/soak*.test.ts ./tests/puppet-batch.test.ts ./tests/rig-copies.test.mjs
bun run bench smoke
bun run bench mobile-test
bun run soak --functional --seconds 30 --cycles 3 studio flock chomp editor
```

## Explain the result

1. Keep the directory printed after `Reports in`. Inspect `.scratch/bench/<run>/manifest.json`, pose checks when present, and trial JSONL files. Rebuild a comparison with `bun run bench report <run-directory>`. For playback use the final row and five-second windows in `.scratch/soak/<run>/<project>.jsonl`. Flag missing trials, failures or timeouts before drawing conclusions.
2. Confirm matching browser, GPU, resolution, seed, actor count and workload except for the intended change. Check motion, triangle counts and image differences before claiming a speedup. Preserve the first failure and repeat a suspected regression on the same host.
3. Report the command, revisions, hardware, duration, trial count and evidence path. Compare medians across alternating pairs and mention outliers. Include FPS, p95 frame interval and slow frames. At a refresh cap, compare draw calls and browser task or pose time per frame to reveal headroom. Browser task time excludes GPU execution. Collected JS heap excludes GPU and native memory.
4. End with the decision the evidence supports, the trade-off and what remains unverified. Keep independent motion, pose reuse and reduced animation rates separate.
