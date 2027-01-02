# Zero to sheeeeep

Watch Pip grow from a skeleton into a painted wooden sheep. Sixty-six more sheep join him on a little round earth. The whole green ball rises beneath the flock, and the sheep bounce into place on its curved surface. The grass grows, the sun rises and the flock jumps together before settling down under the moon. The portrait film lasts about 31 seconds.

## Play the film

Run these commands in this folder. Vite uses the puppet SDK from `../../packages/puppet/src` and serves the three models from `../meadow/public`. This keeps the film and the SDK in the same checkout.

```sh
bun install --frozen-lockfile
bun run dev
```

Open the local address Vite prints. Click the film to pause or resume. Add `?t=24.7` to open it paused at Pip's leap. With reduced motion enabled, the film starts paused there too.

## Try animation level of detail

Append `?lod=1` to the preview address. The camera still moves at full speed and Pip gets a new pose every frame. Sheep at least eight scene units away update their joints at 15 Hz while standing still. They refresh immediately when they jump, land or come closer. The default preview, stills, inspections and film export keep full animation detail.

## Export a copy

The live page is silent. For the exported film, `audio/bgm.js` synthesises the music and `bun run bgm` writes it to `.scratch/bgm.wav`. With Naiveit and its browsers installed, run both commands below. The captions are part of the picture.

```sh
bun run bgm
naiveit film --take zero --audio .scratch/bgm.wav --out zero.mp4
```

## Change the film

In `src/timeline.js`, change `speed` to adjust the pace or edit the beat times and captions. The five colour keys in `src/day.js` set the sky and lighting. In `src/flock.js`, the slice in `flockLayout` selects 66 places around Pip for both the film and the landing page. Each sheep keeps its own place and jump time. Sheep with the same hat colour share a rig, and the renderer draws matching parts together.

The film uses the SDK’s `rigidBatch` for the flock and draws Pip separately. If a replacement model needs ordinary rendering, the helper returns `null` and the film gives each sheep a separate rig.
