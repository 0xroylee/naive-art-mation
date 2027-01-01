# Game ownership

Use the prefix of a [player action](feature-map.md) to find its owner.

| ID | Owner | Rules and boundary |
| --- | --- | --- |
| input | src/main.ts, index.html, src/style.css | Route tap and drag through move. Pause on blur or hidden page. Reset the frame clock on resume and create a new round on retry. Keep button IDs and game data attributes aligned with naivemation playtest. |
| round | src/rules.ts, tests/check.mjs | Time is in seconds. Lock the target at warning start. At impact compare actual player center with the inclusive hit radius. Keep scoring independent of frame rate, render mode and asset size. Compare first-lock cadence, alternating on each warning and full cue play. minClearMs is the shortest observed safe lead before a strike across wins. |
| art | src/art.ts, src/scene.ts, src/settings.json, src/player.json | Canvas draws shared scenery and cues. Three.js poses 3D actors from art.ts#performancePose, including the last strike during recoil. Read timing and hit area from rules. Store only intended public assets in public/. Never derive hits from a model or animation. |
