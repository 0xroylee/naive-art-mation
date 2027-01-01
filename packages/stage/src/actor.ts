import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

type Side = 'l' | 'r'
const presets = {
  relaxed: { eyeWideLeft: 0.46, eyeWideRight: 0.46 },
  watchful: { eyeWideLeft: 1.1, eyeWideRight: 1.1, browInnerUp: 0.26 },
  welcome: { eyeWideLeft: 0.92, eyeWideRight: 0.92, jawOpen: 0.13 },
  playful: { eyeWideLeft: 0.6, eyeWideRight: 0.65, mouthSmileLeft: 0.48, mouthSmileRight: 0.6 },
  wink: { eyeBlinkLeft: 1, eyeWideRight: 0.6, mouthSmileLeft: 0.72 },
  startled: { jawOpen: 0.55, eyeWideLeft: 1, eyeWideRight: 1, browInnerUp: 0.8 },
  sleepy: { eyeBlinkLeft: 0.7, eyeBlinkRight: 0.7, jawOpen: 0.16 },
  doubtful: { eyeBlinkLeft: 0.24, eyeWideRight: 0.68, mouthUpperUpRight: 0.45 },
  tense: { mouthUpperUpLeft: 0.6, mouthUpperUpRight: 0.6, jawOpen: 0.16, browInnerUp: 0.45 },
  delighted: { eyeWideLeft: 0.6, eyeWideRight: 0.65, mouthSmileLeft: 1, mouthSmileRight: 0.95 },
}
export type Expression = keyof typeof presets

type Weights = Record<string, number>
type Gaze = {
  from?: T.Vector3
  head?: number
  left?: number
  right?: number
  pitch?: number
  roll?: number
  drift?: number
  follow?: number
}
const empty = {}
const { clamp, lerp } = T.MathUtils

export async function loadModel(url: string) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
  return gltf.scene
}

export async function loadActor(url: string) {
  return rigActor(await loadModel(url))
}

// Capture bind rotations once. The scratch vectors belong to this rig, so using
// a second actor (or a detached hand) cannot overwrite a pending calculation.
export function bindBones(model: T.Object3D) {
  const bones = new Map<string, T.Bone>()
  const rest = new Map<string, T.Quaternion>()
  model.traverse((node) => {
    if (!(node instanceof T.Bone)) return
    bones.set(node.name, node)
    rest.set(node.name, node.quaternion.clone())
  })
  const parent = new T.Quaternion(),
    rotation = new T.Quaternion(),
    delta = new T.Quaternion()
  const euler = new T.Euler(0, 0, 0, 'YXZ')
  const direction = new T.Vector3(),
    target = new T.Vector3()
  function bone(name: string) {
    const node = bones.get(name)
    if (!node) throw new Error('Missing rig bone: ' + name)
    return node
  }
  function turn(name: string, pitch = 0, yaw = 0, roll = 0) {
    bone(name)
      .quaternion.copy(rest.get(name)!)
      .multiply(delta.setFromEuler(euler.set(pitch, yaw, roll)))
  }
  function aim(name: string, x: number, y: number, z: number) {
    const node = bone(name)
    node.parent!.getWorldQuaternion(parent)
    rotation.copy(parent).multiply(rest.get(name)!)
    direction.set(0, 1, 0).applyQuaternion(rotation)
    delta.setFromUnitVectors(direction, target.set(x, y, z).normalize())
    node.quaternion.copy(parent.invert().multiply(delta).multiply(rotation))
  }
  return { bone, turn, aim }
}

function ownWeight(weights: Weights, key: string) {
  return Object.hasOwn(weights, key) ? weights[key] : undefined
}

function faceControls(model: T.Group) {
  const channels: { key: string; values: number[]; index: number }[] = []
  model.traverse((node) => {
    if (!(node instanceof T.SkinnedMesh)) return
    node.frustumCulled = false
    if (node.morphTargetDictionary && node.morphTargetInfluences) {
      for (const [key, index] of Object.entries(node.morphTargetDictionary))
        channels.push({ key, index, values: node.morphTargetInfluences })
    }
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (!(material instanceof T.MeshStandardMaterial)) continue
      if (material.name.includes('high-poly')) {
        material.roughness = 0.25
        material.color.multiplyScalar(1.55)
      }
      if (/long01|bob02|ponytail/.test(material.name)) {
        material.side = T.DoubleSide
        material.roughness = 0.45
      }
      if (material.name.includes('suit')) material.side = T.DoubleSide
    }
  })
  function expression(name: Expression, overrides: Weights = empty, alert = 0) {
    const preset: Weights = presets[name]
    const watchful: Weights = presets.watchful
    for (let i = 0; i < channels.length; i++) {
      const { key, values, index } = channels[i]
      let weight = ownWeight(overrides, key) ?? ownWeight(preset, key) ?? 0
      if (alert > 0 && Object.hasOwn(watchful, key)) weight = lerp(weight, watchful[key], alert)
      if (key === 'eyeWideLeft')
        weight *= 1 - (ownWeight(overrides, 'eyeBlinkLeft') ?? ownWeight(preset, 'eyeBlinkLeft') ?? 0)
      if (key === 'eyeWideRight')
        weight *= 1 - (ownWeight(overrides, 'eyeBlinkRight') ?? ownWeight(preset, 'eyeBlinkRight') ?? 0)
      values[index] = weight
    }
  }
  const weights = { mouthSmileLeft: 0, mouthSmileRight: 0, eyeBlinkLeft: 0, eyeBlinkRight: 0 }
  function face(smile: number, blink: number) {
    weights.mouthSmileLeft = weights.mouthSmileRight = smile
    weights.eyeBlinkLeft = weights.eyeBlinkRight = blink
    expression('relaxed', weights)
  }
  return { expression, face }
}

