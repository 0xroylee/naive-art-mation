import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { NodeIO, VertexLayout } from '@gltf-transform/core'
import { KHRMeshQuantization } from '@gltf-transform/extensions'
import { prune, quantize, textureCompress } from '@gltf-transform/functions'
import { zipSync } from 'fflate'

// Pip shares the flock's lighter rig at landing-page scale. Keep the original
// high-detail model in the download and clear stale copies from previous builds.
await mkdir('public/models', { recursive: true })
await rm('public/models/pip.glb', { force: true })
const io = new NodeIO().registerExtensions([KHRMeshQuantization]).setVertexLayout(VertexLayout.SEPARATE)
for (const name of ['flock', 'meadow']) {
  const model = await io.read('../examples/meadow/public/' + name + '.glb')
  // The globe uses only the windmill and trees. Leave its repeating grain UVs
  // unquantized, since they extend beyond the unit square.
  model
    .getRoot()
    .listNodes()
    .find((node) => node.getName() === 'cloud')
    ?.dispose()
  await model.transform(
    prune(),
    textureCompress({ resize: [64, 64] }),
    quantize({ pattern: /^(POSITION|NORMAL|COLOR_0)$/, quantizeNormal: 8 }),
  )
  await io.write('public/models/' + name + '.glb', model)
}

// Bundle only the runnable project, excluding local dependencies and build output.
const meadow: Record<string, Uint8Array> = {}
for (const file of [
  'README.md',
  'package.json',
  'bun.lock',
  'index.html',
  'src/meadow.js',
  'src/hop.js',
  'src/grass.js',
  'public/pip.glb',
  'public/flock.glb',
  'public/meadow.glb',
]) {
  meadow['meadow/' + file] = await readFile('../examples/meadow/' + file)
}
meadow['meadow/LICENSE'] = await readFile('../LICENSE')
await writeFile('public/meadow.zip', zipSync(meadow))

// The standalone shake uses the Flair Booth carvings and rig without its game UI.
const shake: Record<string, Uint8Array> = {}
for (const file of [
  'tsconfig.json',
  'art/build.ts',
  'art/bartender.sculta',
  'art/props.sculta',
  'src/choreo.ts',
  'src/counter.ts',
  'src/foley.ts',
  'src/hands.ts',
  'src/paint.ts',
  'src/recipe.ts',
  'src/script.ts',
  'src/socket.ts',
  'src/stage.ts',
  'src/shake.ts',
  'src/shaker.ts',
]) {
  shake['shake/' + file] = await readFile('../examples/flair/' + file)
}
const manifest = JSON.parse(await readFile('../examples/flair/package.json', 'utf8'))
manifest.name = 'naiveit-shake'
delete manifest.scripts.check
shake['shake/package.json'] = new TextEncoder().encode(JSON.stringify(manifest, null, 2))
shake['shake/index.html'] = await readFile('../examples/flair/shake.html')
shake['shake/README.md'] = await readFile('../examples/flair/shake.md')
shake['shake/tests/playtest.ts'] = await readFile('../examples/flair/tests/shake.ts')
shake['shake/LICENSE'] = await readFile('../LICENSE')
await writeFile('public/shake.zip', zipSync(shake))
