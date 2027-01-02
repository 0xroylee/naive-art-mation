# Naiveit website

Run these commands from this directory with Bun. The website has its own lockfile. It uses the editable Studio models and rig from the same checkout.

```sh
bun install --frozen-lockfile
bun run dev
```

Run `bun run build` for a static site in `dist/`. All assets use relative paths. Preview with `bunx vite preview`. The [Pages workflow](../.github/workflows/pages.yml) deploys this directory to [the live theatre](https://0xroylee.github.io/naiveit/) when the website or its Studio inputs change on main.

## Six things to try

The page is a painted hillside with three puppets and six buttons under the headline. Each button shows one panel.

1. Animate: Bow, Walk, Offer, Surprise and Reset.
2. Dress: take the cap, satchel or parcel off the attendant or the courier, or swap a face, hair or coat. The chips come from the Studio's wardrobe data, limited to the parts the theatre loads (see `stage.ts`). The boss is a single carving.
3. Move: a card for each gesture.
4. Throw: a button that throws the boss, with counts of boss tosses and catches.
5. Light: morning, noon, sunset and moon. The painted sun and the light on the wood follow the same number.
6. Make: prompts for setup, a new character and a new hat.

## Share a look

Open Dress, choose clothes for both puppets, then press **Copy a link to this look**. If copying is unavailable, copy the link from the address bar. Changing clothes leaves the address alone. Press the button again to share a new look.

The `look` query parameter stores the attendant first and the courier second. For example, `?look=v1.csc7.awu0` swaps their usual looks. Each group gives the face, hair and coat letters from `look.ts`, then a digit that adds up the cap (1), satchel (2) and parcel (4). Missing or invalid looks leave both puppets in their usual clothes.

## Example code

[Sheeeeeps on grass](../examples/meadow/README.md) pairs an eight-second film with its prompt and the jump function used in the scene. [The double shake](../examples/flair/shake.md) pairs a six-second cocktail shake with its actual stroke function. Each film starts muted on arrival unless reduced motion is on. The asset build packages the meadow source and GLBs into `public/meadow.zip` and the bartender source, Sculta carvings and rig into `public/shake.zip`. Refresh the film and poster in `public/` when the animation changes.

## Pick up the cast

The sign in the painting asks you not to throw the boss. Once you do, the word "don't" is struck out. The counter tracks each boss toss until Reset. Tap a head or a coat to get a reaction. Hold for 140 ms or pull up to lift a puppet. Swing it across the stage, let go gently or flick to throw. Press a puppet that is still in the air, or focus it and press Enter or Space, and that counts as a catch. Drag sideways across the backdrop to turn the cast. Keyboard users can focus a puppet and press Enter or Space to toss it. Reset restores the lineup. It leaves the clothes as you chose them.

Try the logo, the headline and the Make a puppet button as landing spots. A loose puppet turns toward its mark, walks back, then turns to face the audience. The physics runs in stage units and uses the existing Studio joints.

Drag the sun across the sky, or focus it and use the arrow keys. Drag it below the grass for the moon.

Record a clip captures up to 12 seconds of 1080 by 720 video locally. Pickups, tosses, catches and impacts add wooden sound effects to the recording. The stage stays silent. Choose Stop to preview early and unmute the preview to hear the clip. Browsers that cannot add audio still record video. The browser chooses MP4 or WebM. Save the file or use Share where the browser offers file sharing. Recording needs WebGL, canvas capture and MediaRecorder. The clip includes the rendered cast, the painting with its house-rule sign where the page shows one and, when a puppet leaves it, the logo, name, headline and button.

Without WebGL the painting shows a still of the cast, and only Make is offered.

## Behind the paint

The blackboard shows source from `play.ts`, `light.ts`, the Studio biped and character code, and the cap's Sculta recipe via Vite raw imports. Choosing a button, using a cue or lifting a puppet changes the selection. Choose a title to inspect it and copy it with its original formatting. The functions use the surrounding module state.

## Design standard and kit

[DESIGN.md](../DESIGN.md) at the repository root is the design standard. The kit shows every part of the page in every state, with its markup. Open it locally at `/kit.html` under the address `bun run dev` prints, or on the site at [naiveit/kit.html](https://0xroylee.github.io/naiveit/kit.html) once the change is on main. Nothing on the landing page links to it.

Three stylesheets divide the work:

- `tokens.css`: fonts and custom properties, and the night swap. Colours are defined here.
- `kit.css`: base elements and every reusable part, with their narrow-screen and reduced-motion rules.
- `style.css`: imports both, then only the landing page's layout.

`kit-sheet.css` lays out the kit page itself.

Check a design change with `bun run test` here, which includes `bun test ./design.test.ts` (DESIGN.md, the tokens, the palette, the brand table and the kit agree). Run `npx @google/design.md@0.5.0 lint DESIGN.md` from the repository root to check the format of the standard.

## Test and refresh artwork

Install the parent toolkit dependencies and its Playwright browsers first. Run `bun run test` here to build and check the panels, controls, copy actions, recording and fallback in Chromium and WebKit. No physical phones are required.

After changing the cast, logo or scenery, run `bun run brand` with the system zip utility available. This renders the actual stage on the painted scenery in Chromium and updates the still cast, banner and downloadable kit. Keep the still aligned with the live stage. The scenery is an SVG drawn in `scenery.ts`. Poses, gestures and shadows use Three.js.

The [brand guide](BRAND.md) documents the color and typography choices. The fonts are Darumadrop One, Shantell Sans and Gochi Hand. See [asset credits](../ASSETS.md) for source information.
