import { Bone, Matrix4, Mesh, Object3D, Quaternion, SkinnedMesh, Vector3 } from 'three'

export type LocalAxis = [number, number, number]
export type RigMap = {
  joints: Record<
    'body' | 'head' | 'leftEye' | 'rightEye' | 'upperArm' | 'forearm' | 'hand',
    { aliases: string[]; turn: LocalAxis; aim: LocalAxis }
  >
  morphs: Record<'blink' | 'doubt' | 'press', string[]>
  grip: { position: LocalAxis; quaternion: [number, number, number, number] }
}

export const inspectorRig: RigMap = {
  joints: {
    body: { aliases: ['Spine', 'thorax'], turn: [0, 1, 0], aim: [1, 0, 0] },
    head: { aliases: ['Head', 'cranium'], turn: [0, 1, 0], aim: [1, 0, 0] },
    leftEye: { aliases: ['LeftEye', 'oculusL'], turn: [0, 1, 0], aim: [1, 0, 0] },
    rightEye: { aliases: ['RightEye', 'oculusR'], turn: [0, 1, 0], aim: [1, 0, 0] },
    upperArm: { aliases: ['LeftArm', 'humerusL'], turn: [0, 0, 1], aim: [1, 0, 0] },
    forearm: { aliases: ['LeftForeArm', 'ulnaL'], turn: [0, 0, 1], aim: [1, 0, 0] },
    hand: { aliases: ['LeftHand', 'carpusL'], turn: [0, 0, 1], aim: [1, 0, 0] },
  },
  morphs: { blink: ['EyeBlink', 'Blink'], doubt: ['BrowDoubt', 'Doubt'], press: ['LipPress', 'Press'] },
  grip: { position: [0.022, -0.061, 0.028], quaternion: [0, 0, 0, 1] },
}

type Joint = keyof RigMap['joints']
type Morph = keyof RigMap['morphs']
type JointBinding = { bone: Bone; rest: Quaternion; turn: Vector3; aim: Vector3 }
type MorphBinding = { weights: number[]; index: number; rest: number }

function axis(values: LocalAxis, label: string) {
  const vector = new Vector3(...values)
  if (!values.every(Number.isFinite) || vector.lengthSq() === 0) {
    throw Error(`Invalid local axis ${label}`)
  }
  return vector.normalize()
}

