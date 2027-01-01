import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { exportMesh } from 'sculta-3d'
import library from '../src/manifest.json'

const output = new URL('../public/models/', import.meta.url)
await mkdir(output, { recursive: true })
const sources = new Set(['art/ken.sculta', ...library.parts.map((part) => part.source)])
for (const source of sources) {
  const script = await readFile(new URL('../' + source, import.meta.url), 'utf8')
  const glb = await exportMesh(script, 'glb', { scene: true, strict: true })
  const filename = source.slice(source.lastIndexOf('/') + 1).replace(/\.sculta$/, '.glb')
  await writeFile(new URL(filename, output), glb)
}
