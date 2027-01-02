# Advanced

[README](../README.md) · [Words we use](glossary.md) · [All commands](commands.md) · [All guides](README.md)

This page holds everything beyond your first puppet. Each section stands on its own, so read only the one you need.

- [Extra tools](#extra-tools)
- [Other ways to run naiveit](#other-ways-to-run-naiveit)
- [Install the CLI globally](#install-the-cli-globally)
- [Starter games](#starter-games)
- [Characters in depth](#characters-in-depth)
- [Working with an AI helper](#working-with-an-ai-helper)
- [Build your own app](#build-your-own-app)
- [Story examples](#story-examples)
- [Build the arcade](#build-the-arcade)
- [Test and export](#test-and-export)
- [Work on Naiveit itself](#work-on-naiveit-itself)

## Extra tools

The [README](../README.md#what-you-need) lists what every puppet needs. These are only for the parts of this page that name them.

| Tool | Needed for |
| --- | --- |
| Playwright browsers (`naiveit browsers` or `bunx playwright install chromium`) | [Test and export](#test-and-export) |
| [FFmpeg](https://ffmpeg.org/download.html) | 1080 × 1920 MP4 exports |
| [uv](https://docs.astral.sh/uv/) and Python 3 | [Build the arcade](#build-the-arcade) |

## Other ways to run naiveit

The [one-command setup](../README.md#install) installs the CLI inside your new puppet folder. There, replace `naiveit` in any command with `npm run naiveit --`. For example, `npm run naiveit -- dev --lan` shares the preview on your Wi-Fi.

### Install the CLI globally

To run `naiveit` from any directory, install [Bun](https://bun.sh/docs/installation) 1.4.4 or later alongside [Git and Node.js](../README.md#what-you-need). If you already have the repository, start with `bun install --frozen-lockfile` in its root.

```sh
git clone https://github.com/0xroylee/naiveit.git
cd naiveit
bun install --frozen-lockfile
bun run pack:cli && bun add -g ./naiveit-0.2.0.tgz
naiveit --help
```

Make sure Bun's global bin directory (`~/.bun/bin`) is on your `PATH`. To try a puppet, run `cd ..`, then `naiveit character create mypuppet`, `cd mypuppet` and `naiveit dev --lan`.

To use a checkout directly, choose one of these options.

- run `export PATH="$PWD/bin:$PATH"` from the toolkit root, for one interactive shell only
- call `/path/to/naiveit/bin/naiveit` directly
- run `bun run naiveit -- <command>` from the repository root

`export PATH` does not carry over to new terminals or to an AI helper's next command. See [troubleshooting](../examples/README.md#if-the-terminal-cannot-find-naiveit).

Under the hood, Naiveit is a Bun toolkit. It scaffolds standalone Three.js projects, previews them on a phone over LAN with a QR code, checks framing and touch controls with Playwright, and ships agent skills for Codex and Claude Code.

## Starter games

`naiveit create` copies a whole playable game into a new, empty folder. Run it from the toolkit root after [installing the CLI](#install-the-cli-globally).

| Game | Command |
| --- | --- |
| *The Handoff* (default) | `naiveit create ../handoff` |
| *The Flair Booth* | `naiveit create ../flair --scene flair` |
| *Chomp!* on Canvas | `naiveit create ../chomp --2d` |
| *Chomp!* in Three.js | `naiveit create ../chomp --3d` |

Pick a scene or a Chomp! mode, not both.

### The Handoff

*The Handoff* is a silent, playable puppet show. [Sculta](../examples/skit/art/clerk.sculta) carves the clerk from tapered sections. [Three.js](../examples/skit/src/stage.ts) turns his wrist and lines his grip up with the cup. A spill swaps the dry tie for a stained one at the same pivot.

```sh
naiveit create ../handoff &&
  cd ../handoff &&
  naiveit dev --lan
```

Scan the terminal QR code on the same Wi-Fi. Tap **Start**, watch the clerk's eyes, and tap **Pass the cup** after his shoulder drops. An early pass spills tea on his tie. Either ending offers a clean 1080 × 1920 still.

Try **Remix** after either ending. Change only the eye cue and pass the cup at the same moment.

| Eye cue | Eyes move | Pass at 1.75 s |
| --- | --- | --- |
| Original | 1.10 s | He takes the cup. |
| Late | 1.35 s | He wears the tea. |

**Copy link** gives a friend the same timing and tie color with a fresh choice. **Copy recipe** gives you [editable settings](../examples/skit/README.md#remix-a-round) such as `{"v":1,"tie":"indigo","cue":"late"}`.

Challenge links work while the preview runs and the friend can reach it. Anyone who can reach the preview port can play. Reload after script edits. Restart the preview after editing a `.sculta` model. Press **Ctrl+C** to stop sharing. Use `naiveit dev` without `--lan` to keep the preview on this computer.

### The Flair Booth

```sh
naiveit create ../flair --scene flair
cd ../flair
naiveit dev
```

Tap **Start**, then **Serve** before the bartender drops his shoulder. Watch where the shaker lid lands. Replay and wait for the drop to get your drink. Serve early with a late cue and the olive becomes a monocle. With a cherry, he gets a red nose. After either ending, **Save still** downloads a 1080 × 1920 PNG. **Remix** changes the vest, garnish or timing and copies the challenge link or recipe JSON.

In the Flair project, run `bun scripts/context.mjs acting.remix` for the timing and costume files or `bun scripts/context.mjs capture.share` for sharing. See the [Flair Booth guide](../examples/flair/README.md).

### Chomp!

The classic chase game. [Watch Chomp!](chomp.mp4) or [try the 3D bee](../examples/README.md#try-the-3d-bee).

## Characters in depth

### Bases, cast and parts

`naiveit character create <name>` starts from the `courier` body. Add `--base clerk` or `--base attendant` (the night station uniform) for another start. Run `naiveit cast list` to see the existing actors and `naiveit parts list` for the adjustable parts.

Inside the new folder, `naiveit character sheet <name>` saves the picture from several sides. The [character studio](../examples/studio/README.md#build-a-character) has proportion controls, interchangeable accessories and a [cast comparison](art-direction.md).

### The bartender, toss and mishap

Run `naiveit character create barman --base attendant` and enter `barman`. Set `"head": "bartender-face"` and `"cap": true` in `src/recipe.json`. Run `naiveit character check barman` and `naiveit character sheet barman`, then `naiveit dev`. Scrub **Toss** to see the carved hands launch, catch and present the parcel. Try **Mishap** for the fumbled catch. The [head adapter](../packages/stage/src/head.ts) follows the original gaze and gives the moustache its own bounce.

Export either 3.6-second take from that folder with `naiveit film --take toss --out .scratch/toss.mp4` or `naiveit film --take mishap --out .scratch/mishap.mp4`.

### Carve a cap in the browser

Run `naiveit character create postie --base courier`, then `cd postie` and `naiveit dev`. Open **Carve**, adjust the brim and crown, then press **Bow**. Download the cap as GLB or save the editable Sculta file. The compiler loads only when you open the editor. See [Studio](../examples/studio/README.md#carve-a-cap) for saving changes.

## Working with an AI helper

### Prompts

If the repository is already open in Codex or Claude Code, skip `naiveit init` and describe the puppet directly:

```text
Use Naiveit to make a sleepy baker with a floury apron.
Show me the character from several angles before adding animation.
```

With no design in mind, a shorter prompt works:

```text
Help me design a character with Naiveit.
```

The helper asks for missing details before modeling, such as "Who should I make?" or "What should stand out about them?" A role and one distinctive trait are usually enough.

Use `$naiveit` in Codex or `/naiveit` in Claude Code. These prompts work one at a time in the same conversation:

```text
$naiveit Make Edwin, a tall, serious station attendant with narrow shoulders.
Show me a contact sheet and wait for my feedback.
```

```text
Keep Edwin's face and uniform. Make his arms slightly longer and check his cuffs.
```

```text
Animate Edwin looking down at his shoes, then making a very formal bow.
Open the browser preview so I can watch it.
```

### Skills

`naiveit create` and `naiveit character create` install [naiveit](../skills/naiveit/SKILL.md), [web-game-lab](../skills/web-game-lab/SKILL.md) and [character-direction](../skills/character-direction/SKILL.md) in both `.agents/skills/` and `.claude/skills/`. Run `naiveit init` in an existing project to add them. With the Skills CLI, run `npx skills add /absolute/path/to/naiveit` in a separate project and pick the skills you need. If a shortcut is missing, ask the helper to read `skills/naiveit/SKILL.md` from the toolkit checkout.

The [character skill](../skills/naiveit/SKILL.md) guides the helper through an editable Studio project, a contact sheet and a local preview. The helper can edit Sculta models and TypeScript to add details and gestures. The [one-command setup](../README.md#install) includes the CLI and skills. For a separate checkout, install `naiveit` globally or give the helper the absolute path `/path/to/naiveit/bin/naiveit`.

To change a skit, stop the preview and stay in its folder. Start `codex` or `claude` there and begin with `$web-game-lab` in Codex or `/web-game-lab` in Claude Code:

> Try the challenge #v1.indigo.late. Keep the same cup and grip. Show me the eye cue and both endings at both phone widths.

Before modeling, use `$character-direction` in Codex or `/character-direction` in Claude Code. The skit keeps editable character and cup models in `art/`, joint and grip definitions in `src/stage.ts`, and timing in `src/script.ts`.

Web Game Lab needs no service account.

## Build your own app

For an independent Three.js app, build the [puppet SDK](../packages/puppet/README.md) with `bun run pack:puppet`. It includes rigid joints, paint, sockets, motion helpers and optional browser carving.

The editable hand and motion helpers also ship as `@naiveit/stage/hands` and `@naiveit/stage/choreo` in this workspace.

- Bind [glove and sleeve](../packages/stage/src/hands.ts) once. Each sculpt needs a named wrist socket such as `CloseHandSocket`. Put `CloseHandTarget` where the palm meets the prop. The solver works back from that contact to the cuff.
- Sample [choreography](../packages/stage/src/choreo.ts) at the requested time. Pass reusable outputs to `sampleKeys`, `parabolicFlight` and `localPoint`. Use `aimStream` for the pour and `handoffSpace` to ease the loose lid into the moving head's coordinates. Drive `recoil` from milliseconds since impact so scrubbing repeats the same bounce.

## Story examples

Each example is a copyable Three.js project:

- [The Last Elevator](../examples/elevator/README.md) directs five carved characters through a 36-second ride with two decisions and three endings.
- [The Handoff](../examples/skit/README.md) is the default carved folk-art skit.
- [The Last Word](../examples/studio/README.md) opens Ken's character studio. Inspect the skeleton, change proportions and light, then play the six-second story.
- [The Flair Booth](../examples/flair/README.md) uses sculpted hand poses for a high pour, an overhead pass and two endings.

## Build the arcade

The arcade is one static site with four scenes. Run this from the repository root after `bun install --frozen-lockfile`. You need Python 3 for the local server. Visitors only need a browser.

```sh
(
  set -e
  for scene in skit studio elevator flair; do
    (cd "examples/$scene" && bun install --no-save && bun run build)
  done
  bun scripts/site.ts
  python3 -m http.server --bind 127.0.0.1 --directory dist 8000
)
```

Open [The Handoff](http://127.0.0.1:8000/skit/) or [the late cue with an indigo tie](http://127.0.0.1:8000/skit/#v1.indigo.late) on this computer. **Remix** links to Studio and the other stories in the arcade. A standalone skit works on its own.

Open **Remix → The Flair Booth** or go straight to [the bar](http://127.0.0.1:8000/flair/). Try [a late cue with the burgundy vest and olive](http://127.0.0.1:8000/flair/#v1.burgundy.olive.late).

## Test and export

Run these inside a `naiveit` game folder. Install the Playwright browsers once.

```sh
naiveit browsers
naiveit check
naiveit playtest
naiveit critique
```

`check` tests the rig, grip and reset. `playtest` builds the skit, replays both endings, and saves screenshots and `result.json` under `.scratch/playtest/<run>/`. `critique` checks framing and control overlap. Check the feel on a real phone separately.

Run `naiveit build` for a static export in `dist/` and serve that folder over HTTP. With FFmpeg installed, run `naiveit film --take handoff --out handoff.mp4` to export the successful ending at 1080 × 1920. Use `--take spill` for the early pass.

<a name="development"></a>

## Work on Naiveit itself

Use `develop` for testing. Relevant pushes run `bun run test:develop`, which creates a fresh skit, checks the rig and attempts to overwrite an edited file. Site changes run the interaction and design checks. Later pushes cancel stale development runs. Only `main` deploys Pages. The site reuses a tested build only on an exact input match.

Add end-to-end coverage for user workflows and focused checks for real edge cases. Avoid duplicating a working check or asserting implementation details.

After `bun install --frozen-lockfile`, run these from the repository root with Playwright browsers installed and an active network interface.

```sh
bun run check
bun run test:e2e
```

The first command checks formatting, lint, types, the Chomp build and unit tests. The second exercises the skit, Chomp and QR previews. Run `bun run verify` to include separate CLI and SDK installation tests. See the [workspace guide](../examples/README.md#toolkit-development).

After [building the arcade](#build-the-arcade), run `bun test --timeout 180000 ./tests/site.e2e.mjs` to check the assembled site and compare the cast.

Instructions for AI helpers working on the toolkit: [toolkit instructions](../AGENTS.md) · [feature map](feature-map.md) · [component boundaries](components.md) · [game instructions](../packages/game/AGENTS.md) · [agent skill](../skills/web-game-lab/SKILL.md) · [architecture](architecture.md)

### Measure sustained playback

For SDK archives, actor capacity and device testing, see [Benchmark the packed SDK](performance.md). Run from the checkout root with the Playwright Chromium browser installed. The default run builds all three projects, then measures each for two minutes after warm-up. The 15-minute command limit includes setup and warm-up across all projects. Select a single project for longer playback.

```sh
bun run soak --check
bun run soak --seconds 600 --check chomp
bun run soak --cycles 100 --check editor
```

| Project | What runs continuously | Warm-up |
| --- | --- | --- |
| `chomp` | A fresh Chomp 3D export. Touch input dodges each strike and starts the next round. | 16 s |
| `studio` | Watch replays Mishap with the courier at full build, impact on and Meadow selected. | 5 s |
| `flock` | Zero to sheeeeep loops with all 67 sheep and the 1080 × 1920 canvas. | 31 s |

The separate `editor` workload exercises Build, an outfit swap, cap carving, reset and motion on one page. It warms up three times, then checks collected memory, WebGL resources, listeners, workers and outstanding animation callbacks every ten cycles and at the end. A consistent rise over the last five checkpoints produces a warning. Use `--functional` on shared machines to enforce progress and resource checks while keeping frame times informational.

Each project writes a JSON Lines file under `.scratch/soak/<run>/`. Compare runs on the same hardware with the same renderer. The first row identifies the GPU and the drawing buffer. A 390 × 844 touch viewport at device scale 2 emulates a phone on the host. Test on a physical phone separately.

- Every five seconds the runner reports rendered frames per second, frame intervals in milliseconds, draw calls, JS heap and backing storage in bytes, DOM nodes and WebGL resources. It counts one frame per refresh when the Three.js frame counter advances. The runner also probes actor transforms and checks for repeated game, film and replay cues. A frozen scene fails even if the browser keeps scheduling callbacks. Loss, retry, pause and resume checks run after Chomp playback.
- Read the last row for the full run. The 95th percentile frame interval shows how long 95% of frames took or less. Browser task time per frame includes input and measurement overhead. It excludes GPU execution time.
- Garbage collection runs after warm-up and at the end. Compare those two readings for retained memory. Intermediate heap readings can rise until collection. Backing storage includes array buffers. Neither measure covers the whole process or GPU memory.
- `--check` fails below 55 FPS across the full run or any two adjacent five-second samples, above 20 ms at the 95th percentile or when more than 1% of frames exceed 25 ms. It also checks a 16 MiB post-collection JS heap budget, growth of at most 1 MiB each in JS heap and backing storage, at most 50 additional DOM nodes, stable WebGL resources and at most 130 draw calls per flock frame. These are local 60 Hz targets. Omit `--check` to report budget misses without failing the command.

## Release the CLI

[Release naiveit CLI](../.github/workflows/release.yml) publishes only the `naiveit` archive. The workspace root and `@naiveit/cli` stay private. The SDK has its own [versioned GitHub release](https://github.com/0xroylee/naiveit/releases/tag/sdk-v0.1.2) and [installation instructions](../packages/puppet/README.md).

1. For the first publish, confirm the npm name is available and configure the repository's `NPM_TOKEN` Actions secret with temporary publish access for the package. Keep the token out of source control. Run **Release naiveit CLI** from **Actions** on `main` to publish the current version.
2. Once the package exists, [configure npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for GitHub Actions, owner `0xroylee`, repository `naiveit`, workflow `release.yml`, no environment. Allow direct `npm publish`. Remove the bootstrap secret and revoke the token when switching to OIDC.
3. For each subsequent release, increase the stable `major.minor.patch` version in `packages/cli/package.json` and merge to `main`. A dependency-only edit skips publication. A manual run also supports retrying an interrupted release.

The workflow tests a clean install, publishes the tested tarball with provenance and attaches it to a GitHub Release tagged `v<version>`. If npm already holds identical bytes, the job continues to the GitHub release. A different archive at the same version fails. Rerun the failed job on the original commit or bump the version for changed code.

For a local rehearsal, run `bun run test:packages` with Chromium and WebKit installed, then `npm publish --dry-run --access public ./naiveit-<version>.tgz` with the actual version.
