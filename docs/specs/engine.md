# Portrait game delivery

1. Generate a self-contained editable workspace from FREEZE. Edit a cue and a rule. Verify a backward scrub produces the same state and pixels, and a 1080×1920 reel frame agrees with the editor within five RGB levels mean absolute error.
2. Given ordered timestamp inputs, 30, 60 and 120 Hz, sparse playback and seek must agree. A warm 100-event simulation seek must take under 5 ms at p95. No renderer time is included.
3. Validate camera and pose data, journal actions and receipt integrity. Test gaze, IK clamps, sockets, morphs, procedural motion, off-axis projection and depth/PiP composition. Regeneration must preserve both approved rig receipts.
4. Play through loss and retry with touch in Chromium at 320×640 and 390×844. Verify translations, audio toggle, card dimensions and challenge link. Test victory through the same public rules. At watch, each eye must span at least three stops between luminance percentiles 10 and 90. Dimming must change the warning region by at least 1.5 stops.
5. Build a relative-path static site below 500,000 bytes summed gzip. Report raw size separately. No upload, npm publication, physical-device certification or modification of reference repositories.
