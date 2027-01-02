# Carved cast review

Before integrating a new actor, review its silhouette, finish and acting against the [original lineup](../examples/studio/art/reference.png). Keep the comparison in the change review. A passing framing report alone cannot establish a style match.

![Original lineup beside the Elevator cast, then the clerk's glance, grip and spill, then Ken, the courier and the attendant](cast-review.webp)

## Finish quality

Use [Pip the sheep](../site/public/sheep.jpg) as the quality reference for every generated character. Compare the silhouette and expression at 320 px, then inspect a face close-up and the back. Look for deliberate variation in the surface, paint that follows the form, a distinctive handmade detail like Pip’s stitched cap and convincing contact between parts. Correct visible seams, floating accessories, lost eye highlights and featureless surfaces before approving a character. Keep the comparison with the review. A valid GLB alone cannot establish visual quality.

## Before animation

1. Choose a reference figure and identify the gesture, distinguishing proportion, prop and moving parts. For a returning figure, preserve the sculpt across scenes. The tea clerk uses the Elevator clerk’s long jaw, parting, brows and navy coat with a new reaching arm.
2. For a Studio character, run `naiveit character sheet NAME` and `naiveit character compare NAME` in its project. Inspect the front, profile, contact and reference together in `.scratch/characters/`. For other rigs, capture the actual model from its lineup and game cameras beside the same reference. Stop on floating facial features, generic proportions or an unreadable silhouette.
3. Use Studio’s `src/paint.ts` before posing. Keep the independent Elevator and skit copies identical. Check that pigment stays on the same surfaces through a turn and that shadows leave both pupils legible.

## Before integration

- Watch at 320 × 568 with sound off. Check the first cue, the decisive contact, both consequences and reset. A thumb must leave the eyes, hand, prop and aftermath visible. Run `naiveit playtest` and `naiveit critique --fail-on-findings` in the relevant story.
- For new carved cast entries, add a real comparison view in [the review test](../tests/cast-review.mjs). Include an actor-specific view if the actor is outside the shared manifest.
- [Build the arcade](advanced.md#build-the-arcade) and run `bun test --timeout 180000 ./tests/site.e2e.mjs`. Chromium writes `.scratch/cast-review.webp`. The top row pairs the reference with the live Elevator lineup. The middle row samples the Booth at 320 px. Studio close-ups and gestures appear below.
- Inspect the candidate even when the test passes. The test flags missing cast coverage and large local changes. It compares 80 px regions after downsampling by five, with a mean absolute RGB difference limit of 12 on a 0–255 scale. It cannot judge personality or small eye shifts.
- Record which reference and poses were reviewed, with any remaining misses. Only replace `docs/cast-review.webp` after reviewing a deliberate change. Rerun the test and keep the sheet with the corresponding sources. Never update the baseline automatically on failure.
