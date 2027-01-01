# The Flair Booth

A silent, one-button trick behind a wooden bar. Press **Start**, watch the pour, then press **Serve** once the bartender drops his throwing shoulder. He catches the spinning shaker, pops the lid, garnishes the open drink and slides it forward. Commit early and the lid lands on his head, the cherry on his nose and the drink on his tie. **Replay** starts a fresh round.

## Run a copy

Copy this folder, then run `bun install --no-save` and `bun run dev` inside it. The build compiles both Sculta sources to `public/models/`. Restart the server after editing a model. Run `bun run build` for a portable site in `dist/`.

## Direct the trick

- [bartender.sculta](art/bartender.sculta) adapts the clerk’s long jaw and the lineup’s curled moustache. The cuff, elbow, three hand shapes and marked grip points belong to the carved figure. [props.sculta](art/props.sculta) keeps the bottle, tin, cap and cherry separate.
- [script.ts](src/script.ts) sets the first safe press at 2,100 ms. An early press commits the mishap while the windup continues. Waiting holds the dropped shoulder until you press.
- [stage.ts](src/stage.ts) poses the painted figure from elapsed time and the input timestamp. The editable [hand solver](src/hands.ts) seats the palm before fitting the sleeve. [Choreography](src/choreo.ts) drives the stream, flights, recoil and cap attachment.
- [main.ts](src/main.ts) exposes `window.naivemationStory.inspect(beat)` and `window.naivemationStory.render(take, timeMs)`. Render returns a clean PNG data URL for any frame.

## Verify and film

Run `bun run check` for socket, prop, continuity and reverse-seek checks. With Web Game Lab on your PATH, run `naivemation playtest` to exercise both endings and replay at 390 × 844 in touch Chromium and 320 × 568 in pointer WebKit. Captures go in `.scratch/playtest/`. Run `naivemation critique --fail-on-findings` to check the named beats against the controls and thumb area.

With FFmpeg installed, export silent 1080 × 1920 takes to unused paths.

```sh
naivemation film --take serve --out .scratch/serve.mp4
naivemation film --take mishap --out .scratch/mishap.mp4
```
