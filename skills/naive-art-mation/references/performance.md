# Direct one gesture

Use the existing performance preview in the character project. Inspect the selected actor before changing code.

- Adjustable bipeds use `src/biped.ts`. Try rest, walk, bow, offer or performance before adding motion. Ken uses `src/motion.ts`. Keep actions specific to the requested actor.
- Start with a hold, lead with one pupil, brow or shoulder, then move the larger joint. Give the decisive pose time to read. Leave a physical consequence after a mishap.
- Example for an embarrassed courier. His eyes drop to the parcel at 200 ms. One shoulder lifts at 350 ms. He squares the parcel at 650 ms. He freezes at 900 ms with one corner still tilted. Adapt timings to the requested gesture.
- Use existing sockets for props and solve reach within actual limb lengths. Test at the saved proportions. Keep the planted sole fixed through weight transfer. Inspect the contact frame and the frames on both sides for slipping, popping or intersections.
- Scrub backward and forward to the same time. The pose should match. Verify a silent 320 px view with the skeleton hidden. For a new gesture, add a pose or contact assertion to the project's motion tests.
- For outdoor scenes, check both sides of the sun. Backlight casts the shadow toward the viewer. Lifted feet should lose contact shading. Keep warm fill gentle enough to preserve the carved planes.

After the build, check a preview such as `?watch=1&actor=biped&action=offer` for an adjustable actor. Use the actual action URL. For an explicitly requested film, follow the sibling web-game-lab workflow and verify the exported take.
