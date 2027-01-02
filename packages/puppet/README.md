# @naiveit/puppet

Paint a Three.js model, bind rigid joints and attach props. The runtime imports Three.js as a peer. Browser carving is a separate import with a worker and a self-hosted WebAssembly file.

## Install the SDK

```sh
npm install https://github.com/0xroylee/naiveit/releases/download/sdk-v0.1.2/naiveit-puppet-0.1.2.tgz three@0.188.0
```

## Install from a checkout

From the repository root with Bun, Node and npm installed, run `bun install --frozen-lockfile` and `bun run pack:puppet`. In a separate project run `npm install /path/to/naiveit/naiveit-puppet-0.1.2.tgz three@0.188.0`. TypeScript consumers can add `@types/three@0.188.0` as a development dependency.

## Paint a courier and mark a collision

Use the loaded courier and its cap socket. Paint the character once before posing. The socket can move or change parents during playback.

```js
import { paintCast, effect } from '@naiveit/puppet'

const paint = paintCast(courier, { finish: 'weathered' })
const hit = effect(cap, 'impact')
function afterPose(ms) { hit.sample(ms - 830) }
function unmount() { hit.dispose() }
```

Call `afterPose` after the host sets the pose and before rendering. Time is in milliseconds from the start of the take. Scrub to 900, then 2200, then 900 again. The rays reappear in the same place. Dispose the effect before disposing the puppet.

Switch finishes with `paint.setFinish('polished')`. Use `paint(false)` to hide the grain and `paint(true)` to show it. A finish changes the surface, so hiding grain alone won't restore Classic. Use a single paint controller for each independently owned set of geometries and materials. The helper replaces UVs, vertex colors, color maps and bump maps on single-material MeshStandardMaterial meshes. Clone shared geometry and materials before giving copies different finishes.

| Finish | Surface |
| --- | --- |
| `classic` | Original matte cast, the default |
| `natural` | Authored pigment and roughness with long fibres |
| `tempera` | Brushed pigment and soft highlights |
| `weathered` | Faded paint, rubbed edges and shaded recesses |
| `polished` | Smooth highlights with little brush relief |

For more control, pass strengths from zero to one. Material keys are the names authored on the model. Overrides remain active when switching finishes. Wear follows local mesh curvature. Separate pieces still need lighting for contact shadows.

```js
paintCast(actor, {
  finish: 'tempera', grain: 0.6, brush: 0.4, wear: 0.25,
  materials: { brass: 'polished', leather: 'worn', limewood: 'natural' }
})
```

## Draw a rigid crowd

The checkout SDK includes an opt-in helper for playback. Register detached puppet roots once. Keep the editable hero in the ordinary scene. The flock in `examples/zero-to-sheep/src/sheep.js` uses one template per hat colour.

```js
import { rigidBatch } from '@naiveit/puppet'

const crowd = rigidBatch(scene, [sheep], 66)
function drawFlock(actors, time) {
  if (!crowd) return drawOrdinaryFlock(actors, time)
  crowd.begin()
  for (const actor of actors) {
    poseSheep(sheep, actor, time)
    crowd.add(sheep)
  }
  crowd.end()
}
function unmount() { crowd?.dispose() }
```

Supply your own pose and ordinary rendering functions. Each `add` snapshots the current pose and nested visibility in scene-local coordinates, including attached props. Capacity counts all actors across templates per frame. An empty frame hides the crowd. Call `end` before rendering, including after a seek.

Use opaque Basic, Standard, Lambert or Phong meshes with positive scales. Three.js instancing can shade sheared transforms differently. Keep hierarchy, geometry, materials, layers, render order and shadow flags fixed. Rebuild after editing them. Unsupported templates such as skinned, morphed, transparent or custom shader meshes return `null` before anything is added. Dispose the batch before releasing your own templates, geometry, materials and textures. The helper frees only its instance buffers and removes its draws.

### Limit crowd rendering under load

