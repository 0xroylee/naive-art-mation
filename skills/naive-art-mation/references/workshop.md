# Build a carved figure

Use the project's `art/reference.png` for the lineup and the user's brief for identity. Read the saved recipe and matching records in `src/manifest.json`. The CLI uses saved values, so preview sliders alone do not change the exported character.

To reshape a postal cap, open Carve in Studio. Check Bow, save Sculta to `art/cap.sculta` for a permanent edit, then rebuild and compare the sheet. Save recipe alone does not store geometry.

## Pick a starting body

| Brief | Base | First change |
| --- | --- | --- |
| Tired office clerk | clerk | Lengthen the silhouette with narrow shoulders and a slight forward pose |
| Parcel courier | courier | Keep the satchel and check the hand against the parcel |
| Station attendant | attendant | Preserve the uniform and change the cap angle for personality |

These are adjustable bipeds. Other catalog entries such as the dog and skinned inspector have their own rigs. Use their actual project sources when available. Do not pass their names as creation presets.

## Shape and finish

1. Save permanent choices in `src/recipe.json`. Keep the ID and default actor intact. The head, shoulder, arm and leg scale fields each accept 0.9 through 1.1. Use existing head, hair and outfit IDs and the cap, satchel and parcel flags. Keep invented traits in the brief until modeled.
2. Run `naivemation character inspect ID`. Judge head size, shoulder span, wrist reach and leg length together. For a lean figure, adjust shoulder spacing and leg length first. A uniform stretch also distorts the face and props.
3. For a missing detail, edit the matching Sculta source in the project. Keep named pivots, socket names and attachment points. Follow the existing contours for a tapered coat, rounded cheeks and raised brows. Reserve relief for details visible in silhouette. Rebuild through the project's art script.
4. Preserve the painted grain in `src/paint.ts`. Start with muted teal #497C76, ivory #DECBA5, charcoal #252729, ochre #B18A43 and sparing oxide red #8B3930. Keep highlights broad on matte wood. Check the same figure under neutral lighting before changing pigment.

## Review one sheet

Run `naivemation character sheet ID` and open the returned PNG beside the lineup. Use `naivemation character compare ID` when a side-by-side comparison helps. Check the profile, limb lengths, cuffs, grip, feet and expression. Fix the most visible mismatch first. Regenerate after a correction. Honor an explicit request for user approval before proceeding to motion.
