import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Standalone projects carry editable files and never import the workspace.
export const copies = {
  'foley.ts': ['flair'],
  'courier.ts': ['studio'],
  'ik.ts': ['studio'],
  'two-bone.ts': ['studio', 'elevator', 'flair'],
  'skeleton.ts': ['studio'],
  'paint.ts': ['studio', 'elevator', 'skit', 'flair'],
  'carve.ts': ['studio'],
  'carve-worker.ts': ['studio'],
  'workshop.ts': ['studio'],
  'effect.ts': ['studio'],
  'meadow.ts': ['studio'],
  'dispose.ts': ['studio'],
  'rig.ts': ['skit'],
  'socket.ts': ['skit', 'studio', 'elevator', 'flair'],
  'quadruped.ts': ['studio'],
  'build.ts': ['studio'],
} as const

if (import.meta.main) {
  for (const [file, projects] of Object.entries(copies)) {
    for (const project of projects) {
      copyFileSync(
        resolve(import.meta.dir, 'src', file),
        resolve(import.meta.dir, '../../examples', project, 'src', file),
      )
    }
  }
}
