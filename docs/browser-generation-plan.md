# Browser-only generation plan

Implemented in this checkout. Naiveit generates new character proofs and game models entirely in the browser. The CLI drives the same generator through Playwright. Existing artwork and independent project folders stay intact. See [the current commands](commands.md#finish-a-puppet-for-a-game) for setup and migration.

## Verification record

- A fresh install of the packed CLI generated proofs and self-contained GLBs without launching a Blender sentinel. The retired engine flag failed before changing the previous output.
- Chromium generated all four styles for the courier, attendant, a weathered replacement portrait and the terrier with requests for prebuilt models blocked. WebKit verified the courier in all four styles. Both browsers downloaded PNG and GLB files at a 320 px viewport.
- The visual review used Pip beside the four styles under the same lighting. The checks covered portrait details, rig alignment and the rest pose. The existing cast baseline remains unchanged.
- The stand-alone Jaipur Express viewer builds the bus locally. Offline Chromium checks covered rotation, cameras, riders and downloads. Phone sizes were emulated. No physical device results are claimed.

## What changes for creators

| Workflow | Intended behavior |
| --- | --- |
| `naiveit character proof courier` | Render the saved recipe in Chromium. Use carved wood when the recipe omits a style. |
| `naiveit character export courier --style clay --out game/courier.glb` | Export a self-contained, jointed puppet without changing the recipe. |
| Studio proof and download | Build from the saved Sculta sources, reload the exported bytes and offer the matching PNG and GLB. |
| Older scripts | Accept `--engine browser` as a compatibility alias and retain its existing `-browser` output suffix. Reject `--engine blender` before building or writing anything. Keep the unflagged output paths, explicit `--out` and JSON keys stable. |
| Older Studio copies | Check browser support before export. Give an upgrade message for incompatible copies. Create a fresh sibling Studio and transfer the recipe, edited artwork and compatible custom parts. Keep the original until the new proof and rig pass review. |

## Why the switch is feasible

The courier and terrier already exercise browser sculpting. The Jaipur Express study independently built the same bus in Three.js and Blender using shared part measurements and paint. The browser bus had 174,882 triangles and a 9.3 MiB GLB. The Blender bus had 216,202 triangles and a 15.2 MiB GLB. These are results for one prop. The browser courier in clay was larger than its Blender counterpart. Review each model on its own merits.

## Implementation order

1. **Complete the four styles.** Keep `carved-wood` and `clay`. Add `felt` with a soft fibre texture, high roughness and raised seams, and `vintage-toy` with rounded edges, worn enamel and exposed undercoat in `examples/studio/src/browser-sculpt.ts`. Share the supported style names across Studio’s controls and CLI validation. Preserve the independent paint `finish`. Reject unsupported styles without silently substituting wood.
2. **Review the results before switching.** Capture all four styles on the same courier. Check a replacement portrait, the attendant and the terrier for proportions, joints and contacts. Use the visual criteria below. Hold the release if a style misses the quality bar.
3. **Make one path for proofs and exports.** In `examples/studio/src/sculpt.ts`, always assemble new sculptures from the saved Sculta source through the WebAssembly worker. Keep ordinary playback of existing GLBs. Use `window.naiveitBrowser` for the CLI and the same generator for Studio downloads. Reload the generated GLB in `examples/studio/src/proof.ts` and verify the complete rig before rendering the proof or saving the file. Keep temporary output, validation and atomic replacement in `packages/cli/src/character.ts`.
4. **Remove Blender from the product.** Delete the backend, executable lookup, environment override, scene JSON handoff and Python invocation from character generation. Remove `examples/studio/art/sculpt.py` from the active template and check both new Studio copies and the archive produced by `scripts/pack.ts`. Remove the engine selector from help in `packages/cli/src/cli.ts` and reject explicit Blender requests, including direct Studio URLs. Do not uninstall software or modify creators’ existing projects.
5. **Switch the bus demo.** Deliver a standalone browser viewer alongside the historical comparison. Reuse the shared measurements, art and `web.mjs` generator in [Jaipur Express](../examples/jaipur-express/). Generate the model locally on open. Remove the engine toggle, second model, Blender subprocess and embedded Blender payload from the new build. Test offline rotation, camera presets, rider visibility, PNG capture and GLB download. Keep the old comparison and source archive outside the active workflow.
6. **Publish one set of instructions.** Update CLI help, localized READMEs, Studio documentation, `docs/commands.md`, `docs/architecture.md`, the `project.sculpt` feature and component rows, and the Naiveit skill and workshop guide. Explain Chromium setup for CLI use, browser support for interactive downloads and how to migrate older Studio copies. Remove active Blender setup and fallback instructions.

## Release checks

- **Prove independence.** In a clean project created from the packed CLI, point `BLENDER` and the `blender` command on PATH at a sentinel that records any launch and fails. Block prebuilt GLB requests while generating proofs and exports. Exercise default commands, the browser alias and a rejected legacy request. Require zero launches, no missing model requests and no changes to a previous output on failure. Inspect the package and generated Studio for the absence of Blender scripts and assets.
- **Check real exports.** Adapt `tests/character-export.e2e.mjs` to cover a customized biped and a terrier. Reload the GLB with Three.js. Verify visible parts, parent relationships, rest transforms, eye controls, grips, cap mount, embedded paint and textures. Exercise a saved style and a temporary override, plus a failure with an incompatible Studio.
- **Review the art.** Compare each candidate against [Pip](../site/public/sheep.jpg) and the [cast review](art-direction.md) under matched light. Inspect the face, three-quarter view, back and a 320 px view. Require a readable silhouette and expression, fitted details, material variation, clean seams and a distinctive handmade detail. Check eyes, accessories and paint through a turn. Keep rejected results out of the visual baseline.
- **Check delivery.** Run `bun run test:develop`, `bun run typecheck`, `bun test --timeout 180000 ./tests/character-export.e2e.mjs`, `bun test tests/character.test.mjs tests/rig-copies.test.mjs` and `bun run pack:cli`. Run Studio checks and playtest, then build the site and run `bun smoke.mjs` in `site/` if the shared loader changes. Exercise Studio downloads in Chromium and WebKit and label any physical-device evidence separately.

If a release check fails, keep the last approved GLBs available and correct the browser path. Never recover by starting Blender, changing the requested style or overwriting a known-good model.
