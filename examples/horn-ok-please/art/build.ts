import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { exportMesh } from 'sculta-3d'
import library from '../../studio/src/manifest.json'

const output = join(import.meta.dir, '../public/models')
await mkdir(output, { recursive: true })

async function compile(source: string, target: string) {
  const script = await readFile(source, 'utf8')
  const glb = await exportMesh(script, 'glb', { scene: true, strict: true })
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, glb)
}

// loadBiped requests models/<part>.glb. A fresh checkout may lack Studio's build.
const studio = join(import.meta.dir, '../../studio')
for (const part of new Set(library.parts.map((entry) => entry.source))) {
  const name = basename(part, '.sculta') + '.glb'
  const source = join(studio, part)
  const built = join(studio, 'public/models', name)
  const target = join(output, name)
  const model = Bun.file(built)
  if ((await model.exists()) && model.lastModified >= Bun.file(source).lastModified) {
    await copyFile(built, target)
  } else {
    await compile(source, target)
  }
}

// Preserve subdirectories so world and cast can use the same filename.
for (const path of await readdir(import.meta.dir, { recursive: true })) {
  if (!path.endsWith('.sculta')) continue
  await compile(join(import.meta.dir, path), join(output, path.replace(/\.sculta$/, '.glb')))
}
