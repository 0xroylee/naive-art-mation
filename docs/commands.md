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

## Finish a puppet for a game

Use Studio and `character sheet` to adjust proportions, clothes and poses. These previews use Sculta and Three.js. Save your choices to `src/recipe.json` before making a proof. For a custom cap, save its Sculta source to `art/cap.sculta` too.

In **Cast**, choose **Proof saved recipe** to open the finished puppet in a new tab. You can also append `?sculpt` to the Studio address, or use `?sculpt=felt` to try one style directly. Choose a style, then **Save PNG** for three views or **Save GLB** for a jointed game model. Both run locally in a browser with WebAssembly and WebGL 2.

The four styles are `carved-wood` (default), `clay`, `felt` and `vintage-toy`. Add `"style": "felt"` to the recipe to remember a choice. The separate `finish` setting controls the paint. Changing the style in the proof tab or passing `--style` leaves the saved recipe unchanged.

![The browser renders the courier in carved wood, clay, felt and vintage toy styles](courier-styles.webp)

The CLI uses the same generator in Chromium. Run `naiveit browsers` once, then replace `courier` with the ID in your recipe.

```sh
naiveit character proof courier --style felt
naiveit character export courier --style felt --out game/courier.glb
```

Each command checks the exported joints and pivots against the saved puppet. Without `--out`, look in `.scratch/characters/` for `<id>-<style>.png` or `<id>-<style>.glb`. Older commands that pass `--engine browser` retain the `-browser` filename suffix. The GLB contains the visible puppet at rest with named rigid joints, sockets and embedded textures. Your game supplies the motion.

**Upgrading an older Studio.** If export reports missing browser support, use the current CLI to create a sibling folder with the same base. Copy your recipe, edited Sculta files and compatible custom parts into the new Studio. Keep the new Studio code and merge custom manifest entries. Use the ID in the transferred recipe to run `character check` and `character proof`. Keep your original project until you have checked the proof and tested the exported model in your game.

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
| `naiveit benchmark` | Measures live callback and Three.js render rates in the current build or at `--url`. See [game measurements](performance.md#measure-a-running-game) for selectors and options. |
| `naiveit inspect` | Uses the same options and adds shadow counts, shader diagnostics and suggested checks. |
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
