import {
  BufferGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Matrix4,
  Object3D,
  Points,
  PointsMaterial,
  Quaternion,
  Vector3,
} from 'three'
import { bindKenBody } from './rig'
import { twoBone } from './two-bone'
import { socket } from './socket'

type Controls = { headScale: number; shoulderScale: number; skeleton: boolean; gaze: number }
const { clamp, smoothstep } = MathUtils
const point = (node: Object3D) => node.getWorldPosition(new Vector3())

// Keep the outside of the sleeve facing out, including when the forearm points up.
function boneFrame(direction: Vector3) {
  const y = direction.clone().normalize().negate()
  const z = new Vector3(1, 0, 0).cross(y).normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z))
}

function bindArm(shoulder: Object3D, elbow: Object3D, hand: Object3D, side: number) {
  const arm = twoBone(elbow.position.length(), hand.position.length(), { angles: [34, 166] })
  const delta = new Vector3()
  const pole = new Vector3()
  const wrist = new Vector3()
  const upperRest = boneFrame(elbow.position).invert()
  const lowerRest = boneFrame(hand.position).invert()
  const origin = shoulder.position.clone()
  return (width: number, lift: number, swing: number, progress: number, tip: Vector3) => {
    shoulder.position.copy(origin)
    shoulder.position.x *= width
    shoulder.position.y += lift
    // Solve in torso space. Sweep the wrist forward on the way up to clear the coat.
    delta.set(side * 0.05, -0.92 * arm.length, swing)
    if (progress > 0) {
      wrist.set(0.027, -0.04, 0.032).add(tip)
      delta.lerp(wrist.sub(shoulder.position), progress)
      delta.z += 0.5 * arm.length * Math.sin(progress * Math.PI)
    }
    // Outward bias and a rotating elbow guide avoid flipping as the wrist passes chest height.
    wrist.copy(delta).add(shoulder.position)
    delta.normalize()
    pole.set(0.45 * side, -delta.z, delta.y)
    arm.solve(shoulder.position, wrist, pole)
    shoulder.quaternion.copy(boneFrame(arm.upper)).multiply(upperRest)
    elbow.quaternion.copy(shoulder.quaternion).invert().multiply(boneFrame(arm.lower)).multiply(lowerRest)
    hand.rotation.x = 0.24 - progress * 0.19
  }
}

export function debugRig(model: Object3D, edges: Object3D[], name = 'Ken skeleton') {
  const geometry = new BufferGeometry()
  const positions = new Float32BufferAttribute(new Float32Array(edges.length * 3), 3)
  geometry.setAttribute('position', positions)
  const overlay = { depthTest: false, depthWrite: false, toneMapped: false }
  const lines = new LineSegments(geometry, new LineBasicMaterial({ ...overlay, color: 0x00e8ff }))
  const joints = new Points(
    geometry,
    new PointsMaterial({ ...overlay, color: 0xffcd48, size: 7, sizeAttenuation: false }),
  )
  lines.name = name
  lines.visible = false
  lines.frustumCulled = joints.frustumCulled = false
  lines.renderOrder = 20
  joints.renderOrder = 21
  lines.add(joints)
  model.add(lines)
  return (visible: boolean) => {
    lines.visible = visible
    if (!visible) return
    const inverse = model.matrixWorld.clone().invert()
    edges.forEach((node, i) => {
      const p = point(node).applyMatrix4(inverse)
      positions.setXYZ(i, p.x, p.y, p.z)
    })
    positions.needsUpdate = true
  }
}

