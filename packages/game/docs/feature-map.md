# Player actions

Look up the ID prefix in [components and boundaries](components.md). Paths are relative to the game folder.

| ID | Actor and action | Observable result | Entry point | Evidence or check | Related IDs |
| --- | --- | --- | --- | --- | --- |
| input.start | Player taps Run | Round starts with centered player and zero score | `src/main.ts#begin` | naivemation playtest | `input.retry` shares begin |
| input.steer | Player taps or drags | Character moves toward the selected lane | `src/main.ts#steer` | naivemation playtest | `round.dodge` uses actual position |
| input.pause | Player pauses or leaves the page | Time stops until Resume | `src/main.ts#pause` | naivemation playtest for pause, manually switch tabs for background | `input.start` |
| input.retry | Player retries after a hit or victory | New pattern clears score, warning and poses | `src/main.ts#begin` | naivemation playtest | `input.start` |
| round.dodge | Player leaves the marked lane before impact | Dodge scores once, contact ends the run | `src/rules.ts#advance` | `tests/check.mjs` | `art.warning` shows the locked lane |
| round.win | Player survives the countdown | Victory freezes the score and offers another round | `src/rules.ts#advance` | `tests/check.mjs`, naivemation playtest | `input.retry` |
| art.warning | Player watches the attack | Marked lane and ring show where and when to move | `src/art.ts#drawWorld` | Inspect naivemation playtest warning screenshot | `round.dodge` |
| art.canvas | Player runs in 2D | Default or imported sprite moves on the board | `src/art.ts#drawRabbit` | Inspect ready and warning screenshots | `input.steer` |
| art.scene | Player runs in 3D | Gaze holds on the marked lane. A miss recoils, a hit squashes the runner and victory lifts them. GLBs play an available clip | `src/scene.ts#createScene` | Compare naivemation playtest locked, miss, recoil, lost, won and reset with a rigid and animated GLB | `input.steer` |
