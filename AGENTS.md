# Naive Art Mation

For FREEZE use [the portrait guide](docs/portrait.md). Keep portrait CLI modules in `packages/cli/src/nam/` and its entry in `packages/cli/src/index.ts`. Check standalone generation with `bun run proof`.

## Web Game Lab

Bun monorepo. Edit `packages/cli/src/` for the Effect CLI and `packages/game/` for legacy Chomp games, or `examples/skit/` for the default story. Existing games are independent copies. For gameplay start at [packages/game/AGENTS.md](packages/game/AGENTS.md).

## Load only what changes

From this root, find one action in [features](docs/feature-map.md), then its ID prefix in [components and boundaries](docs/components.md). Example:

```sh
rg -F '| asset.import |' docs/feature-map.md
rg -F '| asset |' docs/components.md
```

Follow the named source and check. Reuse unchanged context. Skip dependencies, builds, media, lockfiles and scratch logs unless directly relevant. Keep this prefix stable. Update affected rows when contracts change.

## Character creation

Use [naive-art-mation](skills/naive-art-mation/SKILL.md) for the carved puppet workflow. Ask for missing design details before modeling. Use [character-direction](skills/character-direction/SKILL.md) for cast work. Start with a scoped brief, the reference lineup and selected entries from the [studio manifest](examples/studio/src/manifest.json). Follow the [cast review](docs/art-direction.md) before integrating animation or changing the visual baseline. Keep the same builder through corrections.

Keep Studio’s editable hands, choreography and head modules synchronized with `packages/stage/src/` through `tests/rig-copies.test.mjs`. Add wardrobe variants to manifest parts and preserve the original cast poses. The theatre uses the base wardrobe. Run `bun smoke.mjs` in `site/` after building it when changing the shared loader.

## Checks

Use `rtk` when installed. Run `bun run check` for Oxlint, Biome, types, build and tests. Run `bun run test:e2e` for browser and LAN flows. See [README](README.md) for setup. Report browser and device evidence separately.

<!-- deliver-code:start -->
## Deliver Code navigation

- Domain language: `CONTEXT.md`
- Current architecture: `docs/architecture.md`
- Durable decisions: `docs/adr/`
- Bounded designs: `docs/design/`
- Approved specifications: `docs/specs/`
- Local tickets and resume state: `.scratch/deliver-code/`
- Heavy research and source material: `../naive-art-mation.knowledge`
<!-- deliver-code:end -->
