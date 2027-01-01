import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  resolve: { dedupe: ['three'] },
  server: { fs: { allow: ['.', '../examples/studio/src', '../examples/studio/art'] } },
})
