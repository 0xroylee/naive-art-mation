import { readFile, writeFile } from 'node:fs/promises'
import { exportMesh } from 'sculta-3d'

const source = await readFile(new URL('./stamp.sculta', import.meta.url), 'utf8')
const glb = await exportMesh(source, 'glb', { scene: true, strict: true })
await writeFile(new URL('../public/models/stamp.glb', import.meta.url), glb)
