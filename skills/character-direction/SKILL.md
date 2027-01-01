---
name: character-direction
description: Design or critique a web game character’s motive, silhouette, acting and signature interaction. Use for a character concept, cast variant, pose sheet or gameplay cue.
---

# Character direction for web games

## Build one character

When delegation is authorized, start one fresh builder without inherited chat history. Otherwise work in one focused session. Give the builder a brief with the actor ID, silhouette, proportions, signature prop, one tell and the decisive contact. Include the approved lineup, selected manifest records and rig types. Keep unrelated source, logs and transcripts out of the brief.

1. Verify the local CLI with `naivemation --help`. Use `naivemation cast list` and `naivemation parts list`. Select a compatible body and reuse its rig, paint and sockets. For an adjustable biped, start with `naivemation character create NAME --base courier` in the parent directory.
2. In the new directory edit `src/recipe.json`. Use `naivemation character inspect NAME` to check the dimensions. Model only distinctive parts. Keep quadrupeds and external skinned actors on their own rigs.
3. Run `naivemation character sheet NAME` and `naivemation character compare NAME`. Inspect the sheet and the comparison against `art/reference.png` before integrating a timed action. For other rigs, put the real game-camera pose beside the approved lineup. Record the visual verdict and any misses separately from the framing report. Check profile, planted feet, sleeve clearance, grip and eye direction. Correct the earliest visible issue with the same builder.
4. After the visual review, integrate the action. Run `naivemation character check NAME` and `naivemation playtest`. Review the decisive pose at 320 px. After two failed repair rounds, revisit the brief.
5. When usage data is available, record uncached input, output, cache reads, turns to the first reviewed sheet and corrections separately. Keep shared library work separate from character assembly.

Use the project’s optional `agent-profile.json` for role preferences when the host supports them. Start with the standard builder. Reserve the specialist for complex joint solving or visual corrections. The local CLI and the browser can run independently of those agents.

## Direct an existing character

Start with one playable moment. For a design request deliver a brief and test proposal. For an existing cast, inspect its lineup and a gameplay view before changing the character. Keep the game's art direction, language and timing unless the request changes them.

1. Give the character a desire, a habit that reveals it, and a chance for the player to use that habit. When the project has `scripts/context.mjs`, run it with the relevant action ID. Otherwise, read the project script and playtest for that action. Select one mechanic from `docs/round-design.md` when available.
2. Block the decisive pose first. Choose a silhouette, accent color, material and motion rhythm that distinguish the actor from its neighbors. Frame it at phone width with the thumb area covered and sound off. Keep both the cue and its destination visible.
3. Sketch an action sheet with time or trigger, visible pose, player choice and contact point. Show setup, commitment, both outcomes and retry. In Chomp, the monster's gaze locks on a lane. Moving away makes it bite empty air and recoil. Staying leads to a catch. Derive controls from the poses, including grip pivots or independent eyes only where needed.
4. For a build, use the project's existing source pipeline. For a Sculta puppet, name the geometry that must move independently. In a skinned GLB, give animation clips and procedural offsets distinct transform ownership. Use a parent for procedural offsets. Keep hit timing and targets in the rules and check rigidity, foot contact and scale after import.
5. Verify the exported actor in the game camera at warning, contact and recovery. Replay the opposite choice, pause and retry. Compare following the warning alone with reading its direction. If both work equally well, report what information the player can ignore. Separate simulated outcomes from human observations.

Use the web-game-lab skill for local imports, builds and browser checks. For a critique name the earliest unreadable pose and one change to test.


## Carved folk-art puppets

In the skit starter, use the editable Sculta clerk in `art/clerk.sculta` to judge scale, materials and staging. Shape the torso and jaw with tapered lofts, set the cheeks and eyes with flattened volumes, and save relief for details that break the silhouette. Read the style recipe in the starter README before sculpting.

In Puppet Booth, keep the clerk’s `src/recipe.ts` separate from the Studio biped’s `src/recipe.json`. Try a timing change with the same tie first. Compare the eyes, grip and wet tie in both outcomes. Keep the two tie silhouettes aligned and the tea stain visible on both colors.

Hold the face deadpan. Let a pupil, brow, or shoulder lead the move. Put pivots at the joint and sockets at contact. Show the physical aftermath of a failed choice, such as a wet tie. Play the tell and the outcome at 320 px with audio muted.

When an actor looks too broad, compare the resting pose and the sculpt separately under a shared orthographic camera. Measure projected width against height and inspect the gaps around the elbows, cuffs and waist. Try the character's habitual stance before changing bone lengths or scaling the torso. Check the same pose in the story camera during the lead, contact and recovery.

For painted surfaces, apply the same finish to the lineup, live scene and film. Anchor pigment and brush texture to the model before posing. Check the smallest phone view for eye clearance and moving texture noise. A clean silhouette in the lineup can still hide the direction of a glance in close-up.
