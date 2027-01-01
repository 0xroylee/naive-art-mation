import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { exportMesh } from 'sculta-3d'

await mkdir('public/models', { recursive: true })
for (const name of [
  'ken',
  'courier',
  'cap',
  'satchel',
  'parcel',
  'attendant-face',
  'swept-back',
  'station-uniform',
]) {
  const source = await readFile('../examples/studio/art/' + name + '.sculta', 'utf8')
  await writeFile(
    'public/models/' + name + '.glb',
    await exportMesh(source, 'glb', { scene: true, strict: true }),
  )
}
