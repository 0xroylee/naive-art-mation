# Creator actions

Use the prefix before the dot in [component boundaries](components.md). Paths start at the repository root. For player actions use the [game map](../packages/game/docs/feature-map.md).

| ID | Actor and action | Observable result | Entry point | Evidence or check | Related IDs |
| --- | --- | --- | --- | --- | --- |
| puppet.bind | Developer binds named parts in a Three.js project | Rigid joints preserve rest transforms | `packages/puppet/src/rig.ts#bindRig` | `tests/puppet.test.mjs` | `stage.grip` |
| puppet.carve | Creator adjusts the courier cap | Live painted geometry and GLB or Sculta downloads | `examples/studio/src/cap-editor.ts#capEditor` | `tests/carve.test.mjs`, `tests/puppet-package.e2e.mjs` | `project.character` |
| portrait.create | Creator runs `naivemation portrait create` or `nam create` | Standalone FREEZE workspace | `packages/cli/src/nam/project.ts#create` | `tests/proof.ts` | `portrait.verify` |
| portrait.verify | Creator runs `naivemation portrait verify` or `nam verify` | Mobile checks and bounded gzip build | `packages/cli/src/nam/mobile.ts#checkMobile` | `tests/cli.test.ts`, `tests/proof.ts` | `portrait.create` |
| stage.grip | Creator binds mirrored hand poses and a two-segment sleeve | The palm stays on the prop and the cuff follows the wrist | `packages/stage/src/hands.ts#sleeve` | `tests/hands-choreo.test.ts`, `tests/rig-copies.test.mjs` | `stage.flight` |
| stage.flight | Creator seeks through a pour, toss or catch | The same time restores the same stream, prop and socket contact | `packages/stage/src/choreo.ts#handoffSpace` | `tests/hands-choreo.test.ts`, `examples/flair/tests/rig.ts` | `verify.film` |
| stage.head | Creator selects the Bartender head | Eyes and brows follow the driver and the moustache rebounds on impact | `packages/stage/src/head.ts#fitHead` | `tests/head-retarget.test.ts`, `tests/rig-copies.test.mjs` | `stage.toss` |
| stage.toss | Creator scrubs Toss or Mishap on a Studio biped | The parcel changes hands or the catch goes wrong, with both feet planted | `examples/studio/src/biped.ts#bindBiped` | `examples/studio/tests/biped-check.ts`, `examples/studio/tests/playtest.ts` | `stage.grip`, `stage.flight`, `verify.film` |
| project.init | Creator opens the checkout for naive-art-mation or runs `naivemation init` for all skills | Codex and Claude Code discover naive-art-mation, web-game-lab and character-direction | `packages/cli/src/project.ts#installSkill` | `tests/workflow.test.mjs` | `project.create` installs these too |
| project.create | Creator runs `naivemation create` | Editable skit with a local remix recipe and shareable challenges by default | `packages/cli/src/project.ts#create` | `tests/create.test.mjs`, `tests/navigation.test.mjs` | `project.init` |
| project.character | Creator runs `naivemation character create` with a base preset | Independent studio and editable character recipe | `packages/cli/src/character.ts#createCharacter` | `tests/character.test.mjs` | `project.init` |
| project.sheet | Creator captures a character sheet or comparison | One 1200 × 800 PNG with the selected parts | `packages/cli/src/character.ts#captureCharacter` | Run naivemation character sheet attendant | `project.character` |
| asset.inspect | Creator inspects a file | Dimensions or GLB geometry, materials and clip names | `packages/cli/src/assets.ts#inspect` | `tests/assets.test.mjs` | `asset.import` validates first |
| asset.import | Creator imports PNG, WebP, SVG or GLB | One writer at a time replaces the player and retires the previous asset | `packages/cli/src/assets.ts#importPlayer` | `tests/assets.test.mjs`, `tests/play.e2e.mjs` | `asset.sprites` shares 2D GLB rendering |
| asset.model | Creator compiles Sculta | All named parts appear in one local GLB | `packages/cli/src/assets.ts#model` | `tests/assets.test.mjs` | `asset.inspect` |
| asset.sprites | Creator renders a GLB turntable | Transparent PNG strip with evenly spaced views | `packages/cli/src/assets.ts#sprites` | `tests/play.e2e.mjs` | `asset.import` |
| preview.local | Creator runs `naivemation dev` | Loopback Vite server with hot reload | `packages/cli/src/preview.ts#dev` | Edit the title and observe refresh | `preview.lan` uses a static build |
| preview.lan | Creator runs `naivemation dev --lan` | Terminal QR and .scratch/qr.png open the built game on Wi-Fi. Startup failure closes the listener and watcher. | `packages/cli/src/preview.ts#lanAddress` | `tests/play.e2e.mjs` checks QR, fetch and failed startup | `preview.local` |
| verify.browsers | Creator runs `naivemation browsers` | Playwright installs Chromium and WebKit | `packages/cli/src/cli.ts#main` | Run naivemation playtest after installation | `verify.playtest` |
| verify.check | Creator runs `naivemation check` | Project check results or a failing assertion | `packages/game/tests/check.mjs#play` | `tests/play.e2e.mjs` includes broken movement | `verify.playtest` covers controls |
| verify.playtest | Creator exercises the built game | Browser results and captures in .scratch/playtest | `packages/cli/src/playtest.ts#playtest` | `tests/play.e2e.mjs`, `examples/skit/tests/playtest.ts` | Builds first and runs the project scenario when present |
| verify.critique | Creator inspects one beat or all beats | Phone-width framing findings, annotated PNGs and a JSON report | `packages/cli/src/critique.ts#critique` | Run naivemation critique in examples/skit | `verify.build` runs first |
| verify.film | Creator exports an authored take | 1080 × 1920 H.264 MP4 at 30 fps | `packages/cli/src/film.ts#film` | Run naivemation film in examples/show and inspect with ffprobe | `verify.build` runs first |
| verify.arcade | Creator runs `bun scripts/site.ts` after building the six Arcade examples | Static arcade in dist with The Handoff at skit/ and links to five scenes including The Flair Booth at flair/ | `scripts/site.ts#assembleSite` | `tests/site.e2e.mjs`, `tests/cast-review.mjs` | `verify.build` |
| verify.build | Creator runs `naivemation build` | Static dist folder with relative URLs | `packages/cli/src/cli.ts#main` | Serve dist over HTTP and open index.html | `verify.playtest` |
