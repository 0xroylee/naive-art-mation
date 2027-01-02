# Live band

The public game uses synthesized instruments throughout. The default arrangement puts bass on the offbeat. Use `?band=brass` for a call and response or `?band=drums` for a percussion lead. The browser creates a new Web Audio context after Play or Watch.

[ride.ts](../songs/ride.ts) defines 74 two-beat sections. Three sections lead into play. Every later pass mirrors left and right. [tempo.ts](tempo.ts) stores section boundaries in frames at 48 kHz. An input can adjust the following section without shifting a note that is already playing. [groove.ts](groove.ts) schedules the band against those boundaries. Player feedback sounds immediately.

[sequencer.ts](sequencer.ts) uses the audio output clock for the display and input timestamps. [rules.ts](../rules.ts) scores each held tick and processes misses individually so even a delayed frame respects speed changes. The film hook renders the default band and hit sounds offline.

## Local packs

During development only, `?song=ride` reads an optional local loop from `public/song/ride/`. Use a stereo WAV with a matching section grid, `beats.json` and `chart.json`. Keep the loop aligned to whole sections with a zero start offset. Each section needs one chart entry. The private layer follows the band through [pitch-preserving time stretching](stretch.ts).

The earlier fixed-tempo example remains available for offline tests through `bun audio/build.ts`. It writes a procedural recording and chart to `public/song/default/`. The development option `?song=owner` expects a separate full-length fixed-tempo pack with notes after the 15.6 second intro. Keep the development server local when testing recordings. Production builds ignore the song selector and exclude the entire public directory.
