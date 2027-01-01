# Naive Art Mation

[![Naive Art Mation puppet theatre](site/public/banner.png)](https://0xroylee.github.io/naive-art-mation/)

[Play the live theatre](https://0xroylee.github.io/naive-art-mation/) · [See the interactive script](https://0xroylee.github.io/naive-art-mation/#script) · [Start with a prompt](#start-with-a-prompt)

A Bun toolkit and example collection for building small, touch-first portrait 3D puppet games for mobile web. Scaffold standalone Three.js projects, preview them on a phone over LAN with a QR code, verify framing and touch controls with Playwright, or direct changes with Codex and Claude Code.

**Watch the clerk's eyes. When do you pass the tea?**

[![A painted wooden clerk takes the cup on the left and wears the spilled tea on the right](examples/skit/booth.png)](#quick-start)

[Install](#install) · [Play on your phone](#quick-start) · [FREEZE portrait game](#freeze-portrait-game) · [Use with an agent](#use-with-an-agent) · [Build the arcade](#build-the-arcade) · [简体中文](README.zh-CN.md)

*The Handoff* is the default starter skit, a silent playable puppet show. [Sculta](examples/skit/art/clerk.sculta) (a text format for procedural 3D models) carves the clerk from tapered sections. [Three.js](examples/skit/src/stage.ts) turns his wrist and lines his grip up with the cup. A spill swaps the dry tie for a stained one at the same pivot.

Try **Remix** after either ending. Change only the eye cue and pass the cup at the same moment.

| Eye cue | Eyes move | Pass at 1.75 s |
| --- | --- | --- |
| Original | 1.10 s | He takes the cup. |
| Late | 1.35 s | He wears the tea. |

**Copy link** gives a friend the same timing and tie color with a fresh choice. **Copy recipe** gives you [editable settings](examples/skit/README.md#remix-a-round) such as `{"v":1,"tie":"indigo","cue":"late"}`.

## Choose a track

Use `naivemation` for both games. The default creates a carved skit. Use `naivemation portrait` for FREEZE. The shorter `nam` command remains available.

| Track | CLI | Best for | Art pipeline | Start |
| --- | --- | --- | --- | --- |
| **Web Game Lab** (default) | `naivemation` | Carved 3D puppet skits (like *The Handoff*) and 2D/3D *Chomp!* chase games, with phone QR previews and agent skills | `.sculta` procedural 3D models, GLB, SVG, PNG | [Quick start](#quick-start) |
| **FREEZE portrait engine** | `naivemation portrait` | Portrait 3D games built around rigged animationless puppets, timestamp cue sheets, a studio scrubber, and a 500 KB gzip budget | Blender + MPFB (MakeHuman) `.glb` rigs | [FREEZE portrait game](#freeze-portrait-game) |

<a name="run-from-this-checkout"></a>

## Install

### Requirements

- **Required:** [Bun](https://bun.sh/) 1.4.4+ and [Node.js](https://nodejs.org/) 22.18+ or 24 LTS (used by Vite and Playwright tooling).
- **Optional:** Playwright browsers (`naivemation browsers` or `bunx playwright install chromium`) for playtests, FFmpeg for 1080 × 1920 MP4 exports, [uv](https://docs.astral.sh/uv/) and Python 3 for [building the arcade](#build-the-arcade), and Blender 5.3 + MPFB 2.0.18 only if rebuilding FREEZE rigs.

### Clone and install dependencies

```sh
git clone https://github.com/0xroylee/naive-art-mation.git
cd naive-art-mation
bun install --frozen-lockfile
```

### Make `naivemation` available

Install `naivemation` globally so it works in new terminals and across stateless agent shells (Codex, Claude Code):

```sh
bun run pack:cli && bun add -g ./naivemation-0.2.0.tgz
naivemation --help
```

Make sure Bun's global bin directory (`~/.bun/bin`) is on your `PATH`. You should see the command list starting with `naivemation init` and `naivemation create`.

If you prefer not to install globally, you can either run `export PATH="$PWD/bin:$PATH"` in a single interactive shell, invoke `/path/to/naive-art-mation/bin/naivemation` directly, or run `bun run naivemation -- <command>` from the repository root. Note that `export PATH` does not persist across new terminals or separate agent shell calls. See [troubleshooting](examples/README.md#if-the-terminal-cannot-find-naivemation) for details.

For the **FREEZE portrait engine**, no `PATH` setup is needed. Run `bun run nam help` from the repository root.

## Quick start

After [installing](#install), create a new `handoff` project folder beside the toolkit. The destination must be empty.

```sh
naivemation create ../handoff &&
  cd ../handoff &&
  naivemation dev --lan
```

Scan the terminal QR code on the same Wi-Fi. Tap **Start**, watch the clerk's eyes, and tap **Pass the cup** after his shoulder drops. An early pass spills tea on his tie. Either ending offers a clean 1080 × 1920 still.

Challenge links from this preview work while the server is running and the recipient can reach it. Anyone who can reach the preview port can play. Reload after script edits and restart the preview after editing a `.sculta` model. Press **Ctrl+C** to stop sharing. Use `naivemation dev` for this computer only.

## FREEZE portrait game

FREEZE is a standalone portrait 3D game template where you hold to advance while the guard looks away and release as the screen dims.

From the repository root, try it directly or scaffold an independent copy:

```sh
# Preview FREEZE inside this checkout
bun run dev        # playable game
bun run studio     # cue scrubber (run in a second terminal)

# Or create your own standalone project
bun run naivemation portrait create ../my-game
cd ../my-game
bun run dev
```

Run `bun run verify` inside the game folder to check rigs, bundle budget, contrast, and Playwright touch journeys. See the [portrait guide](docs/portrait.md) for the Blender/MPFB cast workflow, mobile checks, and MP4 reel export.

## Carve in the browser

Run `naivemation character create postie --base courier`, then `cd postie` and `naivemation dev`. Open **Carve**, adjust the brim and crown, then press **Bow**. Download the cap as GLB or save the editable Sculta file. The compiler loads only when you open the editor. See [Studio](examples/studio/README.md#carve-a-cap) for saving changes.

For an independent Three.js app, build the [puppet SDK](packages/puppet/README.md) with `bun run pack:puppet`. It includes rigid joints, paint, sockets, motion helpers and optional browser carving.

## Start with a prompt

### Starting in an empty workspace

Give your agent access to the repository and paste this prompt to install the tools and start designing.

```text
Install https://github.com/0xroylee/naive-art-mation in this workspace.
Follow skills/naive-art-mation/SKILL.md in the checkout to set up the tools.
Then help me create my first character.
```

For setup only, leave out the last line. See [Install](#install) for prerequisites and manual setup.

### Already have the repository open?

Paste this into Codex or Claude Code. You can skip `naivemation init` in the checkout.

```text
Use Naive Art Mation to make a sleepy baker with a floury apron.
Show me the character from several angles before adding animation.
```

If you have no design in mind, try a shorter prompt.

```text
Help me design a character with Naive Art Mation.
```

The agent asks for missing details before modeling. It might ask "Who should I make?" or "What should stand out about them?" A role and one distinctive trait are usually enough. Say "surprise me" to let the agent choose.

## Create a character with an agent

Use `$naive-art-mation` in Codex or `/naive-art-mation` in Claude Code. Try these prompts one at a time in the same conversation.

**Create a figure**

```text
$naive-art-mation Make Edwin, a tall, serious station attendant with narrow shoulders.
Show me a contact sheet and wait for my feedback.
```

**Refine the design**

```text
Keep Edwin's face and uniform. Make his arms slightly longer and check his cuffs.
```

**Direct a gesture**

```text
Animate Edwin looking down at his shoes, then making a very formal bow.
Open the browser preview so I can watch it.
```

The [character skill](skills/naive-art-mation/SKILL.md) guides the agent through an editable Studio project, a contact sheet and a local preview. The agent can edit Sculta models and TypeScript to add custom details and gestures.

New projects include the skill. To add it to an existing workspace, run `naivemation init` there after installing the CLI. If a shortcut is unavailable, ask the agent to read `skills/naive-art-mation/SKILL.md` directly from the toolkit checkout.

## Use with an agent

`naivemation create` and `naivemation character create` install [naive-art-mation](skills/naive-art-mation/SKILL.md), [web-game-lab](skills/web-game-lab/SKILL.md) and [character-direction](skills/character-direction/SKILL.md) in both `.agents/skills/` and `.claude/skills/`. Run `naivemation init` in an existing project to add them. If you use the Skills CLI, run `npx skills add /absolute/path/to/naive-art-mation` in a separate project and select the skills you need.

Because agent tools run each command in a fresh shell, install `naivemation` globally during [Install](#install) or tell your agent the absolute path `/path/to/naive-art-mation/bin/naivemation`. The skills contain instructions and require the local CLI.

Stop the preview and stay in `handoff`. Start `codex` or `claude` in that directory. Prefix your request with `$web-game-lab` in Codex or `/web-game-lab` in Claude Code.

> Try the challenge #v1.indigo.late. Keep the same cup and grip. Show me the eye cue and both endings at both phone widths.

Before modeling, use `$character-direction` in Codex or `/character-direction` in Claude Code. The skit includes editable character and cup models in `art/`, joint and grip definitions in `src/stage.ts`, and timing in `src/script.ts`.

For agent work on a **FREEZE (`nam`)** game, point your agent at [AGENTS.md](AGENTS.md) and the [portrait guide](docs/portrait.md).

Web Game Lab needs no service account. Your agent's usual usage limits and charges apply.

## Test and export

Run these inside a `naivemation` game folder. Install the Playwright browsers once.

```sh
naivemation browsers
naivemation check
naivemation playtest
naivemation critique
```

`check` tests the rig, grip, and reset. `playtest` builds the skit, replays both endings, and saves screenshots and `result.json` under `.scratch/playtest/<run>/`. `critique` checks framing and control overlap. Check the feel on a real phone separately.

Run `naivemation build` for a static export in `dist/` and serve that folder over HTTP. With FFmpeg installed, run `naivemation film --take handoff --out handoff.mp4` to export the successful ending at 1080 × 1920. Use `--take spill` for the early pass.

## Build a carved character

Run `naivemation cast list` to see the existing actors and `naivemation parts list` for adjustable parts. Try `naivemation character create postie --base courier`, open the new directory, and run `naivemation character sheet postie`. Use `--base attendant` for the night station uniform. The [character studio](examples/studio/README.md#build-a-character) includes proportion controls, interchangeable accessories, and a [cast comparison](docs/art-direction.md).

To try the bartender, run `naivemation character create barman --base attendant` and enter `barman`. Set `"head": "bartender-face"` and `"cap": true` in `src/recipe.json`. Run `naivemation character check barman` and `naivemation character sheet barman`, then `naivemation dev`. Scrub **Toss** to see the carved hands launch, catch and present the parcel. Try **Mishap** for the fumbled catch. The [head adapter](packages/stage/src/head.ts) follows the original gaze and gives the moustache its own bounce.

Export either 3.6-second take from that directory with `naivemation film --take toss --out .scratch/toss.mp4` or `naivemation film --take mishap --out .scratch/mishap.mp4`.

## 3D story examples

Each example is a copyable Three.js project:

- [The Last Elevator](examples/elevator/README.md) directs five carved characters through a 36-second ride with two decisions and three endings.
- [The Handoff](examples/skit/README.md) is the default carved folk-art skit.
- [The Last Word](examples/studio/README.md) opens Ken's character studio. Inspect the skeleton, change proportions and light, then play the six-second story.
- [The Last Lantern](examples/episode/README.md) is a three-scene episode with a checkpoint, three languages, and a mishap album.
- [Borrowed Light](examples/show/README.md) is a beat-timed puppet show with a soundtrack.
- [The Flair Booth](examples/flair/README.md) uses sculpted hand poses for a high pour, an overhead pass, and two endings.
- [The Last Stamp](examples/humanoid/README.md) is a close-up of a skinned GLB inspector handling a Sculta prop.

To create the classic *Chomp!* chase game, run `naivemation create ../chomp --2d` for Canvas or `naivemation create ../chomp --3d` for Three.js. [Watch Chomp!](docs/chomp.mp4) or [try the 3D bee](examples/README.md#try-the-3d-bee).

## Build the arcade

To assemble a static site with all six scenes, run this from the repository root after [installation](#install). You need [uv](https://docs.astral.sh/uv/) for the episode fonts and Python 3 for the local server. Visitors only need a browser.

```sh
(
  set -e
  for scene in skit studio elevator episode show flair; do
    (cd "examples/$scene" && bun install --no-save && bun run build)
  done
  bun scripts/site.ts
  python3 -m http.server --bind 127.0.0.1 --directory dist 8000
)
```

Open [The Handoff](http://127.0.0.1:8000/skit/) or [the late cue with an indigo tie](http://127.0.0.1:8000/skit/#v1.indigo.late) on this computer. **Remix** includes links to Studio and the other stories in the assembled arcade. A standalone skit works on its own.

### Play The Flair Booth

Open **Remix → The Flair Booth** or go straight to [the bar](http://127.0.0.1:8000/flair/). Tap **Start**, then **Serve** before the bartender drops his shoulder. Watch where the shaker lid lands. Replay and wait for the drop to get your drink.

Try [a late cue with the burgundy vest and olive](http://127.0.0.1:8000/flair/#v1.burgundy.olive.late). Serve early and the olive becomes a monocle. With a cherry, he gets a red nose. After either ending, **Save still** downloads a 1080 × 1920 PNG. Open **Remix** to change the vest, garnish or timing and copy the challenge link or recipe JSON.

To make your own [Flair Booth](examples/flair/README.md), start from the toolkit root after [installation](#install).

```sh
naivemation create ../flair --scene flair
cd ../flair
naivemation dev
```

Use `--scene skit` or omit the flag for The Handoff. Choose a scene or a Chomp! mode (`--2d` or `--3d`) separately. In the Flair project, run `bun scripts/context.mjs acting.remix` for the timing and costume files or `bun scripts/context.mjs capture.share` for sharing.

The editable hand and motion helpers also ship as `@naive-art-mation/stage/hands` and `@naive-art-mation/stage/choreo` in this workspace.

- Bind [glove and sleeve](packages/stage/src/hands.ts) once. Each sculpt needs a named wrist socket such as `CloseHandSocket`. Put `CloseHandTarget` where the palm meets the prop. The solver works back from that contact to the cuff.
- Sample [choreography](packages/stage/src/choreo.ts) at the requested time. Pass reusable outputs to `sampleKeys`, `parabolicFlight`, and `localPoint`. Use `aimStream` for the pour and `handoffSpace` to ease the loose lid into the moving head's coordinates. Drive `recoil` from milliseconds since impact so scrubbing repeats the same bounce.

<a name="commands-and-asset-boundaries"></a>

## Docs

[Guide index](docs/README.md) · [Portrait guide (FREEZE)](docs/portrait.md) · [3D example](examples/README.md#try-the-3d-bee) · [Asset formats](examples/README.md#bring-your-own-art) · [Troubleshooting](examples/README.md#preview-and-test-problems)

## Thanks

[Claymation](https://github.com/fournarin/claymation) inspired the shareable recipe. [Three.js](https://threejs.org/) renders the 3D scenes, [Sculta](https://github.com/wrong-nebula/sculta) builds the models, and [Playwright](https://playwright.dev/) drives browser tests. Juan Montoreano designed the Lilita One typeface used by Chomp!.

## Agent instructions

[Toolkit instructions](AGENTS.md) · [Feature map](docs/feature-map.md) · [Component boundaries](docs/components.md) · [Game instructions](packages/game/AGENTS.md) · [Agent skill](skills/web-game-lab/SKILL.md)

<a name="maintain-the-toolkit"></a>

## Development

After [installation](#install), run these from the repository root with Playwright browsers installed and an active network interface.

```sh
bun run check
bun run test:e2e
```

The first command runs Oxlint, Biome, type checks, both game builds, and unit tests. The second exercises the skit, both Chomp! variants, QR flows, and FREEZE touch controls. Run `bun run pack:cli` for the unified CLI archive. Run `bun run test:packages` to exercise separate CLI and SDK installations. Run `bun run verify` for the shared checks, seek benchmark, and portrait gates, then `bun run proof` to verify a fresh portrait project with FFmpeg. See the [workspace guide](examples/README.md#toolkit-development).

After [building the arcade](#build-the-arcade), run `bun test --timeout 180000 ./tests/site.e2e.mjs` to check the assembled site and compare the cast.

## License

Original code and examples use the [MIT License](LICENSE). See the [asset inventory](ASSETS.md) for the separate font licenses and model, artwork, and audio sources.
