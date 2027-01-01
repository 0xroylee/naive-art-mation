# The last stamp

A silent portrait close-up. Present the stamp and watch the postal inspector's eyes lead his head, then his arm brings the stamp up for inspection. Reset scene returns him to the counter pose. The stamp follows his palm throughout.

## Run

Copy this directory, run `bun install --no-save`, then run `bun run dev`. Use `bun run build` for a static export in `dist/` or `bun run check` for the rig checks.

With the Web Game Lab CLI on your PATH and its test browsers installed via `naivemation browsers`, run `naivemation playtest`. The scenario captures the counter, glance and lift at 390 × 844 in Chromium with touch and 320 × 568 in WebKit with pointer input. Browser evidence goes to `.scratch/playtest/`.

## Asset source and rig

- The inspector is original to this example. `art/author_actor.py` authors the mesh, materials, humanoid joint hierarchy, inverse bind matrices, vertex weights and named facial morphs using Python's standard library. Run `python3 art/author_actor.py` to reproduce the checked-in, self-contained `public/models/inspector.glb`. The browser loads this file with Three.js GLTFLoader. The build consumes the checked-in GLB directly.
- The stamp is also original to this example. `art/stamp.sculta` is the editable source and `art/build.ts` generates its GLB. Both models use original geometry and colors created here. They include no third-party models, textures or recordings.
- `src/actor.ts` maps GLTFLoader's bone names to semantic joints. Turn and aim are rotations in each joint's local rest frame, in radians. Morph aliases may map to several named primitives, such as both eyes and their pupils. The stamp's local contact is at `(0, 0.145, 0)` in glTF meters, with Y up. The bridge matches its world transform to the palm socket.
- `src/performance.ts` changes the gaze, head, facial morphs and arm over time. The rig checks compare the solved transforms, verify a weighted sleeve vertex actually moves, and exercise missing or ambiguous mappings.
