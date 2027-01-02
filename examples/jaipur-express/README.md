# Jaipur Express

After building, open `Jaipur-Express.html` directly in a browser with WebGL 2. The page draws the paint, builds the bus, exports it in memory and opens those same bytes for the preview. It runs offline. Lettering uses the fonts on your system, including a Devanagari font for Hindi.

Drag to turn the bus and pinch or scroll to zoom. Overview, Front, Side and Rear reset the camera. Riders hides or shows the six travellers. Save PNG captures the current view. Save full GLB always includes all six travellers and the embedded paint.

## Edit and rebuild

Edit recipe.mjs for proportions and colours, art.mjs for painted details and web.mjs for geometry. The viewer and controls live in viewer.mjs and template.html. The build includes the Three.js license in the standalone page.

With Bun and Node installed, run these commands in this directory. Initial dependency and browser installation require internet access.

```sh
bun install
bun build.mjs
bunx playwright install chromium
node verify.mjs
```

The check opens the standalone file in offline Chromium at desktop and emulated mobile sizes. It exercises mouse and touch rotation, camera presets, rider visibility and both downloads. It saves the full model, two PNG views and a mobile screenshot.
