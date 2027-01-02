# The last word

Ken is about to make an objection. A sneeze interrupts him and leaves half his moustache hanging at the wrong angle.

## Build a character

The studio opens on Ken. Choose **courier** in Cast to work with the adjustable biped. From a new parent directory with the toolkit on your PATH, create a standalone project.

```sh
naiveit character create postie --base courier
cd postie
naiveit character inspect postie
naiveit character sheet postie
naiveit character compare postie
naiveit character check postie
naiveit playtest
bun run dev
```

Use `--base attendant` for the night station uniform. In the studio, try `?actor=attendant` or choose individual head, hair and outfit parts.

The new directory owns the editable Sculta files, TypeScript, instructions, and recipe. Use `naiveit cast list` for examples and `naiveit parts list` for compatible parts. The `courier` and `clerk` presets use the same adjustable body. The clerk preset lengthens the limbs and removes the postal kit. The dedicated elevator clerk is a separate sculpt.

In **Cast**, move **Build** from 0% to 100% to make a stout version of the same figure. **Save recipe** stores the slider as `build` from 0 through 1. If you leave it out, the figure keeps its original build of 0. Ken and the terrier have no Build slider.

Edit `src/recipe.json` for permanent choices. The four biped scales range from 0.9 to 1.1. The cap, satchel and parcel are optional. The sliders and checkboxes preview variations. Save recipe downloads a JSON file you can put in `src/recipe.json`. Watch story carries the preview settings in its URL. The CLI renders the saved recipe. The catalog in `src/manifest.json` maps the body and accessories to their source files. Keep the pivot names when editing.

Review the contact sheet under `.scratch/characters/` before changing timed motion. Compare the hat tilt, stride, knees and hand contact to the supplied reference. Test the smallest arms with the widest shoulders. Check the silhouette at 320 px. The original reference PNG is provided for local art direction.

## Build a terrier

Run `naiveit character create rex --base terrier`, then enter `rex` and run `bun run dev`. Try Rest, Walk, Sit, Beg and Sniff. In Cast, change head size, body length or leg length from 80% to 120% and pick a finish. Save the downloaded recipe as `src/recipe.json`. For carving changes edit `art/dog.sculta` and keep its pivots.

Run `naiveit character sheet rex` to check the profile and paw placement. The comparison lineup, wardrobe, Workshop and cap tools are for people.

## Try a style and export for a game

In Cast, choose **Proof saved recipe** or open the Studio address with `?sculpt` appended. The browser builds the puppet from the saved recipe and Sculta files. Select a style, then **Save PNG** for three views or **Save GLB** for the jointed model. Use `?sculpt=felt` to link directly to a style.

The CLI uses the same generator. Run `naiveit browsers` once to install Chromium. Replace `postie` with your character ID.

```sh
naiveit character proof postie --style felt
naiveit character export postie --style felt --out postie.glb
```

Choose `carved-wood`, `clay`, `felt` or `vintage-toy`. Set `style` in the recipe to reuse a choice without a flag. The default is `carved-wood`. Open the PNG in `.scratch/characters/` to review the face and clothing. The game model keeps the visible parts, named joints and sockets. Drive them with your game's animation code.

## Carve a cap

Choose the courier, select **Carve** and adjust **Brim depth** and **Crown height**. The close-up tracks the head through **Bow**. The hatband and head socket stay fixed. Use **Restore cap** to return to the dimensions in the local file.

**Download GLB** saves the cap model. **Save Sculta** saves the editable geometry source. The preview uses the same paint as the other parts. The exported GLB has the base materials. Use `paintCast` on load for the brushed finish. The recipe and Watch URL describe the actor and performance. To persist the sculpt, replace `art/cap.sculta` with the downloaded source and restart the preview or rebuild.

The Carve panel loads the local Sculta worker and WebAssembly on demand. A failed edit leaves the last working cap in place. Adjust a slider to retry. Keep the two scale definitions in the source when hand editing.

## Open the studio

Run `bun install --no-save` and `bun run dev` from this directory. Open the printed URL. Use the beat buttons or drag the timeline. **Watch story** opens the performance with the current controls in the URL. Tap the picture to pause or replay. **Save still** exports a 1080 × 1920 PNG with the skeleton hidden.

