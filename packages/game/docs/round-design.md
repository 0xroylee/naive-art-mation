# Design one playable decision

Write one line. “I want ___, but ___ threatens it. When I see ___, I can ___ or ___, risking ___.” Name the cost of each option and what a second attempt teaches. Pick one decision mechanic and at most one for feedback. Keep the simpler version if removing one element preserves the choice and its readability.

## Find one exercise

When available, run `bun scripts/context.mjs round.dodge` from the game root. Repeat with `--since <context-id>` to suppress unchanged rows. The ID covers four selected rows, JS/TS (including JSX and TSX), JSON, CSS and HTML under src and tests, plus index.html, package.json and tsconfig.json. Recheck assets, dependencies, environment and test evidence separately. Without the helper, search the action here, then its two-digit key. For other games match the decision directly. These are design prompts, not a list of shipped features.

| Action | Key | Exercise |
| --- | --- | --- |
| input.start | 09 | Can a silent first frame show what will bite? |
| input.steer | 04 | Compare a late tap with a drag across the same distance. |
| input.pause | 18 | Freeze during windup. Resume with the same escape time left. |
| input.retry | 14 | Retry during the reaction. Check gaze, controls and score. |
| round.dodge | 09 | Move after lock or risk staying. Try 13 for escape feedback. |
| round.win | 18 | Let the last escape resolve before celebrating. |
| art.warning | 09 | Hide labels. Can a viewer point at the locked lane? |
| art.canvas | 13 | Swap sprite sizes at the same edge clearance. |
| art.scene | 13 | Compare jaw contact and empty space with two rigs. |

## Mechanics

Adapted from [Gogna’s 20 mechanics](https://x.com/gognaa/status/2137959034422776174). Take one row into the prototype. Name a result that would disprove its value before tuning.

| Key | Mechanic | Choice and visible cost | Failure | Check |
| --- | --- | --- | --- | --- |
| 01 | Risk/reward | Leave cover for a richer pickup | Safe route pays as much | Compare expected haul including losses |
| 02 | Push your luck | Bank now or risk the pile for another turn | Always continue | Find stakes where banking wins |
| 03 | Combo | Chase the fading chain or break to dodge | Mashing sustains it | Compare spam with deliberate links |
| 04 | Perfect timing | Settle for safe or hit the tight beat | Frame rate picks winners | Replay just inside and outside both edges |
| 05 | Pick one of three | Read three offers and forgo two | One automatic pick | Change the threat and predict a different pick |
| 06 | Synergy | Save a spark for oil or spend it alone | Pair is mandatory | Clear solo and measure the paired bonus |
| 07 | Hard counters | Swap tools at the armor tell and lose time | Unwinnable draw | Check a reachable answer before each lock |
| 08 | One resource, two uses | Burn the last charge to dash or shield | One use dominates | Swap close and distant threats |
| 09 | Telegraphed danger | Read the locked target and spend travel time escaping | Blind rhythm wins | Compare rhythm, early tell and full cue |
| 10 | Power spike | Detour to fill a meter before a wave | No felt change | Compare actions to clear before and after |
| 11 | Comeback | While behind, risk a rescue dash | Losing on purpose pays | Compare intentional losses with clean play |
| 12 | Closing space | Give up loot to leave a shrinking zone | No reachable exit | Plot slowest legal path against closure |
| 13 | Near miss | Skim the edge for a flourish or take clearance | False close calls | Test hit, narrow escape and wide escape |
| 14 | Instant retry | Rematch while the mistake is fresh | Last tap leaks through | Time loss to control and check held input |
| 15 | Surprise reward | Investigate a glint at a time cost | Luck decides survival | Clear with the reward disabled |
| 16 | Race ghost | Follow the replay or gamble on a new line | Ghost drifts | Replay identical inputs at two frame rates |
| 17 | Hidden shortcut | Follow a clue off the safe path | Route requires guessing | Ask a new player to rediscover it |
| 18 | Tension/release | Rest during a lull or prepare early | Constant pressure numbs | Mark the first safe breath on replay |
| 19 | Tools open the world | Spend a tool to revisit a blocked path | Unlock is cosmetic | Compare reachable destinations before and after |
| 20 | Interacting systems | Lure a foe onto melting ice at personal risk | Cause is invisible | Disable heat, then ice, and predict each outcome |

## Stage the turn

Block a five-second shot at phone width. Establish desire through gaze, interrupt it with a threat, then let the player cause the punchline. Example: a hungry monster eyes a rabbit, fixes on its lane, bites empty air and recoils with startled eyes. On contact the rabbit freezes and the monster looks satisfied. Retry restores the opening pose. Show the two endings silently without text. Ask what each actor wanted, when to move and why the result changed.

Start with contrasting silhouettes and a readable line of sight. Check from the game camera with the thumb area covered. Pose anticipation, impact and recovery on the rules clock. Keep the marker visible, plant feet during contact and aim at the locked point even if the player moves. Animate a parent pivot for rigid models, keep clips local for rigs and test both. Mesh bounds, root motion and decorative recoil must never move the hit area.

## Replay a prior failure

- **SomenRush.** Anchor chopsticks between fingers and land at the rules target. Swap long and short arms. Inspect the contact frame for sliding and assert identical hits.
- **Soap Panic.** Replay the same busy seed with audio on, muted, then deferred. Compare event cost separately from frame p95. Verify sound still lands on the action.
- **The Quiet Commute.** Reuse a ticket, cast and station. Make the ticket a way out at the payoff. Ask a silent viewer which detail changed meaning.
- **DON’T SCROLL.** Compare fixed waits after swiping, stopping for a shadow, and resuming only when both eyes return to the TV. If all win, compare time to the same score and misses. A tie gives no evidence that watching both cues helps.

## Isolate the cause

Replay paired seeds with identical input limits at 30/60/120 Hz and realistic delays. Compare idle, random, rhythm, one visible cue and full visible cues. Log wins, time, score and near misses. For a dodge, compare reacting to warning onset alone with reading its location too. Keep hidden-state bots separate.

1. If outcomes drift, inspect input timestamps, pause, lock and collision boundaries first.
2. If blind or partial play ties full reading, vary one cost or timing window and replay. If only bots succeed, check cue size, occlusion and reaction time with new players.
3. If correct play feels wrong, align silent frames at lock, impact and reset. If slow, profile an uncaptured matched run on the same device, build mode, viewport and assets. Separate draw calls, UI writes, frame p95 and retry latency. Change one cost and recheck outcomes.
