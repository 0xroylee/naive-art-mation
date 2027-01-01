# First round in a generated game

This extends [Web Game Lab](web-game-lab.md) for newly generated projects. Existing copies remain independent. Keep the 2D starter, existing controls, scoring, local asset imports and static export compatible.

## Creator

Start with one decision. Find the cue, cost, test and a reason to retry without loading every design reference. The on-demand guide covers the 20 patterns in [Gogna’s post](https://x.com/gognaa/status/2137959034422776174). Choose patterns that change what the player does. Reuse evidence only when the relevant inputs are unchanged.

## Player

Generate a 3D game, start on a narrow screen with sound off, and leave the marked lane. The monster commits to the visible target, strikes the empty lane and reacts. Stay still at the next warning and see why the run ended. Retry immediately and survive the round. The win should look different from the loss. A new run clears the last pose, target and score. Imported players use the same contact rules.

## Proof

- Exercise normal controls on the built game. Inspect warning, contact, recovery and end poses. Check pause, resize, retry and both renderers.
- Compare fixed seeds at 30, 60 and 120 Hz. Include a player ignoring part of the cue. If several strategies win consistently, compare the cost of doing so.
- Compare equivalent runs with unchanged inputs and viewport. Count redundant work separately from frame intervals. Recheck after a size change. Report browser and physical phone results separately.
- Keep cached input, uncached input and output counts separate. A smaller reference, fewer operations or a successful automated replay alone cannot establish session savings, GPU speed or player preference.
