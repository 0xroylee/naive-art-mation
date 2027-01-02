import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { rigidBatch, skeleton, workshop } from '../../../packages/puppet/src/index.ts'
import { actor, flockLayout, leap, pose } from './flock.js'
import { fieldRadius, place } from './globe.js'
import { beats, speed } from './timeline.js'

const { sin, exp } = Math
const bell = (x) => exp(-x * x)
function cast(node) {
  if (node.isMesh) node.castShadow = true
}
function perform(sheep, ms, phase, jump, squat, sleep) {
  const t = ms / 1000 - (0.65 * Math.max(0, ms - 41500)) / 1000
  const flick = bell((t - 12) * 5) * sin(t * 30)
  pose(sheep, t, phase, jump, squat, sleep, flick)
}

export function create(scene, { pip, flock }, lod = false) {
  const { variants, sheep: places } = flockLayout(flock)
  // Copy the pose into the batch before reusing the rig for the next sheep of that colour.
  const rigs = variants.map(actor)
  const batch = rigidBatch(scene, variants, places.length)
  const detail = lod && batch?.lod({ distance: 8, fps: 15 })
  const crowd = places.map(({ variant, scale, angle, x, z, radius, phase, index }) => {
    const rig = batch ? rigs[variant] : actor(clone(variants[variant]))
    const { model } = rig
    if (!batch) scene.add(model)
    model.scale.setScalar(scale)
    model.rotation.set(0, angle, 0)
    model.position.set(x, 0, z)
    const flat = model.position.clone()
    const yaw = model.quaternion.clone()
    const normal = place(model)
    const home = model.position.clone()
    const facing = model.quaternion.clone()
    return {
      ...rig,
      scale,
      radius,
      phase,
      index,
      flat,
      yaw,
      normal,
      home,
      facing,
      arrival: beats.flock.start + 600 * Math.ceil(Math.log2(index + 2)),
    }
  })
  const wrapper = new T.Group()
  const local = 0.32
  pip.scale.setScalar(local)
  wrapper.scale.setScalar(0.35 / local)
  wrapper.add(pip)
  scene.add(wrapper)
  const hero = actor(pip)
  const joints = []
  pip.getObjectByName('Pip').traverse((node) => {
    if (!node.isMesh)
      joints.push({ name: node.name, parent: node.name === 'Pip' ? undefined : node.parent.name })
  })
  function animate(ms) {
    const { jump, lift, squat } =
      ms < 20000 ? leap((ms - 13000) / 1000, 0.31) : leap((ms - beats.noon.still) / 1000, 0.59)
    wrapper.position.y = lift
    perform(hero, ms, 0, jump, squat, T.MathUtils.smoothstep(ms, 42900, 43500))
  }
  const build = workshop(wrapper, {
    skeleton: skeleton(wrapper, { joints }),
    accessories: ['pom', 'earL', 'earR', 'tail'].map((name) => name + '_•_painted'),
    pose: (elapsed) => animate(beats.alive.start + elapsed),
  })
  wrapper.traverse(cast)
  const dot = new T.Mesh(
    new T.SphereGeometry((0.024 * 0.35) / local),
    new T.MeshBasicMaterial({ color: 0xffc447 }),
  )
  dot.castShadow = true
  scene.add(dot)
  function sample(ms, world, cameraPosition) {
    dot.visible = ms >= 1000 && ms < beats.bones.start
    dot.position.y = 1.3 * (1 - T.MathUtils.smoothstep(ms, 1000, 1450))
    wrapper.visible = ms >= beats.bones.start
    wrapper.position.y = 0
    build.sample(ms - beats.bones.start)
    if (ms >= beats.flock.start) animate(ms)
    hero.legs.forEach((leg, i) => {
      const foot = leg.children.find((child) => !child.isMesh).getWorldPosition(new T.Vector3())
      world.spots.set([foot.x, foot.z, 0.17, 1 - T.MathUtils.smoothstep(wrapper.position.y, 0, 0.09)], 4 * i)
    })
    if (ms >= beats.alive.start)
      hero.head.rotation.y +=
        0.48 *
        sin((ms - 24000) * 0.004) *
        T.MathUtils.smoothstep(ms, 23700, 24000) *
        (1 - T.MathUtils.smoothstep(ms, 25400, 26000))
    let count = 1
    batch?.begin()
    for (const sheep of crowd) {
      const age = (ms - sheep.arrival) / 1000
      if (age < 0) {
        if (batch) break
        sheep.model.visible = false
        continue
      }
      count++
      const { model, flat, yaw, normal, home, facing } = sheep
      const { x, z } = home
      const fall = Math.max(0, (ms - 24000) / 1000 - sheep.radius * 0.11)
      const duration = Math.sqrt(-home.y / 5.3)
      const landed = fall - duration
      const progress = Math.min(1, fall / duration)
      const bounce = landed > 0 ? Math.max(0, landed * (0.86 - 5.3 * landed)) : 0
      const tilt = T.MathUtils.smoothstep(landed, -0.12, 0.04)
      // Match the direction and phase speed of the meadow shader.
      const peak = beats.noon.still + (8000 / (2 * Math.PI)) * (6 / fieldRadius) * (0.31 * x + 0.21 * z)
      const wave = leap((ms - peak) / 1000, 0.2 + (0.18 * sheep.phase) / (2 * Math.PI))
      const rest = 41500 + sheep.phase * 200
      model.visible = true
      model.scale.setScalar(sheep.scale)
      model.position.lerpVectors(flat, home, progress * progress)
      model.position.y += Math.max(0, 0.6 - 5.3 * age * age)
      model.position.addScaledVector(normal, bounce + wave.lift)
      model.quaternion.slerpQuaternions(yaw, facing, tilt)
      const update = () =>
        perform(
          sheep,
          ms,
          sheep.phase,
          wave.jump,
          wave.squat + bell((age - 0.36) * 15) + bell(landed * 22),
          T.MathUtils.smoothstep(ms, rest, rest + 570),
        )
      if (detail && cameraPosition)
        detail.add(sheep.index, model, ms / speed, cameraPosition.distanceTo(model.position), update)
      else {
        update()
        batch?.add(model)
      }
    }
    batch?.end()
    return { count, target: dot.visible ? dot : ms < beats.alive.start ? wrapper : pip }
  }
  return { sample }
}
