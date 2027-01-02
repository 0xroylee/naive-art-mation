import { bindBuild, disposePuppet, effect, meadow, paintCast, skin } from '@naiveit/puppet'
import { BoxGeometry, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { actor } from './actor.js'

function mount(scene, model, x) {
  const { rig, root, sizes, pose } = actor(model)
  root.position.x = x
  scene.add(root)
  const grip = rig.socket('gripL')
  const vest = new Mesh(new BoxGeometry(0.24, 0.17, 0.24), new MeshStandardMaterial({ color: 0x268b67 }))
  vest.position.y = 0.18
  vest.visible = false
  rig.joint('torso').add(vest)
  // A separate cloth strip along the arm follows both bones.
  const strip = new Mesh(new BoxGeometry(0.04, 0.39, 0.025, 1, 10, 1), vest.material)
  strip.position.copy(rig.joint('shoulderL').getWorldPosition(new Vector3())).sub(root.position)
  strip.position.y -= 0.195
  strip.position.z += 0.056
  root.add(strip)
  const paint = paintCast(root)
  const cloth = skin(strip, rig.chain('armL'))
  const build = bindBuild(root)
  const cue = effect(grip, 'glint')
  return {
    root,
    grip,
    pose,
    vest,
    cue,
    swap() {
      vest.visible = true
      paint.setFinish('tempera')
      build.apply(0.48, sizes)
      cue.sample(140)
    },
    dispose() {
      cue.sample(-1)
      cue.dispose()
      build.apply(0, sizes)
      build.dispose()
      cloth.dispose()
      disposePuppet(root)
    },
  }
}

// Every render below uses the host's original scene, renderer and context.
export function replacePair(scene, model, seed, render) {
  const start = scene.children.length
  const a = mount(scene, model, -0.68),
    b = mount(scene, model, 0.68)
  const field = (fieldSeed) => meadow(scene, { seed: fieldSeed, tufts: 256, radius: 1.95 })
  const first = field(seed)
  first.sample(250)
  render()
  first.dispose()
  const second = field(seed + 1)
  second.sample(700)
  a.swap()
  b.swap()
  a.pose(1)
  b.pose(2)
  render()
  const map = b.vest.material.map
  let released = 0
  const release = () => released++
  map.addEventListener('dispose', release)
  const before = b.grip.getWorldPosition(new Vector3())
  a.dispose()
  b.pose(4)
  b.cue.sample(280)
  render()
  if (
    released ||
    b.vest.material.map !== map ||
    !b.vest.visible ||
    !b.cue.group.visible ||
    b.cue.group.parent !== b.grip ||
    b.root.getObjectByName('gripL') !== b.grip ||
    !(before.distanceTo(b.grip.getWorldPosition(new Vector3())) > 0.01)
  )
    throw Error('Surviving actor lost its paint, outfit, effect, socket or motion')
  b.dispose()
  map.removeEventListener('dispose', release)
  second.dispose()
  render()
  if (released !== 1 || scene.children.length !== start)
    throw Error('Cycle failed to release paint or detach objects')
}
