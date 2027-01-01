# The handoff

A short, silent Three.js skit with one clerk and one cup. Start the scene, watch his pupils, and pass the cup after his shoulder drops. An early pass spills tea on his tie. Retry resets the scene. Either ending lets you save a 1080 × 1920 PNG without the controls.

## Run and replay

From this folder, run `bun install --no-save` and `bun run dev`. Run `bun run build` for a static export in `dist/`. Run `bun run check` for the pivot, grip and reset checks. You can copy this whole example folder and install its dependencies separately.

With the Web Game Lab CLI on your PATH, use `wgl browsers` to install the test browsers and `wgl playtest` to replay both endings and retry. The skit runs at 390 × 844 in Chromium with touch and 320 × 568 in WebKit with pointer input. Captures and browser results go in `.scratch/playtest/`.

## Check framing and export a take

Run `wgl critique` to check `tell`, `handoff`, and `spill`. Add `--beat tell` for one pose or `--fail-on-findings` to reject clipping or UI and thumb overlap. Reports go in `.scratch/critique/` with annotated frames for findings.

With FFmpeg installed, run `wgl film --take handoff --out handoff.mp4` or select `--take spill`. Each export is a clean vertical 1080 × 1920 MP4 at 30 fps. The scene is silent by default. Pass `--audio file` to supply a local mix.

For a focused edit, run `bun scripts/context.mjs acting.tell` to find the authored cue, its renderer and the relevant checks. Choose another action from the [player feature map](docs/feature-map.md).

## Edit one part at a time

- `art/` contains the two editable Sculta models. The build compiles them to GLB.
- `src/stage.ts` binds named GLB parts to pivots, meshes and grip sockets. Joint positions are parent-relative in glTF meters with Y up. The neutral model faces +Z. Preserve the original rest transforms when binding each part.
- `src/script.ts` names the tell, handoff and spill beats and samples the performance in milliseconds. Adjust the pupil lead before moving the shoulder.
- `tests/playtest.ts` drives the built skit through its visible controls. A project's scenario can use its browser page, input type, screenshot helper and PNG artifact writer.


## Carved folk-art style

The starter includes the editable clerk and cup in `art/`. The clerk uses tapered lofts for the jacket and jaw, flattened volumes for the cheeks and eyes, and carved relief for the brows and moustache. Keep the painted finish matte and give the silhouette one clear gesture before adding detail. Cedar green, warm cream, and an oxide-red tie carry the look under the stage light.

Play the gag straight. The pupils lead the head and shoulder. A fast closed-lid swap marks the flinch, and a wet-tie swap leaves evidence of the spill. When editing a sculpt, preserve its named parts and place each joint at the shoulder, wrist, or contact point that actually moves. Check the eyes and cup at 320 px with sound off.
