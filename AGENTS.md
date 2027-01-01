# Web Game Lab

Bun monorepo. Edit `packages/cli/src/` for the Effect CLI and `packages/game/` for new games. Existing games are independent copies. For gameplay start at [packages/game/AGENTS.md](packages/game/AGENTS.md).

## Load only what changes

From this root, find one action in [features](docs/feature-map.md), then its ID prefix in [components and boundaries](docs/components.md). Example:

```sh
rg -F '| asset.import |' docs/feature-map.md
rg -F '| asset |' docs/components.md
```

Follow the named source and check. Reuse unchanged context. Skip dependencies, builds, media, lockfiles and scratch logs unless directly relevant. Keep this prefix stable. Update affected rows when contracts change.

## Character creation

Use [character-direction](skills/character-direction/SKILL.md) for cast work. Start with a scoped brief, the reference lineup and selected entries from the [studio manifest](examples/studio/src/manifest.json). Review a single contact sheet before integrating animation. Keep the same builder through corrections.

## Checks

Use `rtk` when installed. Run `bun run check` for Oxlint, Biome, types, build and tests. Run `bun run test:e2e` for browser and LAN flows. See [README](README.md) for setup. Report browser and device evidence separately.