The optional fourth argument to `rigidBatch` sets a shadow budget for that batch. Choose a limit from measurements of your scene. Keep nearby actors in a separate batch if they must always cast shadows.

```js
import { budgetPixelRatio, rigidBatch } from '@naiveit/puppet'

const extras = rigidBatch(scene, [template], capacity, { shadowActorLimit: 120 })
function finishFrame(width, height, busy, capture) {
  // After begin() and all actor submissions on the supported batch path.
  extras.end({ capture })
  const normal = Math.min(devicePixelRatio, 2)
  const ratio = busy
    ? budgetPixelRatio({ width, height, pixelRatio: normal, maxPixels: 1500000, capture })
    : normal
  if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio)
}
```

The limit counts submitted actors across ordinary, shared and held poses. Above it, the batch stops casting shadows while retaining authored shadow reception. Shrinking the crowd or setting `capture: true` restores original casting flags. Omitting the limit keeps the original behavior. Avoid overriding these flags in a per-frame scene traversal.

Pass positive CSS dimensions and the requested pixel ratio. A lower ratio can soften the picture. The helper never increases the requested ratio and preserves at least one backing pixel per CSS pixel when the request permits, even if that exceeds the budget. Captures use the requested ratio. Restore normal resolution for UI exports and verify both directions on resize and restart.

### Prepare repeated parts and shaders

```js
import { carveParts, warmShaders } from '@naiveit/puppet'

const geometry = await carveParts(parts, readSurface, sculpt, { budgetMs: 8 })
const controller = new AbortController()
const ready = warmShaders(renderer, camera, scene, {
  targets: [firstHitEffect, upperCrowd],
  signal: controller.signal,
})
// Abort queued work on play or teardown. Handle errors from ready in your loader.
```

Supply a deterministic `sculpt(name, surface)` that returns new geometry and a `readSurface(part)` that describes every input as an immutable record of strings, numbers and number arrays. Include positions, indices, colors and material settings. Equal names and equal surfaces share one output in the returned array. Keep deformable parts separate. The caller owns the original inputs and must release each unique returned geometry once after all users finish. A failed operation releases partial outputs.

The task budget applies between parts. A single large sculpt can still take longer. Use `await yieldForPaint()` between other preparation steps to yield even during a paused replay. Shader warmup uses the destination scene's lights. Call `controller.abort()` when play starts or the scene is removed. Submitted compiles finish normally. Test both immediate play and a pause at the title.

### Reuse a pose at different placements

For actors at exactly the same point in a performance, capture the template once and reuse its part matrices. Keep the template at the origin if each placement supplies the entire actor transform. This example uses the batch above after checking for a supported template. Each placement is a Three.js `Matrix4`.

```js
const chorus = crowd.capture(sheep)
function drawChorus(time, placements) {
  poseChorus(sheep, time)
  chorus.refresh()
  crowd.begin()
  for (const placement of placements) chorus.add(placement)
  crowd.end()
}
```

A capture stores the current visible parts and their transforms. Call `refresh()` after changing the template, including after a seek. It reuses the capture's storage. `add(placement)` applies the placement in batch-parent space before the stored transform. Each addition consumes one actor slot. Captures and ordinary `crowd.add` calls can be interleaved. Use separate captures for distinct synchronized groups and ordinary additions for independent actors. Discard captures when disposing the batch.

### Animation level of detail

Keep the hero and gameplay logic at full speed. For distant extras that stay in place, `crowd.lod` can reuse the previous frame's part transforms between pose updates. All actors are still drawn every frame. This trades some smoothness for less CPU work and a small amount of extra memory. Ordinary `crowd.add` stays at full detail.

Create the controller once after checking that `rigidBatch` succeeded. Give each actor a stable integer ID from zero to one less than capacity. In this example the camera and actors use the same coordinate space.

```js
const extras = crowd.lod({ distance: 8, fps: 15 })
function drawExtras(actors, camera, timeMs, seeking) {
  if (seeking) extras.reset()
  crowd.begin()
  for (const actor of actors) {
    sheep.position.copy(actor.position)
    const distance = camera.position.distanceTo(actor.position)
    extras.add(actor.id, sheep, timeMs, distance, t => poseSheep(sheep, actor, t))
  }
  crowd.end()
}
```

