# All commands

[README](../README.md) · [Words we use](glossary.md) · [Advanced](advanced.md)

This page lists every `naiveit` command, grouped by what you want to do. `naiveit --help` prints the same list. Commands print their results as JSON.

The [one-command setup](../README.md#install) installs the CLI in your project. Inside that folder, replace `naiveit` below with `npm run naiveit --`. For example, run `npm run naiveit -- dev --lan` for a phone preview. To use `naiveit` from any folder, [install the CLI globally](advanced.md#install-the-cli-globally).

## Make something

| Command | What it does |
| --- | --- |
| `naiveit character create <name>` | Makes a new folder with an editable puppet and its studio. Add `--base clerk`, `--base attendant` or `--base terrier` to start from another body. The default is `courier`. |
| `naiveit create <folder>` | Copies a whole starter game into a new, empty folder. The default is *The Handoff*. Add `--scene flair` for *The Flair Booth*, or `--2d` / `--3d` for *Chomp!*. See [Starter games](advanced.md#starter-games). |
| `naiveit init` | Adds the AI helper skills to a folder you already have. |

`create` and `character create` also install the project's packages. Add `--no-install` to skip that step.

## Look at it

| Command | What it does |
| --- | --- |
| `naiveit dev` | Opens the preview on this computer. |
| `naiveit dev --lan` | Shares the preview on your Wi-Fi and prints a QR code for your phone. Add `--port <number>` to pick the port. The default is 5173. |
| `naiveit character sheet <name>` | Saves a picture of the puppet from several sides. |
| `naiveit character compare <name>` | Saves a picture of the puppet next to the reference lineup. |
| `naiveit character inspect <name>` | Shows the puppet's recipe and proportions. |

Run the `character` commands inside the puppet's folder.

## Browse what exists

| Command | What it does |
| --- | --- |
| `naiveit cast list` | Lists the puppets that come with Naiveit. |
| `naiveit parts list` | Lists the heads, hair, outfits and accessories you can use. |

## Check it

| Command | What it does |
| --- | --- |
| `naiveit browsers` | Installs the test browsers (Chromium and WebKit). Run it once. |
| `naiveit check` | Tests the project: joints, grip and reset. |
| `naiveit character check <name>` | Runs the studio's checks on one puppet. |
| `naiveit playtest` | Plays the game by itself in both browsers at phone sizes. |
| `naiveit critique` | Looks for parts cut off at the screen edge or hidden under buttons or your thumb. Add `--beat <id>` for one moment, or `--fail-on-findings` to fail when it finds one. |

## Share it

| Command | What it does |
| --- | --- |
| `naiveit film` | Saves a 1080 × 1920 video. Add `--take <name>` to pick the performance, `--out <file.mp4>` to name the file, and `--audio <file>` to add local audio. Film includes the story’s optional soundtrack and mixes both sources when present. Needs [FFmpeg](https://ffmpeg.org/download.html). |
| `naiveit build` | Makes a `dist` folder you can put on any web host. |

## Work with files

| Command | What it does |
| --- | --- |
| `naiveit asset inspect <file>` | Reads an image or GLB file and reports its details. |
| `naiveit asset import <file>` | Makes that file the game's main character. |
| `naiveit model <source.sculta>` | Turns a Sculta file into a GLB model. Add `--out <file.glb>` to name it. |
| `naiveit sprites <file.glb>` | Turns a GLB model into a sheet of 2D frames. Add `--frames`, `--size` and `--out`. Defaults are 8 frames at 256 px. |

[Bring your own art](../examples/README.md#bring-your-own-art) lists the file types you can use.

## Toolkit scripts

Run these from the Naiveit repository root when you change the toolkit itself. See [Work on Naiveit itself](advanced.md#work-on-naiveit-itself).

| Command | What it does |
| --- | --- |
| `bun run test:develop` | Create a game in an empty directory, run its checks and verify that another create preserves an edit |
| `bun run check` | Lint, format check, type checks, builds and unit tests |
| `bun run test:e2e` | Browser, QR code and touch tests for the skit and Chomp! |
| `bun run pack:cli` | Builds the `naiveit` install file |
| `bun run pack:puppet` | Builds the puppet SDK package |
| `bun run test:packages` | Tests the CLI and SDK as separate installs |
| `bun run verify` | Runs check, test:e2e and test:packages |
