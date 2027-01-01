# The handoff player actions

| ID | Action | Visible result | Edit | Verify |
| --- | --- | --- | --- | --- |
| acting.tell | Watch before passing | Pupils lead, then the clerk drops his shoulder | `src/script.ts`, `src/stage.ts` | `tests/playtest.ts`, naivemation critique --beat tell |
| acting.spill | Pass before the shoulder drops | Lids flash shut, the cup tips and the tie stays wet | `src/script.ts`, `art/clerk.sculta`, `src/stage.ts` | `tests/playtest.ts`, `tests/rig.ts` |
| acting.handoff | Pass after the shoulder drops | The cup settles into the clerk's grip | `src/script.ts`, `src/rig.ts`, `src/stage.ts` | `tests/playtest.ts`, `tests/rig.ts` |
| acting.retry | Tap Try again | The cup returns, the tie dries and the tell starts over | `src/main.ts`, `src/script.ts` | `tests/playtest.ts` |
| acting.remix | Change the tie and cue after an ending | Play a fresh round with the selected timing or close to keep the original ending | `src/main.ts`, `src/recipe.ts`, `src/script.ts`, `src/stage.ts`, `src/story.ts` | `tests/playtest.ts`, `tests/rig.ts` |
| capture.share | Copy a challenge link or recipe | The link opens a fresh choice with the selected settings. The JSON records the same settings. | `src/main.ts`, `src/recipe.ts` | `tests/rig.ts`, `tests/playtest.ts` |
| capture.poster | Save the ending still | A clean 1080 × 1920 PNG downloads | `src/main.ts`, `src/stage.ts` | `tests/playtest.ts` |
