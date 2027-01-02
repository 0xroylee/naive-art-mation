# The Flair Booth

A silent, one-button trick behind a wooden bar. Press **Start**, watch the pour, then press **Serve** once the bartender drops his throwing shoulder. He catches the spinning shaker, pops the lid, garnishes the open drink and slides it forward. Commit early and the lid lands on his head, the cherry on his nose (or the olive over one eye) and the drink on his tie. **Replay** starts a fresh round.

## Run a copy

With Web Game Lab on your PATH, run `naiveit create my-bar --scene flair`, then `cd my-bar` and `naiveit dev`. If you copied this folder manually, run `bun install` and `bun run dev` inside it. The build compiles both Sculta sources to `public/models/`. Restart the server after editing a model. Run `bun run build` for a portable site in `dist/`.

## Remix and share

After either ending, choose **Save still** for a clean 1080 × 1920 PNG or **Remix** to change the trick. **Play remix** starts immediately. Close to keep the current ending.

**Copy link** uses the draft settings. Append `#v1.burgundy.olive.late` to the preview URL to try a burgundy vest, a pimento olive and a shoulder drop at 2,400 ms. **Copy JSON** gives the same [recipe](src/recipe.ts) as data.

```json
{"v":1,"vest":"burgundy","garnish":"olive","cue":"late"}
```

Choose emerald or burgundy, cherry or olive, and early (1,800 ms), normal (2,100 ms) or late (2,400 ms). An unknown fragment shows a notice and plays the original `#v1.emerald.cherry.normal`. If clipboard access fails or takes longer than three seconds, copy from the selected field.

## Direct the trick

Run `bun scripts/context.mjs acting.remix` or `bun scripts/context.mjs capture.share` to locate the source and checks for one [action](docs/feature-map.md). Append `--since <context-id>` to skip unchanged context.

- [bartender.sculta](art/bartender.sculta) adapts the clerk’s long jaw and the lineup’s curled moustache. The cuff, elbow, three hand shapes and marked grip points belong to the carved figure. [props.sculta](art/props.sculta) keeps the bottle, tin, cap, cherry and olive separate.
- [script.ts](src/script.ts) retimes the pour and windup together so the shoulder drops on the first safe frame. An early press commits the mishap while the windup continues. Waiting holds the dropped shoulder until you press.
- [stage.ts](src/stage.ts) poses the painted figure from elapsed time and the input timestamp. The editable [hand solver](src/hands.ts) seats the palm before fitting the sleeve. [Choreography](src/choreo.ts) drives the stream, flights, recoil and cap attachment.
- [main.ts](src/main.ts) exposes `window.naiveitStory.inspect(beat)` and `window.naiveitStory.render(take, timeMs)`. Open `?naiveit=critique#v1.burgundy.olive.late` or `?naiveit=film#v1.burgundy.olive.late` to use the recipe with these hooks. Render returns a clean PNG data URL for any frame.

## Verify and film

Run `bun run check` for socket, prop, continuity and reverse-seek checks. With Web Game Lab on your PATH, run `naiveit playtest` to exercise both endings and replay at 390 × 844 in touch Chromium and 320 × 568 in pointer WebKit. Captures go in `.scratch/playtest/`. Run `naiveit critique --fail-on-findings` to check the named beats against the controls and thumb area.

With FFmpeg installed, export 1080 × 1920 takes with sound to unused paths. The game stays silent during live play. Edit `soundtrack(take)` in [main.ts](src/main.ts) for the pour, catch and spill or [shaker.ts](src/shaker.ts) for the ice hitting the tin. Both use [foley.ts](src/foley.ts) to mix the take. Add `--audio <file>` to mix in local audio.

```sh
naiveit film --take serve --out .scratch/serve.mp4
naiveit film --take mishap --out .scratch/mishap.mp4
```
