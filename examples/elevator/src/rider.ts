import { MathUtils, Mesh, type Object3D, Quaternion, Vector3 } from 'three'
import { bindBody, bindLimb } from './rig'
import { socket } from './socket'

type RiderPose = {
  walk: number
  look: number
  sleep: number
  hide: number
  reach: number
  shock: number
  crooked: number
  blink: number
}

const down = new Vector3(0, -1, 0)
const { lerp, smoothstep } = MathUtils

export function bindRider(model: Object3D) {
  const { joint, body, head, sides: limbs } = bindBody(model)
  const skirt = joint('skirt')
  const glasses = joint('glasses', head)
  const bag = joint('bag', body)
  const waist = body.position.y
  // The pleats follow the two knees independently and taper back to the waistband.
  const pleats = skirt.getObjectByName('pleats') as Mesh
  pleats.geometry = pleats.geometry.clone()
  const vertices = pleats.geometry.getAttribute('position')
  const folds = Array.from({ length: vertices.count }, (_, i) => ({
    side: smoothstep(vertices.getX(i), -0.08, 0.08),
    tension: smoothstep(waist - vertices.getY(i), -0.025, 0.31),
    z: vertices.getZ(i),
  }))
  const sides = limbs.map((limb) => {
    const { suffix, hip, knee, foot, eye } = limb
    const lash = joint('lash' + suffix, head)
    const brow = joint('arch' + suffix, head)
    const iris = eye.getObjectByName('iris' + suffix)!
    return {
      ...limb,
      leg: bindLimb(hip, knee, foot),
      iris,
      lash,
      brow,
      pupil: iris.position.clone(),
      browY: brow.position.y,
      lashY: lash.position.y,
    }
  })
  const arm = sides[1]
  const grip = socket(arm.hand, [-0.01, -0.06, 0.014])
  grip.name = 'grip'

  // Solve the satchel-side arm in body space, using the knuckles as the target.
  const chain = bindLimb(arm.shoulder, arm.elbow, arm.hand, {
    min: 0.09,
    max: arm.elbow.position.length() + arm.hand.position.length() - 0.001,
  })
  const forward = new Vector3(0, 0, 1)
  const axis = new Vector3(1, 0, 0)
  const level = new Quaternion()
  const palm = new Quaternion()
  const aim = new Vector3()
  const pole = new Vector3()
  const target = new Vector3()
  function offer(reach: number, hide: number, shock: number) {
    target.set(0.225 - 0.11 * hide, 0.72 + 0.096 * hide + 0.132 * shock, 0.22 + 0.04 * hide)
    target.lerp(aim.set(0.285, 0.535, 0.365), reach)
    target.sub(body.position).applyQuaternion(palm.copy(body.quaternion).invert())
    const pitch = -0.82 + 0.37 * reach - 0.49 * hide
    palm.setFromAxisAngle(axis, pitch)
    target.sub(aim.copy(grip.position).applyQuaternion(palm))
    aim.subVectors(target, arm.shoulder.position).normalize()
    pole.set(0.85, -aim.z, aim.y)
    chain.solve(1, target, pole, palm)
  }

  function pose({ walk, look, sleep, hide, reach, shock, crooked, blink }: RiderPose, lineup = false) {
    // Two planted quarter steps bracket the long swing. The root travels 720 mm.
    const swing = Math.sin(2 * Math.PI * walk)
    const dip = 0.041 * swing * swing + 0.035 * reach + 0.014 * hide
    body.position.y = skirt.position.y = waist - dip
    body.rotation.set(0.24 * reach + 0.045 * sleep - 0.07 * shock, 0.067 * swing - 0.13 * hide, -0.14 * reach)
    skirt.rotation.x = -0.07 * reach

    head.rotation.set(
      0.41 * look * (1 - sleep) + 0.32 * sleep - 0.24 * shock,
      0.44 * look - 0.32 * hide,
      0.26 * sleep - 0.1 * hide + 0.14 * shock,
    )
    glasses.rotation.z = -0.285 * crooked
    bag.rotation.set(-0.34 * hide + 0.195 * reach + 0.052 * swing, -0.22 * hide, -0.24 * hide + 0.08 * reach)
    const closure = Math.max(blink, sleep)
    for (const side of sides) {
      const { sign, hip, leg, eye, iris, pupil, lash, brow } = side
      const phase =
        sign > 0
          ? smoothstep(walk, 0.25, 0.75)
          : 0.5 * (smoothstep(walk, 0, 0.25) + smoothstep(walk, 0.75, 1))
      const stride = 0.72 * (phase - walk)
      const lift = 0.061 * Math.sin(Math.PI * phase * (sign > 0 ? 1 : 2)) ** 2
      hip.position.y = waist - dip
      target.set(hip.position.x, waist - leg.length + lift, hip.position.z + stride)
      leg.solve(1, target, forward, level)
      eye.visible = closure < 0.95
      eye.scale.y = 0.012 + (1 - closure) * (0.89 + 0.46 * shock)
      iris.position.copy(pupil)
      iris.position.x += 0.009 * look
      iris.position.y -= 0.003 * look
      iris.position.z -= sign * 0.004 * look
      lash.position.y = side.lashY - 0.011 * closure + 0.007 * shock
      brow.position.y = side.browY + 0.016 * shock - 0.006 * sleep + 0.007 * hide * sign
      brow.rotation.z = sign * (0.085 * shock - 0.12 * hide)
    }
    const left = sides[0].knee.position.y * Math.sin(sides[0].hip.rotation.x)
    const right = sides[1].knee.position.y * Math.sin(sides[1].hip.rotation.x)
    folds.forEach(({ side, tension, z }, i) => {
      const shift = lerp(left, right, side)
      vertices.setZ(i, z + tension * (0.62 * shift + z * 0.25 * Math.abs(swing)))
    })
    vertices.needsUpdate = true
    pleats.geometry.computeVertexNormals()
    // Hold the folder against the chest. The other arm opens to guard the bag on the ride.
    const free = sides[0]
    free.shoulder.rotation.set(-0.52 - 0.035 * swing - 0.08 * shock, 0, -0.085)
    free.elbow.quaternion.setFromUnitVectors(down, aim.set(1, -0.025, 0.33).normalize())
    free.elbow.quaternion.premultiply(free.shoulder.quaternion.clone().invert())
    if (lineup) {
      arm.shoulder.rotation.set(-0.96, 0, 0.085)
      arm.elbow.quaternion.setFromUnitVectors(down, aim.set(-1, 0.13, 0.075).normalize())
      arm.elbow.quaternion.premultiply(arm.shoulder.quaternion.clone().invert())
      arm.hand.quaternion.identity()
    } else offer(reach, hide, shock)
  }
  return { head, bag, grip, pose }
}
