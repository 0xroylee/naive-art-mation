import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { hop } from '../../meadow/src/hop.js'
const { sin, exp } = Math
const bell = (x) => exp(-x * x)
function cast(node) {
  if (node.isMesh) node.castShadow = true
}
export function actor(model) {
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

export function pose({ body, head, pom, ears, legs }, t, phase, jump, squat, sleep = 0, flick = 0, step = 0) {
  const breath = sin(t * 2.2 + phase)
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
  if (step) {
    body.position.y += 0.052 * step * step
    head.rotation.x += 0.095 * step
    legs.forEach((leg, i) => {
      leg.rotation.x += (i === 0 || i === 3 ? 1 : -1) * 0.56 * step
    })
  }
}
export function leap(seconds, height) {
  const { u, jump } = hop(seconds, height)
  return { jump, lift: height * jump, squat: bell((u + 1.08) * 5) + 0.75 * bell((u - 1.12) * 5) }
}

export function flockLayout(flock) {
  let seed = 9717
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  // Change just the blue-green painted wool hats on the distant carvings.
  const variants = [flock]
  for (const hex of [0xc14728, 0xd58a1d, 0x4c5985, 0x8e3753]) {
    const model = clone(flock)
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
  const closest = [...places]
  closest.sort((a, b) => a.radius - b.radius)
  const sheep = closest.slice(0, 66).map(({ x, z, radius }, index) => ({
    variant: Math.floor(rand() * variants.length),
    scale: (0.5 + 0.12 * rand()) / 2.4,
    angle: (rand() - 0.5) * 0.88,
    x,
    z,
    radius,
    phase: rand() * Math.PI * 2,
    index,
  }))
  return { variants, sheep }
}

export function populate(scene, flock) {
  const { variants, sheep } = flockLayout(flock)
  return sheep.map(({ variant, scale, angle, x, z, radius, phase, index }) => {
    const model = variants[variant].clone()
    model.scale.setScalar(scale)
    model.rotation.y = angle
    model.position.set(x, 0, z)
    scene.add(model)
    return { ...actor(model), radius, phase, index }
  })
}
