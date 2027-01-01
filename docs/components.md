# Toolkit ownership

Search one ID prefix from the [feature map](feature-map.md). The [architecture overview](architecture.md) explains cross-component flows. The [spec](specs/web-game-lab.md) defines scope.

| ID | Owner | Rules and boundary |
| --- | --- | --- |
| puppet | packages/puppet/src, examples/studio/src/cap-editor.ts | Keep the compiler out of playback. Sync the editable copies and verify the packed SDK independently. |
| stage | packages/stage/src/hands.ts, packages/stage/src/choreo.ts → examples/flair/src/ | Bind carved pivots once. Pose from the requested time and reuse scratch vectors. Keep the standalone copies byte-identical and independent of workspace packages. |
| project | bin/naivemation → packages/cli/src/cli.ts → packages/cli/src/project.ts | Bun runs TypeScript directly. Keep stdout machine-readable for command results. Copy the skit into an empty folder by default. Explicit legacy modes copy packages/game. Link the checkout character skill from both clients. Install naive-art-mation with its guides, web-game-lab and character-direction from skills/ for both clients. Check all files for conflicts before writing. |
| asset | packages/cli/src/assets.ts, packages/cli/src/bounds.ts, packages/cli/src/sprites.ts, packages/cli/src/turntable.js | Inspect locally, then hold the game’s import lock from reading src/player.json through retirement of the old asset. Keep private originals outside public. Import self-contained GLB, export the whole Sculta scene and leave hit rules alone. Generation services belong to the creator's agent. |
| preview | packages/cli/src/preview.ts | Default to loopback. Only --lan shares the static build. Keep source and scratch out of dist. Check the decoded QR against the actual listening port. Close both watcher and listener on startup failure. |
| verify | packages/cli/src/cli.ts, packages/cli/src/playtest.ts, packages/game/tests/check.mjs, scripts/site.ts | The arcade assembles independent example builds. Follow [cast review](art-direction.md) for painted actors. Keep links to other scenes out of generated skits. Checks run in the project directory. Story projects own their Playwright scenario. Effect scopes each Playwright session in packages/cli/src/browser.ts. Browser tests use normal controls on the export. Keep the first failure. Browser emulation alone cannot verify a phone. |
