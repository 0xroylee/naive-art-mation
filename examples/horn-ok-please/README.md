# Tunak tunak bus

[Play on Cloudflare Pages](https://tunak-tunak-bus.pages.dev/) or press **Watch** for a demonstration. The bus starts with 13 riders on the roof. Each successful beat adds one more, speeds up the bus and nudges the band toward a faster tempo. Play until the last roof rider falls.

| Cue | Touch or mouse | Keys |
| --- | --- | --- |
| Left arrow | Tap the left half | F or ← |
| Right arrow | Tap the right half | J or → |
| Linked arrows | Keep the same side held down | Hold the matching key |
| Animal | Tap the horn pad or tap both halves within 60 ms | Space |

Aim for the moment the rings meet. Within 65 ms earns Excellent and within 110 ms earns Good. Each tick of a hold counts toward the combo. A miss resets the combo and drops 4% of the current roof, rounded to the nearest whole rider with a minimum of one. The 24 passengers inside the bus stay seated and never count toward the score.

At the repair stop, share your peak roof count, longest combo and distance or restart. Best scores stay in this browser. If taps consistently register 40 ms late, try `?offset=40`. Use a negative value for early taps.

## Run locally

After [toolkit setup](../../README.md#install), run these commands from the repository root.

```sh
(cd site && bun install --frozen-lockfile)
(cd examples/studio && bun install --frozen-lockfile)
cd examples/horn-ok-please
bun install --frozen-lockfile
bun run dev
```

The directory keeps its original name so existing links keep working. Studio’s browser worker compiles the [Sculta sources](art/world/) and character parts in memory. The cabin and first 24 roof riders use articulated bodies. The [upper tiers](src/cast/crowd.ts) grow with the crowd using instanced carvings. Rendering cost still grows with the crowd. See the [performance checks](PERFORMANCE.md) for shadow and high-DPI limits, startup and scorecard regressions.

The [rhythm chart](src/songs/ride.ts) shares a clock with the [live band](src/music/README.md). Try [brass](https://tunak-tunak-bus.pages.dev/?band=brass) or [drums](https://tunak-tunak-bus.pages.dev/?band=drums) in place of the default offbeat bass.

## Verify and publish

```sh
bun run check
../../bin/naiveit playtest
bun run build
test ! -e dist/song
```

The browser scenario drives 78 beats, waits for the roof to empty, restarts and checks a run without input. The film take `route` samples a perfect ride for one chart duration.

The game uses a standalone Cloudflare Pages project with direct uploads. After inspecting the output, publish just the static build from this folder with an authenticated Wrangler CLI.

```sh
bunx wrangler@4 pages deploy dist --project-name tunak-tunak-bus --branch main
```

The Naiveit landing page links to the production URL. It ships separately through the repository’s Pages workflow. The Vite build excludes `public/` so recordings and development packs stay local.
