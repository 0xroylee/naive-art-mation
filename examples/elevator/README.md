# The Last Elevator · 最後一班電梯

A tired office worker, a bag of dog biscuits, and a terrier with an excellent nose. The elevator takes 36 seconds to reach the top floor, plus however long you spend choosing. It plays silently with English, Traditional Chinese, or Japanese captions.

## Ride

Run `bun install --no-save` and `bun run dev` in this folder. Select **Step inside**. Watch Ken's shoulder and the dog's muzzle. Hide the bag or pretend to sleep, then decide whether to offer a biscuit. Each decision holds until you choose. Pause freezes the ride, and **Next scene** jumps to the next decision or ending.

## Direct another ride

- Edit the five Sculta actors in `art/`. Restart the build after sculpting. The guard and clerk bow on opposite landings.
- In `src/stage.ts`, place the actors and edit camera positions. The rider's grip and dog's mouth give the biscuit its start and end points.
- In `src/room.ts` and `src/scenery.ts`, adjust the elevator layout, panels, dial, lighting and door travel.
- In `src/director.ts`, set cue times, camera cuts, choice gates and branches. Pose controls live in `rider.ts`, `ken.ts` and `dog.ts`. A walk cycle takes the rider 72 cm. Time is in milliseconds at the script boundary and seconds within the sampled tracks.
- Change captions and controls in `src/lines.ts`. The three columns are Traditional Chinese, Japanese and English.

## Compare the cast

Open `?lineup` on the preview URL to view the five actors at their resting heights. The orthographic camera keeps the floor and scale fixed. The same Sculta models, joint controllers and painted finish appear in the elevator. The terrier turns sideways to show its muzzle and tail.

Check shoulder width against total height with the arms posed. Compare the spaces between the jacket, cuffs and trouser legs. Then inspect the elevator's warning, false turn and biscuit transfer at 320 px. A prop can change the outline even when the skeleton is correct.

The shared finish in `src/paint.ts` uses a seeded brush texture and height-dependent pigment. It attaches texture coordinates before posing so the grain moves with the parts. Keep subtle surface variation on large areas. Reserve relief for features that change the outline or catch the light.

### Adjust the terrier

Open `?lineup&dogHead=1.2&dogBody=0.8&dogLegs=1.2` to check the silhouette. Remove `lineup&` for the same terrier in the ride. The three multipliers control head size, shoulder-to-hip length and leg length. Each defaults to 1 and accepts 0.8 to 1.2.

## Verify and export

Run `bun run check` to sample all three takes at 30 fps and check limb lengths and reset. Run `naivemation playtest` for touch and pointer replays and `naivemation critique --fail-on-findings` for named screen-space markers.

With FFmpeg installed, run `naivemation film --take treat --out .scratch/treat.mp4`. The three picture-only takes are `treat`, `nap` and `sneeze`. The first uses Hide then Offer. The others use Sleep then Stay or Hide then Stay. Each exported take uses the same camera and acting as the corresponding route without pausing for choices.
