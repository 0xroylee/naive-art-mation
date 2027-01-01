# The Flair Booth player actions

| ID | Action | Visible result | Edit | Verify |
| --- | --- | --- | --- | --- |
| acting.tell | Wait for the throwing shoulder to drop | The bartender holds the tin low until you press Serve | `src/script.ts`, `src/stage.ts` | `tests/playtest.ts`, naivemation critique --beat tell |
| acting.mishap | Press before the drop | The lid becomes a hat, the tie gets wet and the garnish lands on his face | `src/script.ts`, `src/stage.ts`, `art/props.sculta` | `tests/rig.ts`, `tests/playtest.ts` |
| acting.serve | Press after the drop | The tin crosses the bar and the garnish settles on the drink | `src/script.ts`, `src/stage.ts`, `art/props.sculta` | `tests/rig.ts`, `tests/playtest.ts` |
| acting.retry | Press Replay | The bartender resets with a dry tie | `src/main.ts`, `src/stage.ts` | `tests/playtest.ts` |
| acting.remix | Change the vest, garnish and shoulder drop after either ending | Play remix starts a new trick with those settings. Close keeps the ending. | `src/recipe.ts`, `src/main.ts`, `src/script.ts`, `src/stage.ts`, `art/props.sculta` | `tests/rig.ts`, `tests/playtest.ts` |
| capture.share | Copy a link or JSON from Remix | The link opens a fresh challenge. The JSON records the same settings. | `src/main.ts`, `src/recipe.ts` | `tests/rig.ts`, `tests/playtest.ts` |
| capture.poster | Save an ending still | A clean 1080 × 1920 PNG downloads and the current ending stays in view | `src/main.ts`, `src/stage.ts` | `tests/playtest.ts` |
