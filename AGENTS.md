# Naiveit

Naiveit is a workshop for puppet characters. A creator describes a character and keeps it as a jointed wooden puppet. The puppet's folder holds its recipe, parts and acting. Skits, starter games and the landing page exist to show characters. Use [glossary](docs/glossary.md) words when writing for creators.

## Character workshop

Use [naiveit](skills/naiveit/SKILL.md) for the carved puppet workflow. Ask for missing design details before modeling. Use [character-direction](skills/character-direction/SKILL.md) for cast work. Start with a scoped brief, the reference lineup and selected entries from the [studio manifest](examples/studio/src/manifest.json). Follow the [cast review](docs/art-direction.md) before integrating animation or changing the visual baseline. Keep the same builder through corrections.

Keep Studio’s editable hands, choreography and head modules synchronized with `packages/stage/src/` through `tests/rig-copies.test.mjs`. Add wardrobe variants to manifest parts and preserve the original cast poses. Run `bun smoke.mjs` in `site/` after building it when changing the shared loader.

## Web Game Lab

Bun monorepo. Edit `packages/cli/src/` for the Effect CLI and `packages/game/` for legacy Chomp games, or `examples/skit/` for the default story. Existing games are independent copies. For gameplay start at [packages/game/AGENTS.md](packages/game/AGENTS.md).

## Load only what changes

From this root, find one action in [features](docs/feature-map.md), then its ID prefix in [components and boundaries](docs/components.md). Example:

```sh
rg -F '| project.character |' docs/feature-map.md
rg -F '| project |' docs/components.md
```

Follow the named source and check. Reuse unchanged context. Skip dependencies, builds, media, lockfiles and scratch logs unless directly relevant. Keep this prefix stable. Update affected rows when contracts change.

## Design

Read [DESIGN.md](DESIGN.md) before changing how a page looks, and copy parts from the kit (`site/kit.html`).

## Game performance

After a game benchmark, document the trigger and regression check, trace the problem through the game, SDK and CLI, and fix shared causes at their source. Verify shared changes in a second consumer. Keep scene thresholds local. Use [live game measurements](docs/performance.md#measure-a-running-game) to separate startup, play, transitions and restart. Record backing resolution, shadow work and any quality trade-off.

## Checks

Use the [local benchmark skill](.agents/skills/naiveit-benchmark/SKILL.md) for SDK comparisons, playback, memory and device evidence. Keep benchmarks off GitHub Actions.

Add tests only for end-to-end user workflows and meaningful edge cases. Name the failure each test catches. Skip tests that repeat implementation details, mirror constants or duplicate existing coverage. Prefer one regression check at the user-visible boundary.

Use `rtk` when installed. Test code on `develop` with `bun run test:develop` and checks for the affected workflow. Reserve `main` for releases. See [CLI publishing](docs/advanced.md#release-the-cli) for the version and first-publish steps. Report browser and device evidence separately.

<!-- deliver-code:start -->
## Deliver Code navigation

- Domain language: `CONTEXT.md`
- Current architecture: `docs/architecture.md`
- Durable decisions: `docs/adr/`
- Bounded designs: `docs/design/`
- Approved specifications: `docs/specs/`
- Local tickets and resume state: `.scratch/deliver-code/`
- Heavy research and source material: `../naiveit.knowledge`
<!-- deliver-code:end -->
