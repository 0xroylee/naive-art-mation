# Naiveit website

Run these commands from this directory with Bun. The website has its own lockfile. It uses the sheep and scenery models from the meadow example in the same checkout.

```sh
bun install --frozen-lockfile
bun run dev
```

Run `bun run build` for a static site in `dist/`. All assets use relative paths. Preview with `bunx vite preview`. The [Pages workflow](../.github/workflows/pages.yml) deploys this directory to [the live page](https://0xroylee.github.io/naiveit/) when the website or its shared inputs change on main.

## The flock

Sixty-seven carved sheep stand on a small round earth.

- Choose Morning, Noon, Sunset or Moon. The painted sun and the light on the wood follow the same number.
- Drag the sun across the sky, or focus it and use the arrow keys. Drag it into the bottom quarter of the painting or choose Moon for night.
- Tap a sheep by day to start a wave of jumps. On the keyboard, focus «Poke the flock» and press Enter or Space to start the wave at Pip.
- Lift a sheep with a mouse or a finger. Carry it left, right, back or forward over the grass. Flick to throw it. Press it in the air to catch it.
- On a phone, a quick vertical swipe over a sheep scrolls the page. Once you hold a sheep, the page stays put.
- At night the sheep lie down. You can still catch one. Taps do nothing.
- With reduced motion the flock stays still, time changes are immediate and poking and catching are off.
- Choose «Make yours» to open «Your first puppet». Copy the Install command for a local starter or paste the Agent prompt into Codex or Claude Code in an empty folder. The other two prompts start a character or add a hat. Copy also works where the browser refuses the Clipboard API, as in-app browsers and plain http pages do. If copying fails anyway, the text is selected and the button says which keys to press.

Without WebGL, or if a model fails to load, the painting shows a still of the flock and the line «The live flock is unavailable. Reload in a browser with WebGL enabled.»

## Catch a sheep

Hold for 140 ms to lift a sheep. Moving 7 px also lifts it, in any direction with a mouse or sideways with a finger. A press on a flying or walking sheep catches it at once. Several sheep can walk at once while one is held or flying.

Drag up to carry the sheep farther back. Drag down to bring it closer. Drag sideways to move it left or right. Keep pushing up past the top of the hill. The sheep stops just behind the last visible row.

Flick to throw it low over the grass. It bounces at the edges. Release speed is limited to 8 scene units per second. The sheep drops without a throw if you press Escape, the page loses pointer capture or the window loses focus.

After landing it squats, turns and walks home along the shortest arc on the globe. It walks at 1.2 units per second, speeding up for long trips to finish walking in 3.4 seconds. Neighbours at home step aside as it passes and slide back into place. Two walking sheep do not avoid each other. At night it stands up for the walk and lies down again at home.

## Example code

[Sheeeeeps on grass](../examples/meadow/README.md) pairs an eight-second film with its prompt and the jump function used in the scene. [The double shake](../examples/flair/shake.md) pairs a six-second cocktail shake with its actual stroke function. Each film starts muted on arrival unless reduced motion is on. The asset build packages the meadow source and GLBs into `public/meadow.zip` and the bartender source, Sculta carvings and rig into `public/shake.zip`. Refresh the film and poster in `public/` when the animation changes.

## How it is built

- `main.ts` connects the painting and the flock, handles the fallback and runs the prompts and films.
- `flock.ts` places the models on the sphere, finds the nearest sheep under the pointer and draws the scene.
- `flight.ts` follows the pointer across a shell above the grass. It works out the throw, bounce and landing.
- `walk.ts` turns the sheep, walks it home and moves its neighbours aside.
- `catch.ts` handles pointer presses, drags, taps and cancellation.
- `light.ts` connects the sun and time buttons to the sky and the lights on the flock.
- `scenery.ts` draws the sky, stars, sun, moon, clouds and birds in SVG.
- `models.ts` optimizes the flock and scenery for the page, keeping the full-detail source models in the downloadable meadow project. Pip uses a separate copy of the flock rig with shared geometry.

The page preloads both models while the renderer downloads. The transparent still stays in place until the first live frame. Each example waits until its video is in view to request the poster. With reduced motion, the visitor starts playback manually.

The scene imports `flock.js` and `globe.js` from `../examples/zero-to-sheep/src/` and `meadow.ts` and `dispose.ts` from `../packages/puppet/src/`. The sheep share `../examples/meadow/src/hop.js` with the first code listing.

The renderer measures the mean frame interval over 30 frames after 10 warm-up frames. Above 24 ms it drops one quality level. It turns off shadows, then sets the pixel ratio to 1, then stops the idle loop. Waves, time changes and catches still work at the last level.

| Canvas attribute | Values |
| --- | --- |
| `data-flock` | `awake`, `jumping`, `asleep` |
| `data-quality` | `full`, `no-shadows`, `low`, `still` |
| `data-sheep` | `home`, `held`, `flying`, `walking` |
| `data-sheep-at` | Body position `x,y` of the held or flying sheep, otherwise the most recently landed walker. Absent at home. |
| `data-pip` | Pip's home position `x,y`. |

Both positions are fractions from 0 to 1, measured right and down from the top left of the canvas.

## Design standard and kit

[DESIGN.md](../DESIGN.md) at the repository root is the design standard. The kit shows the reusable parts and their markup. Open it locally at `/kit.html` under the address `bun run dev` prints, or on the site at [naiveit/kit.html](https://0xroylee.github.io/naiveit/kit.html) once the change is on main. Nothing on the landing page links to it.

Three stylesheets divide the work:

- `tokens.css`: fonts and custom properties, and the night swap. Colours are defined here.
- `kit.css`: base elements and every reusable part, with their narrow-screen and reduced-motion rules.
- `style.css`: imports both, then sets the landing page's layout and pointer rules.

`kit-sheet.css` lays out the kit page itself.

Check a design change with `bun run test` here, which includes `bun test ./design.test.ts` (DESIGN.md, the tokens, the palette, the brand table and the kit agree). Run `npx @google/design.md@0.5.0 lint DESIGN.md` from the repository root to check the format of the standard.

## Test and refresh artwork

Install the parent toolkit dependencies and its Playwright browsers first. Run `bun run test` here to check lighting, design and sheep handling, then build the site. Chromium and WebKit check the live flock, reduced motion, time controls, prompts, films, downloads, fallback and kit. Chromium also checks clipboard contents with and without clipboard permission, the wave, a throw and a catch in the air. No physical phones are required.

After changing the flock, logo or scenery, run `bun run brand` with the system zip utility available. Chromium renders the flock at noon for `public/banner.png` and the transparent still `public/flock.webp`. The script rebuilds `public/brand-kit.zip`. Keep the still aligned with the live flock. The scenery is an SVG drawn in `scenery.ts`. Poses and shadows use Three.js.

The [brand guide](BRAND.md) documents the color and typography choices. The fonts are Darumadrop One, Shantell Sans and Gochi Hand. See [asset credits](../ASSETS.md) for source information.
