import { copyFileSync } from 'node:fs'

// tsc emits runtime ESM and declarations. Only the authoring worker bundles
// Sculta, so the installed SDK needs no dependency beyond its Three.js peer.
await Bun.build({
  entrypoints: ['src/carve-worker.ts'],
  outdir: 'dist',
  target: 'browser',
  format: 'esm',
})
const wasm = import.meta.resolve('sculta-3d/sculta.wasm')
copyFileSync(new URL(wasm), 'dist/sculta.wasm')
copyFileSync(new URL('../LICENSE', wasm), 'dist/LICENSE.sculta-3d')
copyFileSync('../../LICENSE', 'dist/LICENSE')