- **Cast** changes head size, shoulder spacing and the grain on the painted wood.
- **Skeleton** overlays the joints and bones. Watch the elbow bend during Recovery.
- **Acting** offsets the eyes. At Feint the head turns while the shoulder stays raised.
- **Light** selects morning, noon, sunset, moonlight, interior, theatre or lantern light and adjusts the key elevation. Outdoors, Sun / moon direction moves the disc and shadow together. The painted sky compresses the vertical range to keep the disc in frame. A point at height h casts a shadow of length h / tan(elevation) on level ground. Each shoe has a separate contact shadow that fades as the foot lifts. **Ground** replaces the boards with a meadow. Grass leans away from a planted shoe, stands again under a lifted one and takes the tint of the chosen light. Set `"ground": "meadow"` in `src/recipe.json` to open Studio and render films on grass. Character sheets keep their plain floor.
- **Camera** switches the scripted cuts to a fixed full figure or close-up and lets you orbit the character.

Edit the sculpt in [ken.sculta](art/ken.sculta) and restart the preview to rebuild it. The sculpt uses millimetres with Z up. The exported scene uses metres with Y up. The 1.60 m puppet has a broad jacket, independent eyes and brows, separate moustache halves and fixed-length arm segments. The hand follows a point near the turned moustache. Both shoes stay planted.

## Check the performance

Run `bun run check` for motion and proportion checks. With the Web Game Lab CLI and its browsers installed, run `naiveit playtest` for the studio and watch views. Use `naiveit critique --fail-on-findings` to check eye markers and the hand in wide shots. These markers check framing. Inspect the rendered face and shoulder for occlusion.

Run `naiveit film --take performance --out .scratch/ken.mp4` with FFmpeg installed to render the default silent six-second cut. Studio edits travel in the watch link. To change the default film, edit the initial controls in `index.html` and the timing in `src/main.ts` and `src/motion.ts`.

## Toss the mail

To compare finishes, select **Courier** and choose **Weathered** in **Cast → Finish**. In **Acting**, select **Mishap** and enable **Impact lines in Mishap**. Tap **Bump**, then **Crooked**, then **Bump** again. Toggle the lines or change the finish while paused. **Save recipe** stores the finish and impact preference. Replace `src/recipe.json` with that file to keep them across builds. **Watch story** also carries the selected action and lighting.

Choose **Attendant** in Cast and **Bartender** under Head. For a saved character, use the attendant base and set `"head": "bartender-face"` and `"cap": true` in `src/recipe.json`. Under Acting choose **Toss** or **Mishap**. Each action runs for 3.6 seconds. Both supply the parcel and Mishap also supplies the cap. Returning to Performance restores your accessories and the original hands.

| Beat | Toss | Mishap |
| --- | --- | --- |
| Glance at 0.25 s | Eyes lead the throw | The same tell, with less time to prepare |
| Release | Left grip opens at 0.90 s | Mail slips free at 0.56 s |
| Contact | Right grip catches at 1.70 s | The parcel bumps the brim and the eyes blink |
| Aftermath | The open right palm presents the mail | The cap and moustache sit crooked |
| Return | Both hands meet for the reset | The cap settles back on the crown |

Edit [the hands](art/hands.sculta) at the cuff socket and parcel target of each pose. Studio mirrors the sculpt onto the opposite wrist. Keep the separate eye, pupil, brow and moustache pivots on [the portrait](art/bartender-face.sculta) so the driver can move them independently.

The original Studio films these two takes with the bartender. A generated character project films its own saved recipe.

```sh
naiveit film --take toss --out .scratch/toss.mp4
naiveit film --take mishap --out .scratch/mishap.mp4
```

## Workshop

Open **Workshop ↗** or append `?workshop` to the Studio URL. The seven stages reconstruct the base courier from its visible meshes, rig pivots and authored bow. Scrub, turn or explode the figure. Select a carved part on the canvas or in the menu to see its Sculta assignment. **Show part** highlights it in gold. This reference demonstration uses the base courier independently of the current recipe.

### Pose the rig

Open **Workshop → Pose rig** or append `?workshop&rig`. Choose Rest, Bow or Step. Drag a blue target, then move its green guide to change how the elbow or knee bends. Arrow keys also work. The selected limb shows its angle, reach status and the corresponding SDK call. Turn the camera to adjust depth. The IK slider blends the target with the chosen pose. Toggle Sockets and Face independently. Reset rig restores the rest pose. Build returns to the assembly timeline. Rig edits are a preview and are not saved in the character recipe.
