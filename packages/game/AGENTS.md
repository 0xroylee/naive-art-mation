# Chomp! game

Run from the directory containing this file. Read one [player action](docs/feature-map.md) and its prefix in [component boundaries](docs/components.md).

```sh
rg -F '| round.dodge |' docs/feature-map.md
rg -F '| round |' docs/components.md
```

Follow the named entry and check. Reuse unchanged context. Skip builds, dependencies, media and scratch logs unless needed. Keep this file stable and revise affected rows when behavior changes.

Use `bun run check` for rules, `bun run build` for export and `naivemation playtest` for mobile browser controls when installed. Distinguish browser checks from phone tests.
