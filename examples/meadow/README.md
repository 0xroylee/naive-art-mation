# Sheeeeeps on grass

Run `bun install --frozen-lockfile` and `bun run dev` in this folder. Open the URL Vite prints. Click the picture to pause or resume. Reduced motion starts paused. The Three.js scene runs silently. The website film adds meadow sounds.

## Prompt

Make a sleeepy sheep in a floppy nightcap. Put 67 of them in greeeeeen grass. Let the wind ripple through the field and the sheeeeeps jump in a wave. Give Pip the biggest leap. Loop it in eight seconds.

## Change the wave

In `src/meadow.js`, each sheep gets a peak time from its position in the field. Reverse the sign of the x term to send the wave the other way. In `src/hop.js`, lower 10.6 for a longer hang time. Change the wind in `src/grass.js`. In its `tread` function, raise 0.6 to press a wider patch of grass under each sheep.

The three GLBs in `public/` contain the painted wooden hero, a lighter flock model and the windmill, poplar and cloud. Keep new artwork in the same naïve carved folk-art style. Run `bun run build` for a standalone site. With Naiveit and its browsers installed, run `naiveit film --take meadow --out meadow.mp4` for a silent portrait export.
