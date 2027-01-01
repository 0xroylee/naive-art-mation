# @naive-art-mation/puppet

Paint a Three.js model, bind rigid joints and attach props. The runtime imports Three.js as a peer. Browser carving is a separate import with a worker and a self-hosted WebAssembly file.

## Install from a checkout

From the repository root with Bun, Node and npm installed, run `bun install --frozen-lockfile` and `bun run pack:puppet`. In a separate project run `npm install /path/to/naive-art-mation/naive-art-mation-puppet-0.1.0.tgz three@0.188.0`. TypeScript consumers can add `@types/three@0.188.0` as a development dependency.

## Pose a puppet

Pass a Three.js group, such as the scene from GLTFLoader. The example expects a uniquely named mesh called sleeve. Coordinates use glTF metres and Y up. Pivots are relative to their parents. Bind once before posing. The prop must already have a parent.

```js
import { paintCast, bindRig, socket, alignSockets, disposePuppet } from '@naive-art-mation/puppet'
import { sampleKeys } from '@naive-art-mation/puppet/choreo'

export function attachCup(actor, cup) {
  const grain = paintCast(actor)
  const rig = bindRig(actor, {
    shoulder: { at: [0.15, 1.16, 0], parts: ['sleeve'] },
    wrist: { parent: 'shoulder', at: [0.09, -0.25, 0.28], parts: [] }
  })
  const hand = socket(rig.joint('wrist'), [0.02, 0, 0.04])
  const handle = socket(cup, [0.132, 0.102, 0], [0, Math.PI, 0])
  const keys = [[0, 0], [300, -0.14]]
  const sample = []
  return {
    grain,
    pose(ms) {
      rig.joint('shoulder').rotation.z = sampleKeys(ms, keys, sample)[0]
      alignSockets(cup, handle, hand)
    },
    dispose() {
      disposePuppet(cup)
      disposePuppet(actor)
    }
  }
}
```

Call `grain(false)` to turn off the brushed finish. `disposePuppet` detaches the subtree and releases its owned geometry and materials. Avoid disposing resources shared with another model. The paint helper manages the shared grain texture. Other textures belong to the caller.

The optional `/hands` entry exports poses, sleeve and glove controls. The `/choreo` entry includes keyframe sampling, flight, recoil and handoff helpers. These come from the stage package's Three.js-only source.

## Carve in the browser

Copy the installed package's `dist/carve-worker.js`, `dist/sculta.wasm` and `dist/LICENSE.sculta-3d` to a static directory called `tools/` beside your page. Serve over HTTP. Load the following code only when the editor opens.

```js
import { blank, createCarver } from '@naive-art-mation/puppet/carve'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const tools = new URL('./tools/', document.baseURI)
const carver = createCarver(
  () => new Worker(new URL('carve-worker.js', tools), { type: 'module' }),
  new URL('sculta.wasm', tools).href
)
const shape = blank([[0, 0, 0, 50, 40], [90, 0, 0, 38, 32]])
const bytes = await carver.carve('units("mm")\nbody = ' + shape)
const { scene } = await new GLTFLoader().parseAsync(bytes.slice().buffer, '')
// Reuse carver for later edits. Call this when the editor closes.
carver.dispose()
```

The helpers return Sculta expressions. `blank` takes ascending sections of [z, x, y, radiusX, radiusY]. `relief` raises an XY outline along Z. `pebble` takes a centre and radii. `tube` takes a 3D path and radius. Use millimetres, Z up. Supply trusted source and bounded inputs. The worker is for scheduling, not untrusted code isolation.

A newer request supersedes a pending one with AbortError. After a timeout or compilation error, keep the last good model and retry. Check the edit revision again after asynchronous GLB parsing.

## Repository maintenance

Run `bun packages/puppet/sync.ts` from the root after changing canonical SDK sources. It overwrites the mapped example files, so inspect local edits first. Run `bun test ./tests/rig-copies.test.mjs` to check parity. Run `bun run test:packages` to test packed installations outside the checkout.
