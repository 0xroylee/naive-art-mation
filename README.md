# Naive Art Mation

<p align="center">
  <img src="examples/buddy.svg" alt="Buddy, the Web Game Lab fox" width="100" />
</p>

<p align="center">
  <a href="https://github.com/0xroylee/naive-art-mation">GitHub</a> · <a href="#install">install</a> · <a href="#quick-start">quick start</a> · <a href="docs/README.md">docs</a>
</p>
<p align="center">
  English · <a href="README.zh-CN.md">简体中文</a>
</p>
<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/Bun-1.4.4-666666?labelColor=333333" alt="Bun 1.4.4" /></a>
  <a href="examples/skit/src/stage.ts"><img src="https://img.shields.io/badge/3D-Three.js-666666?labelColor=333333" alt="3D with Three.js" /></a>
</p>

---

One Bun workspace supports two ways to build a mobile game.

| Start with | Run from the checkout after installation | Edit |
| --- | --- | --- |
| [FREEZE portrait game](docs/portrait.md) | `bun run dev` or `bun run studio` | MPFB puppets, gaze, camera cues and timestamp rules |
| [Web Game Lab](#quick-start) | `bun run wgl create ../handoff` | Sculta actors, shared rigs and story beats |

To try Web Game Lab, follow the steps below.

[The handoff](#quick-start) features a clerk carved in a folk-art style, a cup, and a choice about when to pass it. Edit the Sculta models and TypeScript beats locally, test both endings at phone sizes, and export a static site or vertical film.

---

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

In the same terminal, create a new `handoff` folder beside the toolkit. Use an empty destination.

```sh
wgl create ../handoff &&
  cd ../handoff &&
  wgl dev --lan
```

Scan the terminal QR code on the same Wi-Fi. Tap **Start**, watch the clerk’s eyes, and tap **Pass the cup** after his shoulder drops. An early pass spills tea on his tie. Either ending offers a clean 1080 × 1920 still.

Anyone who can reach the preview port can play. Reload after script edits and restart the preview after editing a `.sculta` model. Press **Ctrl+C** to stop sharing. Use `wgl dev` for this computer only.

## Build a carved character

Run `wgl cast list` to see the existing actors and `wgl parts list` for adjustable parts. Try `wgl character create postie --base courier`, open the new directory and run `wgl character sheet postie`. Use `--base attendant` for the night station uniform. The [character studio](examples/studio/README.md#build-a-character) includes proportion controls, interchangeable accessories and a reference comparison.

## 3D story examples

Each example is a copyable Three.js project.

- [The Last Elevator](examples/elevator/README.md) directs five carved characters through a 36-second ride with two decisions and three endings.
- [The handoff](examples/skit/README.md) is the default carved folk-art skit.
- [The last word](examples/studio/README.md) opens Ken's character studio. Inspect the skeleton, change proportions and light, then play the six-second story.
- [The Last Lantern](examples/episode/README.md) is a three-scene episode with a checkpoint, three languages, and a mishap album.
- [Borrowed Light](examples/show/README.md) is a beat-timed puppet show with a soundtrack.
- [The last stamp](examples/humanoid/README.md) is a close-up of a skinned GLB inspector handling a Sculta prop.

To create the classic Chomp! chase, run `wgl create ../chomp --2d` for Canvas or `wgl create ../chomp --3d` for Three.js. [Watch Chomp!](docs/chomp.mp4) or [try the 3D bee](examples/README.md#try-the-3d-bee).

## use with an agent

Stop the preview and stay in `handoff`. Start `codex` or `claude` in this terminal. Prefix your request with `$web-game-lab` in Codex or `/web-game-lab` in Claude Code.

> Give the clerk a longer sideways glance before his shoulder drops. Keep the cup lined up with his grip. Replay both endings and show me the tell at both phone widths.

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

[Three.js](https://threejs.org/) renders the 3D scenes, [Sculta](https://github.com/wrong-nebula/sculta) builds the models, and [Playwright](https://playwright.dev/) drives browser tests. Juan Montoreano designed the Lilita One typeface used by Chomp!.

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

## license

Original code and examples use the [MIT License](LICENSE). See the [asset inventory](ASSETS.md) for the separate font licenses and model, artwork and audio sources.