Set placement before calling `extras.add`. Pass elapsed playback milliseconds and the distance in scene units. The callback must set the entire pose from absolute time. It may be skipped, so keep physics, events and stateful solvers outside it. The return value tells you whether the callback ran.

Nearby actors update on every submission. Distant actors stagger their updates. Moving a root, changing templates, skipping a frame or reordering draw slots forces a fresh pose. Use `reset()` before the next frame after seeking, changing a prop's visibility or reassigning IDs. Use ordinary additions for exact captures. Release the controller with its batch.

See the [live sheep example](../../examples/zero-to-sheep/README.md#try-animation-level-of-detail) and [benchmark](../../docs/performance.md#compare-animation-level-of-detail).

## Compose a reaction

```js
import { performanceOf, lighting } from '@naiveit/puppet'

const lights = lighting(scene, 'theatre')
const reaction = performanceOf(actor, {
  at: 830, motion: 'recoil', expression: 'surprised',
  effect: 'impact', anchor: cap, sound: playClink
})
```

Call `reaction.play(ms)` for live playback or `reaction.sample(ms)` for a silent seek or capture. The optional host function `playClink` runs once when live time crosses the cue, even if frames skip over it. Call `reaction.reset()` before replay. Release both controllers with `reaction.dispose()` and `lights.dispose()`. No audio files, timers or renderer setup are required.

### Add Foley to a reaction and a film

Use the same cue for live playback and for the story’s `soundtrack(take)` hook. Create or resume the audio context from a user gesture.

```js
import { foleyPlayer, soundtrackUrl } from '@naiveit/puppet'

const player = foleyPlayer(context)
const cue = { atMs: 830, kind: 'clink', gain: 0.7 }
const playClink = () => player.play(cue.kind, cue.gain)
const soundtrack = (take) => take === 'catch' ? soundtrackUrl([cue], 2000) : ''
```

Pass `playClink` as the `sound` callback above. The player skips hits while the context is suspended. Call `player.dispose()` when the scene closes. The film hook returns a WAV data URL for the full take or an empty string for silence.

Choose `clack`, `thud`, `clink`, `spill` or `whoosh`. `renderFoley(kind)` returns repeatable mono samples at 48 kHz. `mixFoley(cues, durationMs)` skips cues outside the take and trims tails at its end. Gain defaults to 1 and must be finite and between 0 and 1 inclusive. `encodeWav(samples)` writes 16-bit PCM bytes.

### Sample individual helpers

You can also import each helper separately. Bind once, then call `.sample(ageMs)` with elapsed time since the event. Negative ages hide effects and restore the pose. Each controller has `.dispose()`.

| Helper | Choices |
| --- | --- |
| `secondary(satchel, 'swing')` | swing, bounce, wobble, follow-through, breathing, recoil |
| `expression(actor, 'blink')` | blink, surprised, frown, gaze, nervous, relief |
| `effect(socket, 'dust')` | dust, splash, impact, sweat, surprise, glint, breath, streak, trail, looping steam and particles |
| `lighting(scene, 'studio')` | studio, theatre, daylight |

Use a dedicated pivot for secondary motion. Avoid two controllers writing the same transform. Expressions use available Studio controls named eyeL, eyeR, pupilL, pupilR, browL and browR. Missing controls are skipped. The optional anchor positions the effect in local metres, Y up. It defaults to the actor origin. Streak and trail extend toward local negative X. Adjust `hit.group` to orient or scale an effect. Position the lighting group at the feet and hide `lights.shadow` if your scene already provides contact shadows. Its soft disc is independent of renderer shadow maps.

## Stand a puppet in a meadow

```js
import { meadow } from '@naiveit/puppet'

const field = meadow(scene, { radius: 4, tufts: 9000 })
field.spots.set([-0.16, 0, 0.5, 1, 0.16, 0, 0.5, 1])
function afterPose(ms) { field.sample(ms) }
function unmount() { field.dispose() }
```

Place the group origin at the actor's feet. `sample(ms)` seeks the wind. The same time gives the same field, and the gust repeats every `loopMs`, 8000 by default. The wind blows toward local positive X.

Each spot is a foot. It takes four numbers in local metres: x, z, reach and press. Grass leans away from the spot inside the reach and is pressed within 0.4 of it. Set press to 0 while the foot is in the air and to 1 when it lands. Write the spots again when the actor moves. The `spots` option sets how many the field has, 4 by default and 8 at most.

Blades take the ground's normal and the turf's colour at the root, so the field shades as one surface and shows the shadows cast on it. Pass `ground(x, z)` for a slope or a hill. Blades shrink toward the rim, so the patch ends without a wall. Set `height` for the typical blade height, 0.2 by default, and `seed` for another layout. The blades receive shadows and cast none.

## Reach for a target

With an assembled courier, load the named pivots once and move the left hand. The two points are world coordinates in metres. The second point guides the elbow.

```js
import { Vector3 } from 'three'
import { courierSkeleton, limbIK } from '@naiveit/puppet'

const rig = courierSkeleton(courier)
const arm = limbIK(rig, 'armL')
const result = arm.solve(new Vector3(0.22, 0.82, 0.22), new Vector3(0.4, 0.8, -0.1))
```

Use `armL`, `armR`, `legL` or `legR`. A third argument blends the captured forward kinematics (FK) pose at 0 with the inverse kinematics (IK) solution at 1. Set a new base pose and call `arm.captureFK()` before solving against it. `arm.reset()` restores the captured pose. The tip keeps its local orientation. The result reports root-to-target `distance`, whether the full solution was `reachable`, and the remaining distance `error` after blending. For arbitrary three-node limbs use `twoBoneIK(shoulder, elbow, hand, { angles: [45, 166] })`. Angles are interior degrees with 180° straight.

In Studio open **Workshop → Pose rig** for a live example. The blue rings drive hands and feet, green diamonds guide elbows and knees, and gold dots show the 15 body joints. Inspect facial controls and sockets separately. Moving a handle updates the code for that limb. Apply the same base pose before reusing the example.

## Build a skeleton before modeling

```js
import { biped, limb, buildSkeleton } from '@naiveit/puppet'

const tall = biped({ legScale: 1.1, shoulderScale: 0.95 })
scene.add(tall.model)
tall.socket('capMount').add(cap)

const boom = limb('boom', 'base', ['pivot', 'hinge', 'tip'],
  [[0, 0.6, 0], [0.4, 0, 0], [0.35, 0, 0]])
const crane = buildSkeleton({ joints: [{ name: 'base' }] }, boom)
```

`biped()` makes an unmeshed bone tree matching the courier's rest pivots. Adjust arm, leg, shoulder and head scale with positive multipliers. Head scale moves the face controls and cap socket. Attach rigid pieces relative to `joint(name)`, controls through `control(name)` and props at `socket(name)`. Extra modules can reference existing joints by name. Module offsets are local, Y up, in metres. To validate an existing hierarchy without changing it, use `skeleton(model, ...modules)`. Binding preserves existing transforms. Definitions require a single root, unique names, connected parents, valid limits and nonzero limb segments.

## Transfer motion and deform a sleeve

```js
import { skin, retarget, chainIK, springChain } from '@naiveit/puppet'

const sleeveBinding = skin(sleeve, tall.chain('armL'))
const motion = retarget(rig, tall)
motion.apply() // after each source pose
```

Capture both rigs at rest. Matching skeletons transfer joint rotations by name. For different names or raw Three.js groups pass a source-to-target map such as `retarget(courier, inspector, { head: 'cranium' })`. The transfer compensates for rest orientations and leaves the recipient's lengths, translations and scale intact. Call `motion.reset()` to restore its rotations. Solve grip and floor targets on the recipient after transfer when proportions differ.

Use a mounted, subdivided leaf mesh aligned with a consecutive chain of Three.js bones at rest. Keep both under the same actor. `skin` creates a weighted sibling sharing the material and hides the source. It blends between adjacent bones over the final fraction of each segment (default 0.35). Use separate meshes for separate chains. `sleeveBinding.dispose()` removes the generated mesh and restores the original. Use `validateSkin(skinnedMesh)` to check imported four-influence attributes and weights.

For longer links, `const tail = chainIK(nodes)` provides a FABRIK solver with `tail.solve(worldTarget, weight)`. For live follow-through use `const spring = springChain(nodes)` and `spring.update(deltaSeconds)` instead. Springs depend on frame history. Call `spring.reset()` after teleports and replay the same time steps for repeatable captures. Solvers require direct parent links, fixed offsets and positive uniform joint and ancestor scales.

## Replay construction

Pass a visible, painted Three.js group in its assembled pose to `workshop(courier).play()` in a browser with an existing render loop. For playback controls, keep the returned controller.

```js
import { workshop } from '@naiveit/puppet'

const build = workshop(courier, { skeleton: rig, accessories: ['crown', 'visor'], pose: bowAt })
build.seek('dress')
build.explode(0.6)
console.log(build.inspect('crown'))
```

Pass the skeleton returned by `courierSkeleton(courier)` as `rig`. Workshop uses declared joints or Three.js bones. Without either it starts with blockout. Supply the mesh names to hold back until Dress. A pose callback receives elapsed milliseconds from Animation onwards, with zero representing the starting pose. Without it the preview turns. An optional `render(ms, stage)` callback can redraw the scene. Use `.sample(ms)` for an external clock, `.seek(ms)` or `.seek('paint')` to pause and inspect, and `.explode(0)` to reassemble before playing. `.dispose()` restores the original group and releases preview resources. Studio's **Workshop** uses the courier's own Sculta files for its source inspector.

## Pose a puppet

Pass a Three.js group, such as the scene from GLTFLoader. The example expects a uniquely named mesh called sleeve. Coordinates use glTF metres and Y up. Pivots are relative to their parents. Bind once before posing. The prop must already have a parent.

```js
import { paintCast, bindRig, socket, alignSockets, disposePuppet } from '@naiveit/puppet'
import { sampleKeys } from '@naiveit/puppet/choreo'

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
import { blank, createCarver } from '@naiveit/puppet/carve'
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

## Pose a terrier

Bind a fresh model from `dog.glb` once. Head size, body length and leg length default to 1 and clamp to 0.8–1.2. Walk and wag count cycles. Sample the pose again at any time to scrub.

```ts
import { bindQuadruped, limbIK } from '@naiveit/puppet'

const dog = bindQuadruped(model, { head: 1.05, legs: 0.95 })
dog.pose({ sniff: 0, walk: 0.25, sit: 0, beg: 0, wag: 0.5, tilt: 0 })
const foreleg = limbIK(dog.skeleton, 'frontL')
```

`quadrupedModules()` describes the torso, head, tail, iris controls, mouth socket and four chains (`frontL`, `frontR`, `hindL`, `hindR`). Attach a prop to `dog.mouth` to follow the muzzle.

## Adjust a biped's build

Call `bindBuild(model)` once on the assembled courier before posing it. Pass the build and the four size settings to `apply`. Use the returned factors and offsets when posing the joints and placing the parcel.

```ts
import { bindBuild } from '@naiveit/puppet'

const body = bindBuild(model)
const sizes = { headScale: 1, shoulderScale: 1, armScale: 1, legScale: 1 }
const poseValues = body.apply(0.6, sizes)
```

Build ranges from 0 to 1. At 1 the same figure is stout. Calling `body.apply(0, sizes)` restores the exact original geometry and transforms changed by the binding. Call `body.dispose()` before replacing the model or outfit. It restores those originals and frees the reshaped geometry.
