import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { exportMesh } from 'sculta-3d'

const destination = new URL('../public/models/', import.meta.url)

const compiled = await Promise.all(
  ['bartender', 'props'].map(async (model) => {
    const source = await readFile(new URL(`./${model}.sculta`, import.meta.url), 'utf8')
    const glb = await exportMesh(source, 'glb', { scene: true, strict: true })
    return { name: model, glb }
  }),
)

await mkdir(destination, { recursive: true })
await Promise.all(compiled.map(({ name, glb }) => writeFile(new URL(`${name}.glb`, destination), glb)))
