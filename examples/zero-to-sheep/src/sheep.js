import * as T from 'three'
import { skeleton, workshop } from '@naiveit/puppet'
import { hop } from '../../meadow/src/hop.js'
import { beats } from './timeline.js'

const { sin, exp } = Math
const bell = (x) => exp(-x * x)
function cast(node) {
  if (node.isMesh) node.castShadow = true
}
function actor(model) {
  const part = (name) => model.getObjectByName(name)
  model.traverse(cast)
  return {
    model,
    body: part('torso'),
    head: part('head'),
    pom: part('pom'),
    ears: ['earL', 'earR'].map(part),
    legs: ['frontL', 'frontR', 'hindL', 'hindR'].map(part),
  }
}

function pose({ body, head, pom, ears, legs }, ms, phase, jump, squat, sleep = 0) {
  const t = ms / 1000 - (0.65 * Math.max(0, ms - 41500)) / 1000
  const breath = sin(t * 2.2 + phase)
  const flick = bell((t - 12) * 5) * sin(t * 30)
  body.position.y = 0.75 + 0.026 * breath - 0.165 * squat - 0.27 * sleep
  body.scale.y = 1 + 0.02 * breath - 0.105 * squat
  head.rotation.set(
    0.073 + 0.48 * sleep + 0.115 * breath - 0.24 * jump + 0.145 * squat,
    0.16 * sin(t + phase),
    -0.075 + 0.085 * sin(t + phase) - 0.17 * jump,
  )
  pom.rotation.z = 0.18 * breath + 0.46 * jump
  ears.forEach((ear, i) => {
    ear.rotation.z = (i ? 1 : -1) * (0.07 * breath + 0.49 * jump + 0.6 * flick)
  })
  legs.forEach((leg, i) => {
    leg.position.y = 0.62 - 0.48 * sleep
    leg.rotation.x = (i < 2 ? -1 : 1) * (jump * (i % 2 ? 0.84 : 0.58) + 1.48 * sleep)
  })
}
function leap(ms, peak, height) {
  const { u, jump } = hop((ms - peak) / 1000, height)
  return { jump, lift: height * jump, squat: bell((u + 1.08) * 5) + 0.75 * bell((u - 1.12) * 5) }
}

function populate(scene, flock) {
  let seed = 9717
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  // Change just the blue-green painted wool hats on the distant carvings.
  const variants = [flock]
  for (const hex of [0xc14728, 0xd58a1d, 0x4c5985, 0x8e3753]) {
    const model = flock.clone()
    const dye = new T.Color(hex)
    model
      .getObjectByName('head')
      .children.filter((n) => n.isMesh)
      .forEach((n) => {
        n.geometry = n.geometry.clone()
        const c = n.geometry.attributes.color
        for (let i = 0; i < c.count; i++) {
          if (c.getZ(i) > c.getX(i) * 1.6) {
            const light = c.getY(i) * 9
            c.setXYZ(i, dye.r * light, dye.g * light, dye.b * light)
          }
        }
      })
    variants.push(model)
  }

  // Stagger rows and leave a viewing lane in front of Pip.
  const places = []
  for (let row = -3; row <= 5; row++) {
    for (let col = -6; col <= 6; col++) {
      const x = (col + Math.abs(row % 2) * 0.5) * 0.68 + (rand() - 0.5) * 0.04
      const z = row * 0.77 + (rand() - 0.5) * 0.04
      const radius = Math.hypot(x, z)
      if (radius < 1.12 || radius > 4 || (z > 0 && z < 2 && Math.abs(x) < 0.6)) continue
      places.push({ x, z, radius })
    }
  }
  return places
    .toSorted((a, b) => a.radius - b.radius)
    .slice(0, 66)
    .map(({ x, z, radius }, i) => {
      const model = variants[Math.floor(rand() * variants.length)].clone()
      model.scale.setScalar((0.5 + 0.12 * rand()) / 2.4)
      model.rotation.y = (rand() - 0.5) * 0.88
      model.position.set(x, 0, z)
      scene.add(model)
      return {
        ...actor(model),
        radius,
        phase: rand() * Math.PI * 2,
        arrival: beats.flock.start + 600 * Math.ceil(Math.log2(i + 2)),
      }
    })
}
export function create(scene, { pip, flock }) {
  const crowd = populate(scene, flock)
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
    const { jump, lift, squat } = ms < 20000 ? leap(ms, 13000, 0.31) : leap(ms, beats.noon.still, 0.59)
    wrapper.position.y = lift
    pose(hero, ms, 0, jump, squat, T.MathUtils.smoothstep(ms, 42900, 43500))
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
  function sample(ms, world) {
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
    for (const sheep of crowd) {
      const age = (ms - sheep.arrival) / 1000
      sheep.model.visible = age >= 0
      if (age < 0) continue
      count++
      const { x, z } = sheep.model.position
      const floor = world.ground(x, z)
      const fall = Math.max(0, (ms - 24000) / 1000 - sheep.radius * 0.11)
      const landed = fall - Math.sqrt(-floor / 5.3)
      const bounce = landed > 0 ? Math.max(0, landed * (0.86 - 5.3 * landed)) : 0
      const tilt = T.MathUtils.smoothstep(landed, -0.12, 0.04)
      sheep.model.rotation.x = 0.128 * z * tilt
      sheep.model.rotation.z = -0.128 * x * tilt
      // Match the direction and phase speed of the meadow shader.
      const peak = beats.noon.still + (8000 / (2 * Math.PI)) * (6 / 4.5) * (0.31 * x + 0.21 * z)
      const wave = leap(ms, peak, 0.2 + (0.18 * sheep.phase) / (2 * Math.PI))
      const rest = 41500 + sheep.phase * 200
      sheep.model.position.y =
        wave.lift + Math.max(0, 0.6 - 5.3 * age * age) + Math.max(floor, -5.3 * fall * fall) + bounce
      pose(
        sheep,
        ms,
        sheep.phase,
        wave.jump,
        wave.squat + bell((age - 0.36) * 15) + bell(landed * 22),
        T.MathUtils.smoothstep(ms, rest, rest + 570),
      )
    }
    return { count, target: dot.visible ? dot : ms < beats.alive.start ? wrapper : pip }
  }
  return { sample }
}
