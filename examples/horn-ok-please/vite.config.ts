import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  base: './',
  // Never copy private song packs into a published build.
  publicDir: command === 'build' ? false : 'public',
  // Studio and the game must share the same Mesh and Object3D constructors.
  resolve: { dedupe: ['three'] },
}))
