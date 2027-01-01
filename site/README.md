# Naive Art Mation website

Run these commands from this directory with Bun. The website has its own lockfile. It uses the editable Studio models and rig from the same checkout.

```sh
bun install --frozen-lockfile
bun run dev
```

Run `bun run build` for a static site in `dist/`. All assets use relative paths. Preview with `bunx vite preview`. The [Pages workflow](../.github/workflows/pages.yml) deploys this directory to [the live theatre](https://0xroylee.github.io/naive-art-mation/) when the website or its Studio inputs change on main.

## Pick up the cast

Click the moustache in the headline to break the house rule. The counter tracks each boss toss until Reset. Tap a head or a coat to get a reaction. Hold for 140 ms or pull up to lift a puppet. Swing it across the stage, let go gently or flick to throw. Catch it again in midair. Drag sideways across the backdrop to turn the cast. Keyboard users can focus a puppet and press Enter or Space to toss it. Reset restores the lineup.

Try the logo, the headline and the Make a puppet button as landing spots. A loose puppet turns toward its mark, walks back, then turns to face the audience. The physics runs in stage units and uses the existing Studio joints.

Record captures up to 12 seconds of silent 1080 by 720 video locally. Choose Stop to preview early. The browser chooses MP4 or WebM. Save the file or use Share where the browser offers file sharing. Recording needs WebGL, canvas capture and MediaRecorder. The clip includes the rendered cast, theatre and illustrated landing surfaces.

## Read the script

View code opens Behind the curtain. It shows the current TypeScript functions from `play.ts` and the Studio biped via Vite raw imports. Lift a puppet, release it or use a stage cue to change the selection. Choose a function to inspect it and copy it with its original formatting. The functions use the surrounding module state.

## Test and refresh artwork

Install the parent toolkit dependencies and its Playwright browsers first. Run `bun run test` here to build and check the controls, copy actions, downloads and fallback in Chromium and WebKit. No physical phones are required.

After changing the cast, logo or theatre, run `bun run brand` with the system zip utility available. This renders the actual stage in Chromium and updates the still cast, banner and downloadable kit. Keep the still aligned with the live stage. The stage image is a static backdrop. Poses, gestures and shadows use Three.js.

The [brand guide](BRAND.md) documents the color and typography choices. See [asset credits](../ASSETS.md) for source information.