export function bindKen(model: Object3D) {
  const { body, head, sides: limbs, centre } = bindKenBody(model)
  const headSize = head.scale.clone()
  const edges = [body, head]
  const sides = limbs.map((limb) => {
    const { sign, shoulder, elbow, hand, hip, knee, foot, eye, pupil } = limb
    edges.push(head, eye, head, shoulder, shoulder, elbow, elbow, hand, body, hip, hip, knee, knee, foot)
    return { ...limb, iris: pupil.position.clone(), arm: bindArm(shoulder, elbow, hand, sign) }
  })
  const debug = debugRig(model, edges)
  const contact = socket(sides[1].whisker, [0.155, 0.016, -0.086])
  const tip = new Vector3()
  const axis = new Vector3(0, 0, 1)
  function pose(timeMs: number, options: Controls) {
    const t = timeMs / 1000
    const step = (a: number, b: number) => smoothstep(t, a, b)
    const pulse = (a: number, b: number, c: number, d: number) => step(a, b) - step(c, d)
    const breath = Math.sin(t * 3.5)
    const suspect = pulse(0.98, 1.12, 2.76, 3.02)
    const shrug = pulse(1.19, 1.6, 2.75, 3)
    const turn = pulse(1.77, 2.21, 2.54, 2.93)
    const inhale = pulse(3.05, 3.56, 3.72, 3.9)
    const sneeze = pulse(3.72, 3.9, 3.93, 4.29)
    const recoil = pulse(3.99, 4.29, 4.3, 4.56)
    const reach = step(4.61, 5.48)
    const glance = pulse(4.32, 4.47, 5.61, 5.75)
    const blink =
      pulse(0.54, 0.61, 0.63, 0.73) + pulse(3.29, 3.49, 4.04, 4.21) + pulse(5.48, 5.54, 5.56, 5.64)
    const gaze = clamp(options.gaze - suspect + 0.7 * turn + glance - 0.85 * step(5.63, 5.76), -1, 1)
    body.rotation.set(
      0.012 * breath - 0.12 * inhale + 0.48 * sneeze - 0.08 * recoil,
      -0.08 * turn,
      0.044 * shrug,
    )
    head.scale.copy(headSize).multiplyScalar(options.headScale)
    head.rotation.set(
      0.02 * breath - 0.21 * inhale + 0.41 * sneeze - 0.14 * recoil + 0.12 * glance,
      -0.66 * turn + 0.09 * glance,
      -0.105 * shrug + 0.12 * sneeze - 0.105 * reach,
    )
    const twist =
      0.07 * shrug -
      0.065 * inhale -
      0.59 * step(3.76, 3.94) +
      0.2 * step(3.96, 4.23) +
      0.065 * step(5.46, 5.64)
    for (const {
      sign: side,
      eye,
      pupil,
      iris,
      brow,
      browY,
      whisker,
      root,
      eyeHeight,
      pupilHeight,
    } of sides) {
      eye.scale.y = eyeHeight * (1 - 0.92 * blink)
      pupil.scale.y = pupilHeight * 0.81 * (1 - 0.95 * blink)
      pupil.visible = blink < 0.8
      const dx = 0.018 * gaze - 0.009
      pupil.position.copy(iris).add(new Vector3(dx, 0.003 - 0.003 * glance, -side * 0.4 * dx))
      pupil.position.y = MathUtils.lerp(pupil.position.y, eye.position.y, blink)
      brow.position.y = browY + 0.005 + 0.011 * side * suspect + 0.015 * glance - 0.012 * blink
      brow.rotation.z = -0.14 * suspect + side * (0.27 * blink - 0.2 * glance)
      whisker.position.copy(root).sub(centre).applyAxisAngle(axis, twist).add(centre)
      whisker.rotation.set(-0.26 * inhale + 0.47 * sneeze, 0, twist + side * (0.04 * breath + 0.14 * inhale))
    }
    body.worldToLocal(contact.getWorldPosition(tip))
    for (const { sign: side, arm } of sides) {
      const right = side > 0
      const lift =
        0.006 * breath +
        (right ? 0.077 * shrug + 0.04 * reach : -0.01 * shrug) +
        0.05 * inhale -
        0.035 * sneeze
      arm(options.shoulderScale, lift, 0.077 + 0.12 * sneeze - 0.045 * inhale, right ? reach : 0, tip)
    }
    model.updateMatrixWorld(true)
    debug(options.skeleton)
  }
  return { pose, head, hand: sides[1].hand }
}
