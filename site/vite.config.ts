import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url))
export default defineConfig({
  base: './',
  resolve: { dedupe: ['three'] },
  build: { rolldownOptions: { input: { index: page('./index.html'), kit: page('./kit.html') } } },
  server: {
    fs: {
      allow: [
        '.',
        '../examples/flair/src',
        '../examples/meadow/src',
        '../examples/studio/src',
        '../examples/studio/art',
        '../packages/puppet/src',
      ],
    },
  },
})
