---
name: naiveit
description: Set up Naiveit or create, revise or animate an editable carved wooden 3D character from a plain English brief with Sculta, Three.js and naiveit. Use for folk-art figures, character sheets, wardrobe changes, proportions, gestures and prop handling in Character Studio.
---

# Naiveit

## Understand the request

Accept plain English such as "Set this up", "Make a character" or "Give Edwin a nervous bow". Use prior messages, attached references and the active project first. For a concept request, return a design without editing files.

- Setup alone needs no character brief. Verify setup and finish with one example prompt.
- When the subject is missing, ask "Who should I make? A job, a look or a habit is enough. You can also say surprise me." Offer only the starting bodies in [the workshop guide](references/workshop.md#pick-a-starting-body). When a request needs a body that none of them covers, such as a bird or a talking teapot, say so in one sentence and offer the closest starting body or a concept design without files. If a role alone leaves the design open, ask "What should stand out about them? A look, a personality or something they carry is enough."
- For changes, ask which actor only if the target is ambiguous. For motion without a gesture or intent, ask "What should they do, and how should they feel?" If a requested likeness depends on a missing reference, ask for the picture or a description.
- Ask only for missing details that change the result. Combine at most two short questions in one turn and wait before creating the actor. Offer examples. Skip questions when the user delegates choices or gives enough direction. "A sleepy baker with a floury apron" is enough. Default to one editable figure and a contact sheet. Never require technical settings.

## Set up the workspace

In a starter with `node_modules/naiveit/bin/naiveit`, use `npm run --silent naiveit -- <command>` from that project for the commands below. Use `npm run dev` for preview. The project includes Bun and the skills. Work on the character in `src/recipe.json` unless the user asks for a separate one. Skip the checkout setup below.

Resolve the toolkit once and keep its absolute path when changing directories. Prefer this checkout's `bin/naiveit`, then an installed `naiveit`. Follow symlinks to locate the toolkit root. If neither exists, use an accessible checkout the user supplied. For an installation request with no checkout, clone `https://github.com/0xroylee/naiveit.git` into a new folder. If access fails, ask for an accessible checkout. Leave existing directories intact.

Check Bun and Node against the toolkit README. If dependencies are missing, run `bun install --frozen-lockfile` in the toolkit root. Verify `bin/naiveit cast list`. For a separate workspace requesting skill installation, invoke the absolute CLI with `init` there. Preserve customized files if a conflict is reported. In the toolkit itself and freshly generated projects, skip initialization. If the user also asked for a character, continue in the same session using this file.

Keep one actor in focus. Distill the request into a silhouette, a signature detail, a prop if needed, a small tell and the decisive pose. Keep that brief internal unless the user wants it. Resolve this file to its real path before following relative links. Follow the sibling [character direction](../character-direction/SKILL.md) for acting decisions. Read only the relevant guide below.

## Choose the task

- **Create**. "Make a lanky station attendant who takes his job too seriously." Check `naiveit cast list` and `naiveit parts list`. From the intended parent directory run `naiveit character create edwin --base attendant`, substituting a lowercase ID and the closest base. Enter the new directory. Follow [the workshop guide](references/workshop.md).
- **Modify**. "Make his shoulders narrower and keep the face." Find the current actor in `src/recipe.json`. Preserve unrelated choices and edits. Follow [the workshop guide](references/workshop.md) for the requested change only.
- **Style or game export**. For a browser-generated style proof or a finished GLB, follow [Review a style and export for a game](references/workshop.md#review-a-style-and-export-for-a-game). Keep ordinary editing in the fast preview.
- **Animate**. "He looks down, straightens his cap, then pretends nothing happened." Reuse the existing model and review its current sheet first. Follow [the performance guide](references/performance.md). For a combined request, finish the appearance review before editing timing.

Keep generated work in the user's project. In a skit without a Studio recipe, use the existing actor and stage with the sibling web-game-lab skill. For a new standalone actor use a separate directory. Never replace an existing project with a template.

## Deliver

Run `naiveit character check ID` and `naiveit playtest` inside the character project using its actual ID. Inspect the result at 320 px and close up. Use Pip the sheep as the quality reference. Check the expression, silhouette, contact between parts, material variation and a distinctive handmade detail. Correct visible misses before delivery. If a browser is missing, use `naiveit browsers`. Report failed or unavailable checks explicitly.

Give the user the editable folder, the reviewed image and a local preview using `bun run dev` when available. Verify that the preview opens on the requested actor and action. Summarize any design assumptions and limitations. Keep the reference image local. Publish only on explicit request.
