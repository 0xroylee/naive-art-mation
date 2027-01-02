import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { zipSync } from 'fflate'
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
