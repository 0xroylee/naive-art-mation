# Replacing a world carving

Run these commands in `examples/horn-ok-please`. Keep your original GLB outside the generated folders. Every `bun run assets`, `bun run check`, `bun run dev` and `bun run build` compiles the Sculta files again.

For a local preview, run `bun run assets`, replace the corresponding file in `public/models/world/`, then run `bun run vite`. For an export, run `bun run build` and replace the file in `dist/models/world/` **after** the build. Repeat after each rebuild. Reload the page to see the swap.

## File conventions

Use a self-contained GLB with rigid triangle meshes in the default scene. **No node or material names are required.** Use metres, +Y up, +X to the player’s right and −Z along the road. Apply mirrored scales before export. Keep roadside models to a few meshes since each mesh gets its own row of instances.

Embed the baked texture and its UVs, vertex colours (`COLOR_0`), or both. The loader keeps the materials of the entire painted file, including plain trim. The supplied Sculta sources use millimetres, export in metres and receive brushed tempera from `paintCast` at load time.

Each file below comes from the matching `.sculta` in this directory. Sizes are approximate unscaled bounds in metres, including underground and projecting parts.

| File | Width × height × depth | Placement |
| --- | --- | --- |
| `bus.glb` | 4.09 × 2.67 × 4.83 | Origin on the road below the front centre. Body extends towards +Z. Mirrors included in width. |
| `tree.glb` | 4.93 × 6.41 × 3.60 | Trunk base at origin. Fruit faces +Z. |
| `rock.glb` | 3.11 × 1.76 × 2.09 | Centre at ground level. About 0.97 m above ground. |
| `post.glb` | 0.31 × 1.13 × 0.33 | Upright at origin with a buried foot. Reflector faces +Z. |
| `kerb.glb` | 0.46 × 0.22 × 2.37 | Centre the first block at the origin and the second at Z = −1.2. Pairs repeat every 2.4 m. |
| `stall.glb` | 4.03 × 3.82 × 3.08 | Ground below counter centre at origin. Open side faces +Z. |
| `cow.glb` | 2.84 × 1.98 × 1.12 | Hooves at Y = 0. Head on +X, looking towards +Z. Game scale 0.71. |
| `goat.glb` | 1.90 × 1.85 × 1.00 | Same stance as cow. Game scale 0.82. |

The bus deck must be level at Y = 2.31 and clear from X = −1.4 to +1.4 and Z = 0.76 to 3.85. Keep the luggage in front of this space, the ladder behind it and the rails outside it. The cast uses those coordinates directly.