export function bindActor(model: Object3D, rig: RigMap) {
  const bones: Bone[] = []
  const skins: SkinnedMesh[] = []
  const meshes: Mesh[] = []
  model.traverse((node) => {
    if (node instanceof Bone) bones.push(node)
    if (node instanceof Mesh) meshes.push(node)
    if (node instanceof SkinnedMesh) skins.push(node)
  })
  if (!skins.length) throw Error('Actor has no skinned mesh')
  for (const mesh of skins) {
    const skeleton = mesh.skeleton
    const weights = mesh.geometry.getAttribute('skinWeight')
    const joints = mesh.geometry.getAttribute('skinIndex')
    const vertices = mesh.geometry.getAttribute('position')?.count
    if (
      !skeleton?.bones.length ||
      skeleton.boneInverses.length !== skeleton.bones.length ||
      !weights ||
      weights.count !== vertices ||
      weights.itemSize !== 4 ||
      !joints ||
      joints.count !== vertices ||
      joints.itemSize !== 4
    ) {
      throw Error(`Incomplete skin on ${mesh.name}`)
    }
    for (let vertex = 0; vertex < weights.count; vertex++) {
      let sum = 0
      for (let influence = 0; influence < 4; influence++) {
        const index = joints.getComponent(vertex, influence)
        const weight = weights.getComponent(vertex, influence)
        if (
          !Number.isInteger(index) ||
          index < 0 ||
          index >= skeleton.bones.length ||
          !Number.isFinite(weight) ||
          weight < 0
        ) {
          throw Error(`Invalid skin influence on ${mesh.name} at vertex ${vertex}`)
        }
        sum += weight
      }
      if (Math.abs(1 - sum) > 0.002) throw Error(`Invalid skin weights on ${mesh.name} at vertex ${vertex}`)
    }
  }
  const joints = {} as Record<Joint, JointBinding>
  const boundBones = new Set<Bone>()
  for (const name of Object.keys(rig.joints) as Joint[]) {
    const setting = rig.joints[name]
    const matches = bones.filter((bone) => setting.aliases.includes(bone.name))
    if (matches.length !== 1) {
      throw Error(`Expected one bone for ${name} (${setting.aliases.join(', ')}), found ${matches.length}`)
    }
    const [bone] = matches
    if (boundBones.has(bone)) throw Error(`Bone ${bone.name} mapped more than once`)
    if (!skins.some((mesh) => mesh.skeleton.bones.includes(bone))) {
      throw Error(`Mapped bone ${bone.name} is outside the skin`)
    }
    boundBones.add(bone)
    joints[name] = {
      bone,
      rest: bone.quaternion.clone(),
      turn: axis(setting.turn, `${name}.turn`),
      aim: axis(setting.aim, `${name}.aim`),
    }
  }

  const morphs = {} as Record<Morph, MorphBinding[]>
  const boundMorphs = new Set<string>()
  for (const name of Object.keys(rig.morphs) as Morph[]) {
    const bindings = []
    for (const mesh of meshes) {
      const dictionary = mesh.morphTargetDictionary ?? {}
      const keys = rig.morphs[name].filter((alias) => Object.hasOwn(dictionary, alias))
      if (!keys.length) continue
      if (keys.length > 1) throw Error(`Ambiguous morph ${name} on ${mesh.name}`)
      const weights = mesh.morphTargetInfluences
      const index = dictionary[keys[0]]
      if (
        !weights ||
        !Number.isInteger(index) ||
        !Number.isFinite(weights[index]) ||
        !mesh.geometry.morphAttributes.position?.[index]
      ) {
        throw Error(`Invalid morph ${keys[0]} on ${mesh.name}`)
      }
      const key = `${mesh.id}:${index}`
      if (boundMorphs.has(key)) throw Error(`Morph ${keys[0]} mapped more than once on ${mesh.name}`)
      boundMorphs.add(key)
      bindings.push({ weights, index, rest: weights[index] })
    }
    if (!bindings.length) throw Error(`Missing morph ${name} (${rig.morphs[name].join(', ')})`)
    morphs[name] = bindings
  }

  const socket = new Object3D()
  socket.name = 'stamp-grip'
  socket.position.set(...rig.grip.position)
  socket.quaternion.set(...rig.grip.quaternion).normalize()
  joints.hand.bone.add(socket)

  const turnRotation = new Quaternion()
  const aimRotation = new Quaternion()
  const attachment = new Matrix4()
  const inverseContact = new Matrix4()

  function pose(joint: Joint, turn: number, aim: number) {
    const { bone, rest, turn: turnAxis, aim: aimAxis } = joints[joint]
    bone.quaternion
      .copy(rest)
      .multiply(turnRotation.setFromAxisAngle(turnAxis, turn))
      .multiply(aimRotation.setFromAxisAngle(aimAxis, aim))
  }

  return {
    socket,
    pose,
    gaze(turn: number, aim: number) {
      pose('leftEye', turn, aim)
      pose('rightEye', turn, aim)
    },
    expression(name: Morph, value: number) {
      for (const { weights, index, rest } of morphs[name]) {
        weights[index] = rest + (1 - rest) * Math.min(1, Math.max(0, value))
      }
    },
    grip(prop: Object3D, contact: Object3D) {
      if (contact.parent !== prop || !prop.parent)
        throw Error('Grip requires a mounted prop and its local contact')
      socket.updateWorldMatrix(true, false)
      prop.parent.updateWorldMatrix(true, false)
      contact.updateMatrix()
      inverseContact.copy(contact.matrix).invert()
      attachment.copy(prop.parent.matrixWorld).invert().multiply(socket.matrixWorld).multiply(inverseContact)
      attachment.decompose(prop.position, prop.quaternion, prop.scale)
      prop.updateWorldMatrix(false, true)
    },
    reset() {
      for (const { bone, rest } of Object.values(joints)) bone.quaternion.copy(rest)
      for (const mappings of Object.values(morphs)) {
        for (const { weights, index, rest } of mappings) weights[index] = rest
      }
    },
  }
}