function yawTo(v: T.Vector3) {
  return Math.atan2(v.x, v.z)
}

function pitchTo(v: T.Vector3) {
  return -Math.atan2(v.y, Math.hypot(v.x, v.z))
}

export function rigActor(model: T.Group) {
  const controls = bindBones(model)
  const { bone, aim, turn } = controls
  bone('neck_01')
  bone('head')
  const eyes = bone('gaze_l').getWorldPosition(new T.Vector3())
  const origin = model.worldToLocal(eyes.clone())
  origin.set(0, origin.y, 0)
  const to = new T.Vector3(),
    start = new T.Vector3()
  function eye(key: string, outward: number) {
    const socket = bone(key)
    const parent = socket.parent!
    return (target: T.Vector3, from: T.Vector3, fraction: number, drift: number) => {
      parent.worldToLocal(to.copy(target)).sub(socket.position)
      parent.worldToLocal(start.copy(from)).sub(socket.position)
      const yaw = lerp(clamp(yawTo(start), -0.31, 0.44), clamp(yawTo(to), -0.31, 0.44), fraction)
      turn(key, clamp(pitchTo(to), -0.24, 0.24), yaw + drift + outward)
    }
  }
  // Offset the slightly nasal stock irises.
  const leftEye = eye('gaze_l', 0.055),
    rightEye = eye('gaze_r', -0.055)
  function lookAt(target: T.Vector3, options: Gaze = empty) {
    const {
      from = target,
      head = 1,
      left = 1,
      right = 1,
      pitch = 0,
      roll = 0,
      drift = 0,
      follow = 0.75,
    } = options
    model.worldToLocal(to.copy(target)).sub(origin)
    model.worldToLocal(start.copy(from)).sub(origin)
    const yaw = lerp(clamp(yawTo(start) * follow, -0.36, 0.55), clamp(yawTo(to) * follow, -0.55, 0.55), head)
    const nod = pitch + pitchTo(to) * follow
    turn('neck_01', nod * 0.4, yaw * 0.4, roll * 0.4)
    turn('head', nod * 0.6, yaw * 0.6, roll * 0.6)
    leftEye(target, from, left, drift)
    rightEye(target, from, right, drift)
  }

  function arm(side: Side, sign: number) {
    const upper = 'upperarm_' + side,
      lower = 'lowerarm_' + side
    const shoulder = bone(upper),
      elbow = bone(lower),
      wrist = bone('hand_' + side)
    const pole = new T.Vector3(sign, -1, 0)
    aim(upper, sign * 0.15, -1, 0.05)
    aim(lower, -sign * 0.45, -0.22, 1)
    return { upper, lower, shoulder, elbow, wrist, pole }
  }
  const arms = { l: arm('l', 1), r: arm('r', -1) }
  const root = new T.Vector3(),
    joint = new T.Vector3(),
    axis = new T.Vector3(),
    bend = new T.Vector3()
  const up = new T.Vector3(0, 1, 0),
    across = new T.Vector3(1, 0, 0)

  // Solve in world space from bind pose lengths. The elbow bends toward
  // the projection of the pole onto the plane normal to the shoulder-wrist axis.
  function reach(side: Side, target: T.Vector3, pole = arms[side].pole) {
    const { upper, lower, shoulder, elbow, wrist } = arms[side]
    turn(upper)
    turn(lower)
    shoulder.getWorldPosition(root)
    elbow.getWorldPosition(joint)
    const a = joint.distanceTo(root),
      b = joint.distanceTo(wrist.getWorldPosition(axis))
    axis.subVectors(target, root)
    const distance = clamp(axis.length(), Math.abs(a - b) + 1e-6, a + b - 1e-6)
    if (!axis.lengthSq()) axis.set(0, 0, 1)
    axis.normalize()
    bend.copy(pole).addScaledVector(axis, -pole.dot(axis))
    if (bend.lengthSq() < 1e-8) bend.crossVectors(axis, Math.abs(axis.y) < 0.9 ? up : across)
    const along = (a * a + distance * distance - b * b) / (2 * distance)
    bend.setLength(Math.sqrt(Math.max(0, a * a - along * along))).addScaledVector(axis, along)
    axis.multiplyScalar(distance).sub(bend)
    aim(upper, bend.x, bend.y, bend.z)
    aim(lower, axis.x, axis.y, axis.z)
  }
  function attach(prop: T.Object3D, socket: 'head' | 'hand_l' | 'hand_r', offset: T.Vector3) {
    bone(socket).add(prop)
    prop.position.copy(offset)
  }
  return { model, ...controls, ...faceControls(model), eyes, lookAt, reach, attach }
}
export type Actor = ReturnType<typeof rigActor>
