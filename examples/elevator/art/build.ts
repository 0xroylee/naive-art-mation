import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { exportMesh } from 'sculta-3d'

const output = new URL('../public/models/', import.meta.url)
await mkdir(output, { recursive: true })
for (const name of ['rider', 'dog', 'ken', 'guard', 'clerk']) {
  const source = await readFile(new URL('./' + name + '.sculta', import.meta.url), 'utf8')
  const glb = await exportMesh(source, 'glb', { scene: true, strict: true })
  await writeFile(new URL(name + '.glb', output), glb)
}
