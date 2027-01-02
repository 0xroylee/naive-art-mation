import { defineConfig } from 'vite'

// Pip, the flock and the scenery are the meadow example's models. One copy lives in the repository.
export default defineConfig({ publicDir: '../meadow/public', resolve: { dedupe: ['three'] } })
