# Character studio

Start with one actor and its [recipe](src/recipe.json). Use the [manifest](src/manifest.json) to select compatible parts. Use naive-art-mation for character requests and character-direction for acting decisions when available. Keep one focused builder for the brief and corrections. Compare one contact sheet against [the reference](art/reference.png) before integrating new animation.

Run `bun run check` for proportions and contact, then `naivemation playtest` for phone controls. Keep the source copy editable. Regenerate models through `art/build.ts`.
