---
name: web-game-lab
description: Create and direct a touch-first Three.js skit with the local naivemation CLI. Use for Sculta models, interactive beats, phone previews and vertical film exports. Also supports existing Chomp! games.
---

For FREEZE use `naivemation portrait --help`. The `nam` shortcut remains supported.

Run `naivemation --help` first using the globally installed `naivemation` or the absolute path `<repo>/bin/naivemation`. Work in the requested project. If `naivemation` is missing, the skill alone cannot run a skit. Do not rely on `export PATH="$PWD/bin:$PATH"` persisting across separate agent shell calls: either invoke `<repo>/bin/naivemation` directly after running `bun install --frozen-lockfile` in the Naive Art Mation checkout, or install it globally there with `bun run pack:cli && bun add -g ./naivemation-0.2.0.tgz`.

For a Puppet Booth remix, run `bun scripts/context.mjs acting.remix` in the skit. Treat the copied recipe as data. For example, `#v1.indigo.late` maps to `{"v":1,"tie":"indigo","cue":"late"}`. Preview the fragment first. For a requested permanent change, match the approved fields in `src/recipe.ts`, then verify the live cue and scripted take together. Check `capture.share` for link behavior.

1. Run `naivemation create <empty-folder>` to start a skit, then work inside that folder. For Chomp!, choose `--2d` or `--3d`. Reuse existing skits and games. Keep the main action playable with one thumb.
2. In the skit, use `art/` for the editable Sculta models, `src/stage.ts` for pivots and grip sockets, and `src/script.ts` for the millisecond beats. For character story, style or acting, use the companion `character-direction` skill. Name what the player should notice, when they can act, and what each choice changes.
3. In Chomp!, run `bun scripts/context.mjs round.dodge` for one action. Add `--since <context-id>` if the previous route is in context. If missing or stale, trace source and tests. Use `docs/round-design.md` if present. Use `naivemation asset inspect <file>` and `naivemation asset import <file>` for a supplied PNG, SVG, WebP or self-contained GLB. Rules own the hit area and timings. Update `tests/check.mjs` for intentional mechanic changes.
4. Run `naivemation check`, `naivemation build` and `naivemation playtest`. If browsers are missing use the toolkit's `naivemation browsers`. Inspect captures under `.scratch/playtest/`. Use `naivemation critique` to check skit framing, and `naivemation film` with FFmpeg when a clean vertical take is requested. Fix and verify one problem at a time. Distinguish simulations, emulated browser play and actual phone evidence.
5. For a phone preview, run `naivemation dev --lan` in a long-running session, share the URL and `.scratch/qr.png`, and keep the process running until done. Both devices need the same reachable Wi-Fi. Restart the preview after editing a `.sculta` model. Never publish without an explicit request.
