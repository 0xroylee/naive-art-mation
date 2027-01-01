# Chomp!

Run `bun install` and `bun run dev`. Tap or drag outside the marked danger zone before the monster strikes. Survive for 15 seconds. Pause or retry using the on-screen buttons.

For agent navigation, start with [AGENTS.md](AGENTS.md). Use the [feature map](docs/feature-map.md) to find one action and [component boundaries](docs/components.md) to check who owns it.

Run `bun scripts/context.mjs round.dodge` for the owner, mechanic and check behind a dodge. If you still have the previous result, append `--since <context-id>` to skip unchanged text. Recheck assets, environment and test results separately. Use [the design guide](docs/round-design.md) to choose a different decision or stage a reaction.

Compare `first-lock` (follow the first warning then keep a steady rhythm), `alternate` (switch sides at every warning) and `cue` (read the marked lane). If their wins tie, compare the lowest sampled time margin for a successful escape in winning rounds, `minClearMs`. These are simulations. A tie can mean the extra information gives no advantage.

Edit src/rules.ts for timing and collision, src/art.ts for Canvas art, src/scene.ts for the Three.js scene and src/style.css for the interface. Update the rule checks and on-screen labels when intentionally changing the game. Keep private source images out of public/.

Run `bun run check` for simulation and `bun run build` to export dist/ for static HTTP hosting. Web Game Lab adds `naivemation asset import`, `naivemation playtest` and `naivemation dev --lan` from this directory.
