# Direct one gesture

Use the existing performance preview in the character project. Inspect the selected actor before changing code.

- For a terrier, try Rest, Walk, Sit, Beg and Sniff. Scrub Walk through 250 ms and 750 ms to check alternating paw contacts. Edit `terrierPose` in `src/quadruped-view.ts` for timing and use `src/quadruped.ts` for the rig.
- Adjustable bipeds use `src/biped.ts`. Try rest, walk, bow, offer, toss, mishap or performance before adding motion. Ken uses `src/motion.ts`. Keep actions specific to the requested actor.
- Start with a hold, lead with one pupil, brow or shoulder, then move the larger joint. Give the decisive pose time to read. Leave a physical consequence after a mishap.
- Example for an embarrassed courier. His eyes drop to the parcel at 200 ms. One shoulder lifts at 350 ms. He squares the parcel at 650 ms. He freezes at 900 ms with one corner still tilted. Adapt timings to the requested gesture.
- Use existing sockets for props and solve reach within actual limb lengths. Test at the saved proportions. Keep the planted sole fixed through weight transfer. Inspect the contact frame and the frames on both sides for slipping, popping or intersections.
- Scrub backward and forward to the same time. The pose should match. Verify a silent 320 px view with the skeleton hidden. For a new gesture, add a pose or contact assertion to the project's motion tests.
- For outdoor scenes, check both sides of the sun. Backlight casts the shadow toward the viewer. Lifted feet should lose contact shading. On a meadow, grass leans away from a planted shoe and stands again under a lifted one. Check that both shoes stay readable above the blades. Keep warm fill gentle enough to preserve the carved planes.

After the build, check a preview such as `?watch=1&actor=biped&action=offer` for an adjustable actor. Use the actual action URL. For an explicitly requested film, follow the sibling web-game-lab workflow and verify the exported take.

## Stage a throw and a failed catch

Studio binds each hand once with `poses` from `src/hands.ts`. Its biped uses the selected carving’s socket and target to solve the arm. Preserve the matching pivots in `art/hands.sculta`, such as `CloseHandSocket` and `CloseHandTarget`. For a rig with a separate sleeve, `glove` is an alternative that seats the hand at contact and drives the sleeve from the wrist socket.

- **Toss**. Lead with the eyes. Start in left `CloseHand`, relax to `SoftHand` at release and use `parabolicFlight` from `src/choreo.ts` between release and catch. Close the right hand at contact. Let the wrist give with `recoil` and finish in `OfferHand`.
- **Mishap**. Release early so the parcel knocks the cap loose. Use `handoffSpace` to blend the lifted cap back to a crooked pose on the head. Hold the tilt long enough to read the consequence.

Compute flight progress and time since impact from the requested frame. Reuse output vectors. Scrub across both contacts at 90% arm length and 110% leg length, then reverse those proportions. Watch the soles and the gap between cuff and hand.

Preview `?watch=1&actor=biped&action=toss` and swap in `mishap` for the miss. Run `naiveit critique --fail-on-findings`. For requested exports, run `naiveit film --take toss` or `naiveit film --take mishap` in the character folder with FFmpeg on PATH. Open each requested MP4 and check release, contact and recovery against the preview.
