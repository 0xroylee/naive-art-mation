# Naive Art Mation

**Watch the clerk’s eyes. When do you pass the tea?**

[![A painted wooden clerk takes the cup on the left and wears the spilled tea on the right](examples/skit/booth.png)](#quick-start)

[Play on your phone](#quick-start) · [Build the arcade](#build-the-arcade) · [Compare the cast](docs/art-direction.md) · [Direct with an agent](#use-with-an-agent) · [简体中文](README.zh-CN.md)

*The Handoff* is a silent, playable puppet show. [Sculta](examples/skit/art/clerk.sculta) carves the clerk from tapered sections. [Three.js](examples/skit/src/stage.ts) turns his wrist and lines his grip up with the cup. A spill swaps the dry tie for a stained one at the same pivot.

Try **Remix** after either ending. Change only the eye cue and pass the cup at the same moment.

| Eye cue | Eyes move | Pass at 1.75 s |
| --- | --- | --- |
| Original | 1.10 s | He takes the cup. |
| Late | 1.35 s | He wears the tea. |

**Copy link** gives a friend the same timing and tie color with a fresh choice. **Copy recipe** gives you [editable settings](examples/skit/README.md#remix-a-round) such as `{"v":1,"tie":"indigo","cue":"late"}`.

One Bun workspace supports two ways to build a mobile game.

| Start with | Run from the checkout after installation | Edit |
| --- | --- | --- |
| [FREEZE portrait game](docs/portrait.md) | `bun run dev` or `bun run studio` | MPFB puppets, gaze, camera cues and timestamp rules |
| [Web Game Lab](#quick-start) | `bun run wgl create ../handoff` | Sculta actors, shared rigs and story beats |

<a name="run-from-this-checkout"></a>

## install

Use [Bun](https://bun.sh/) 1.4.4 and [Node.js](https://nodejs.org/) 22.18+ or 24 LTS. [Clone the repository](examples/README.md#setup) if needed. From the `naive-art-mation` root, install dependencies and add `wgl` to this terminal’s PATH.

```sh
bun install --frozen-lockfile
export PATH="$PWD/bin:$PATH"
wgl --help
```

You should see the command list starting with `wgl init` and `wgl create`. For other terminals, see [PATH and persistent installation](examples/README.md#if-the-terminal-cannot-find-wgl).

## FREEZE portrait game

From the repository root, run `bun run nam create ../my-game`, then `cd ../my-game` and `bun run dev`. Hold while the guard looks away and release as the screen dims. Run `bun run studio` to scrub, then `bun run verify` to test and build. See the [portrait guide](docs/portrait.md) for the cast workflow, mobile checks and reel export. The standalone project includes its own engine, stage and portrait CLI.

## quick start

After [installation](#install), use the same terminal to create a new `handoff` folder beside the toolkit. Use an empty destination.

```sh
wgl create ../handoff &&
  cd ../handoff &&
  wgl dev --lan
```

Scan the terminal QR code on the same Wi-Fi. Tap **Start**, watch the clerk’s eyes, and tap **Pass the cup** after his shoulder drops. An early pass spills tea on his tie. Either ending offers a clean 1080 × 1920 still.

Challenge links from this preview work while the server is running and the recipient can reach it. Anyone who can reach the preview port can play. Reload after script edits and restart the preview after editing a `.sculta` model. Press **Ctrl+C** to stop sharing. Use `wgl dev` for this computer only.

## Build the arcade

For a static site with all six scenes, run this from the repository root after [installation](#install). You need [uv](https://docs.astral.sh/uv/) for the episode fonts and Python 3 for this local server. Visitors only need a browser.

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

To reuse the motion, copy [examples/flair](examples/flair/README.md) and run `bun install` and `bun run dev` there. The editable files also ship as `@naive-art-mation/stage/hands` and `@naive-art-mation/stage/choreo` in this workspace.

- Bind [glove and sleeve](packages/stage/src/hands.ts) once. Each sculpt needs a named wrist socket such as `CloseHandSocket`. Put `CloseHandTarget` where the palm meets the prop. The solver works back from that contact to the cuff.
- Sample [choreography](packages/stage/src/choreo.ts) at the requested time. Pass reusable outputs to `sampleKeys`, `parabolicFlight` and `localPoint`. Use `aimStream` for the pour and `handoffSpace` to ease the loose lid into the moving head’s coordinates. Drive `recoil` from milliseconds since impact so scrubbing repeats the same bounce.

## Build a carved character

Run `wgl cast list` to see the existing actors and `wgl parts list` for adjustable parts. Try `wgl character create postie --base courier`, open the new directory and run `wgl character sheet postie`. Use `--base attendant` for the night station uniform. The [character studio](examples/studio/README.md#build-a-character) includes proportion controls, interchangeable accessories and a reference comparison.

## 3D story examples

Each example is a copyable Three.js project.

- [The Last Elevator](examples/elevator/README.md) directs five carved characters through a 36-second ride with two decisions and three endings.
- [The handoff](examples/skit/README.md) is the default carved folk-art skit.
- [The last word](examples/studio/README.md) opens Ken's character studio. Inspect the skeleton, change proportions and light, then play the six-second story.
- [The Last Lantern](examples/episode/README.md) is a three-scene episode with a checkpoint, three languages, and a mishap album.
- [Borrowed Light](examples/show/README.md) is a beat-timed puppet show with a soundtrack.
- [The Flair Booth](examples/flair/README.md) uses sculpted hand poses for a high pour, an overhead pass and two endings.
- [The last stamp](examples/humanoid/README.md) is a close-up of a skinned GLB inspector handling a Sculta prop.

To create the classic Chomp! chase, run `wgl create ../chomp --2d` for Canvas or `wgl create ../chomp --3d` for Three.js. [Watch Chomp!](docs/chomp.mp4) or [try the 3D bee](examples/README.md#try-the-3d-bee).

## use with an agent

`wgl create` installs [web-game-lab](skills/web-game-lab/SKILL.md) and [character-direction](skills/character-direction/SKILL.md) in both `.agents/skills/` and `.claude/skills/`. Run `wgl init` in an existing project to add them. If you use the Skills CLI, run `npx skills add /absolute/path/to/naive-art-mation` in a separate project and select both skills. Check `wgl --help` separately. The skills contain instructions and require the [local toolkit](#install).

Stop the preview and stay in `handoff`. Start `codex` or `claude` in this terminal. Prefix your request with `$web-game-lab` in Codex or `/web-game-lab` in Claude Code.

> Try the challenge #v1.indigo.late. Keep the same cup and grip. Show me the eye cue and both endings at both phone widths.

Before modeling, use `$character-direction` in Codex or `/character-direction` in Claude Code. The skit includes editable character and cup models in `art/`, joint and grip definitions in `src/stage.ts`, and timing in `src/script.ts`.

Web Game Lab needs no service account. Your agent’s usual usage limits and charges apply.

## test and export

Run these in the game folder. Install the browsers once.

```sh
wgl browsers
wgl check
wgl playtest
wgl critique
```

`check` tests the rig, grip and reset. `playtest` builds the skit, replays both endings, and saves screenshots and `result.json` under `.scratch/playtest/<run>/`. `critique` checks framing and control overlap. Check the feel on a real phone separately.

Run `wgl build` for a static export in `dist/` and serve that folder over HTTP. With FFmpeg installed, run `wgl film --take handoff --out handoff.mp4` to export the successful ending at 1080 × 1920. Use `--take spill` for the early pass.

<a name="commands-and-asset-boundaries"></a>

## docs

[Guide index](docs/README.md) · [3D example](examples/README.md#try-the-3d-bee) · [Asset formats](examples/README.md#bring-your-own-art) · [Troubleshooting](examples/README.md#preview-and-test-problems)

## thanks

[Claymation](https://github.com/fournarin/claymation) inspired the shareable recipe. [Three.js](https://threejs.org/) renders the 3D scenes, [Sculta](https://github.com/wrong-nebula/sculta) builds the models, and [Playwright](https://playwright.dev/) drives browser tests. Juan Montoreano designed the Lilita One typeface used by Chomp!.

## agent instructions

[Toolkit instructions](AGENTS.md) · [Feature map](docs/feature-map.md) · [Component boundaries](docs/components.md) · [Game instructions](packages/game/AGENTS.md) · [Agent skill](skills/web-game-lab/SKILL.md)

<a name="maintain-the-toolkit"></a>

## development

After [installation](#install), run these from the repository root with Playwright browsers installed and an active network interface.

```sh
bun run check
bun run test:e2e
```

The first command runs Oxlint, Biome, type checks, both game builds and unit tests. The second exercises the skit, both Chomp! variants, QR flows and FREEZE touch controls. Run `bun run pack:cli` for the standalone Web Game Lab archive. Run `bun run verify` for the shared checks, seek benchmark and portrait gates, then `bun run proof` to verify a fresh portrait project with FFmpeg. [Workspace guide](examples/README.md#toolkit-development)

After [building the arcade](#build-the-arcade), run `bun test --timeout 180000 ./tests/site.e2e.mjs` to check the assembled site and compare the cast.

## license

Original code and examples use the [MIT License](LICENSE). See the [asset inventory](ASSETS.md) for the separate font licenses and model, artwork and audio sources.
