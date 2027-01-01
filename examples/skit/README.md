# The handoff

A short, silent Three.js skit with one clerk and one cup. Start the scene, watch his pupils, and pass the cup after his shoulder drops. An early pass spills tea on his tie. Retry resets the scene. Either ending lets you save a 1080 × 1920 PNG without the controls.

## Run and replay

From this folder, run `bun install --no-save` and `bun run dev`. Run `bun run build` for a static export in `dist/`. Run `bun run check` for the pivot, grip and reset checks. You can copy this whole example folder and install its dependencies separately.

With the Web Game Lab CLI on your PATH, use `naivemation browsers` to install the test browsers and `naivemation playtest` to replay both endings and retry. The skit runs at 390 × 844 in Chromium with touch and 320 × 568 in WebKit with pointer input. Captures and browser results go in `.scratch/playtest/`.

## Remix a round

Open **Remix** after either ending. Change the tie and cue, then choose **Play remix**. Close the editor instead to keep the original ending and its still. Retry keeps the current round’s settings.

- **Copy link** gives a friend the same challenge with a fresh choice. Both players need access to the same server. A local Wi-Fi preview lasts until you stop it.
- **Copy recipe** gives you data such as `{"v":1,"tie":"indigo","cue":"late"}`. The equivalent link ends in `#v1.indigo.late`. If clipboard access fails, select the text and copy it manually.

For a local variant, set the `tie` and `cue` fields of `defaultRecipe` in [src/recipe.ts](src/recipe.ts) to the copied values. Run `bun run build` and open the served page without a fragment. Choose `vermilion` or `indigo`. The `early`, `normal` and `late` cues move the first safe pass to 1,400, 1,650 and 1,900 ms respectively. The tea stain stays brown.

Run `bun scripts/context.mjs acting.remix` or `bun scripts/context.mjs capture.share` to find the relevant source and checks.

## Check framing and export a take

Run `naivemation critique` to check `tell`, `handoff`, and `spill`. Add `--beat tell` for one pose or `--fail-on-findings` to reject clipping or UI and thumb overlap. Reports go in `.scratch/critique/` with annotated frames for findings.

With FFmpeg installed, run `naivemation film --take handoff --out handoff.mp4` or select `--take spill`. Each export is a clean vertical 1080 × 1920 MP4 at 30 fps. The scene is silent by default. Pass `--audio file` to supply a local mix.

For a focused edit, run `bun scripts/context.mjs acting.tell` to find the authored cue, its renderer and the relevant checks. Choose another action from the [player feature map](docs/feature-map.md).

## Edit one part at a time

- `art/` contains the two editable Sculta models. The build compiles them to GLB.
- `src/stage.ts` binds named GLB parts to pivots, meshes and grip sockets. Joint positions are parent-relative in glTF meters with Y up. The neutral model faces +Z. Preserve the original rest transforms when binding each part.
- `src/script.ts` names the tell, handoff and spill beats and samples the performance in milliseconds. Adjust the pupil lead before moving the shoulder.
- `tests/playtest.ts` drives the built skit through its visible controls. A project's scenario can use its browser page, input type, screenshot helper and PNG artifact writer.


## Carved folk-art style

The starter includes the editable clerk and cup in `art/`. The accounts clerk keeps his long jaw, raised brows, side part and navy suit from The Last Elevator. His watch hand now grips the cup. Use `src/paint.ts` on the resting meshes before binding the joints. The teapot, caddies, moon window and lights live in `src/counter.ts`. Keep a clear gap around the head and the raised cup.

Play the gag straight. The pupils lead the head and shoulder. A fast closed-lid swap marks the flinch, and a wet-tie swap leaves evidence of the spill. When editing a sculpt, preserve its named parts and place each joint at the shoulder, wrist, or contact point that actually moves. Check the eyes and cup at 320 px with sound off.
