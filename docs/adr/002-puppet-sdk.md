# 002 — Separate puppet playback from geometry authoring

Accepted. A player needs the painted model and rig. Editing the sculpt also needs a compiler. Sculta 0.6.0 already produces identical clerk and cup GLBs in our browser and Bun trials, but its WebAssembly alone costs about 1.25 MB gzip. Load it in a dedicated worker only for authoring. Use the same editable Sculta source for the build and the editor.

Keep the runtime installable with a Three.js peer. Ship source copies from the canonical SDK for editable standalone starters, with parity tests to prevent drift. Distinct character rigs and the portrait engine retain their own behavior. The CLI selects portrait commands explicitly so installing one launcher never changes which game a bare create produces.
