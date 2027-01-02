# Zero to sheeeeep

Watch Pip grow from a skeleton into a painted wooden sheep. Sixty-six more sheep join him on a little round earth. The whole green ball rises beneath the flock, and the sheep bounce into place on its curved surface. The grass grows, the sun rises and the flock jumps together before settling down under the moon. The portrait film lasts about 31 seconds.

## Play the film

Run these commands in this folder. Vite serves the three models from `../meadow/public`.

```sh
bun install --frozen-lockfile
bun run dev
```

Open the local address Vite prints. Click the film to pause or resume. Add `?t=24.7` to open it paused at Pip's leap. With reduced motion enabled, the film starts paused there too.

## Export a copy

The live page is silent. For the exported film, `audio/bgm.js` synthesises the music and `bun run bgm` writes it to `.scratch/bgm.wav`. With Naiveit and its browsers installed, run both commands below. The captions are part of the picture.

```sh
bun run bgm
naiveit film --take zero --audio .scratch/bgm.wav --out zero.mp4
```

## Change the film

In `src/timeline.js`, change `speed` to adjust the pace or edit the beat times and captions. The five colour keys in `src/day.js` set the sky and lighting. In `src/sheep.js`, the slice in `populate` selects 66 places around Pip. Choose fewer places for a smaller flock.
