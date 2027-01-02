import { Object3D } from 'three'
import { limb, skeleton, type SkeletonModule } from './skeleton.js'

export type QuadrupedPose = {
  sniff: number
  walk: number
  sit: number
  beg: number
  wag: number
  tilt: number
}

export type QuadrupedProportions = { head?: number; body?: number; legs?: number }

function multiplier(value = 1) {
  return Number.isFinite(value) ? Math.max(0.8, Math.min(1.2, value)) : 1
}

// Stretch only the carving. Nonuniform scale above a rotating joint would shear the paws.
function stretch(joint: Object3D, axis: 'y' | 'z', factor: number) {
  if (factor === 1) return
  const carving = new Object3D()
  carving.add(...joint.children)
  carving.scale[axis] = factor
  joint.add(carving)
}

export function quadrupedModules(): SkeletonModule[] {
  return [
    {
      joints: [{ name: 'torso' }, { name: 'head', parent: 'torso' }, { name: 'tail', parent: 'torso' }],
      controls: ['irisL', 'irisR'].map((name) => ({ name, joint: 'head' })),
      sockets: [{ name: 'mouth', joint: 'head' }],
    },
    ...['L', 'R'].flatMap((side) => [
      limb('front' + side, 'torso', ['front' + side, 'carpal' + side, 'frontPaw' + side]),
      limb('hind' + side, 'torso', ['hind' + side, 'hock' + side, 'hindPaw' + side]),
    ]),
  ]
}

export function bindQuadruped(model: Object3D, options: QuadrupedProportions = {}) {
  const body = multiplier(options.body)
  const legs = multiplier(options.legs)
  function joint(name: string, parent: Object3D) {
    const node = model.getObjectByName(name)
    if (!node) throw new Error(`Missing terrier joint ${name}`)
    parent.attach(node)
    return node
  }
  const torso = joint('torso', model)
  stretch(torso, 'z', body)
  const head = joint('head', torso)
  const tail = joint('tail', torso)
  tail.position.z *= body
  const mouth = new Object3D()
  mouth.name = 'mouth'
  mouth.position.set(0, 0.031, 0.186)
  head.add(mouth)
  const sides = ['L', 'R'].map((side, i) => {
    const iris = joint('iris' + side, head)
    const front = joint('front' + side, torso)
    stretch(front, 'y', legs)
    const wrist = joint('carpal' + side, front)
    stretch(wrist, 'y', legs)
    const forepaw = joint('frontPaw' + side, wrist)
    const hip = joint('hind' + side, torso)
    stretch(hip, 'y', legs)
    const hock = joint('hock' + side, hip)
    stretch(hock, 'y', legs)
    const paw = joint('hindPaw' + side, hock)

    for (const node of [wrist, forepaw, hock, paw]) node.position.y *= legs
    front.position.z *= body
    return { sign: i ? 1 : -1, iris, eyeY: iris.position.y, front, wrist, forepaw, hip, hock, paw }
  })
  head.position.z *= body
  head.scale.setScalar(multiplier(options.head))
  const left = sides[0]
  const foreLength = -left.wrist.position.y - left.forepaw.position.y
  const hindLength = -left.hock.position.y - left.paw.position.y
  // Toe pivots sit one paw radius above the floor, even when the shins grow.
  const standing = hindLength + 0.019
  const offset = foreLength + 0.018 - standing
  for (const side of sides) side.front.position.y = offset
  const shoulderRadius = Math.hypot(left.front.position.z, offset)
  const shoulderAngle = Math.atan2(offset, left.front.position.z)
  function pose({ sniff, walk, sit, beg, wag, tilt }: QuadrupedPose) {
    const seated = sit * (1 - beg)
    const stride = Math.sin(2 * Math.PI * walk) * (1 - seated) * (1 - beg)
    // Pitch around the hips just enough to keep the forepaws down as the rump settles.
    const sink = (standing - 0.087) * seated
    const rise = Math.asin((offset + sink) / shoulderRadius) - shoulderAngle + 1.07 * beg
    // Lower the shoulders over the planted diagonal as the other pair swings.
    const drop = foreLength * (1 - Math.cos(0.52 * stride))
    torso.position.y = standing - sink - drop
    const rearStep = Math.sign(stride) * Math.acos(1 - drop / hindLength)
    const bend = Math.acos(1 - sink / hindLength)
    torso.rotation.x = -rise
    tail.rotation.set(rise, 0.68 * Math.sin(2 * Math.PI * wag), 0, 'YXZ')
    head.rotation.set(rise - 0.46 * sniff - 0.54 * beg, 0.12 * tilt, 0.41 * tilt)
    for (const { sign, iris, eyeY, front, wrist, forepaw, hip, hock, paw } of sides) {
      iris.position.y = eyeY + 0.004 * Math.min(1, sniff * 2 + beg)
      const step = sign * stride
      const lift = Math.max(0, step)
      const rearLift = Math.max(0, -step)
      front.rotation.x = rise - step * 0.52 - lift * 0.42 - beg * (2.04 + sign * 0.22)
      wrist.rotation.x = beg * 0.84 + lift * 0.76
      forepaw.rotation.x = rise - front.rotation.x - wrist.rotation.x + beg * 0.9
      // The two equal hind segments fold in opposite directions as the rump drops.
      hip.rotation.x = rise - bend + sign * rearStep - rearLift * 0.42
      hock.rotation.x = 2 * bend + rearLift * 0.76
      paw.rotation.x = rise - hip.rotation.x - hock.rotation.x
    }
  }
  return { skeleton: skeleton(model, ...quadrupedModules()), head, mouth, pose }
}
