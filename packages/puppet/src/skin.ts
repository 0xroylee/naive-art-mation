import {
  Bone,
  Float32BufferAttribute,
  Line3,
  MathUtils,
  type Mesh,
  type Object3D,
  Skeleton as ThreeSkeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from 'three'

/** Validate imported or generated four-influence skin data before posing. */
export function validateSkin(mesh: SkinnedMesh) {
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

/** Bind a mounted, subdivided mesh along an ordered chain. Blend near the ends of each link. */
export function skin(source: Mesh, chain: readonly Object3D[], blend = 0.35) {
  const parent = source.parent
  if (!parent || source instanceof SkinnedMesh || source.children.length)
    throw Error('Expected a mounted leaf mesh')
  if (!(blend > 0 && blend <= 1)) throw Error('Blend must be in (0, 1]')
  if (chain.length < 2 || chain.length > 65536) throw Error('Expected a bone chain')
  const bones = chain.map((node, i) => {
    if (!(node instanceof Bone) || (i && node.parent !== chain[i - 1]))
      throw Error('Expected consecutive bones')
    return node
  })
  source.updateWorldMatrix(true, false)
  const points = bones.map((bone) => bone.getWorldPosition(new Vector3()))
  const segments = points.slice(1).map((end, i) => {
    const line = new Line3(points[i], end)
    if (!(line.distanceSq() > 0 && Number.isFinite(line.distanceSq())))
      throw Error('Zero length bone at ' + bones[i].name)
    return line
  })
  const position = source.geometry.getAttribute('position')
  if (!position?.count) throw Error('Expected vertices to skin')
  const indices = new Uint16Array(position.count * 4)
  const weights = new Float32Array(position.count * 4)
  const vertex = new Vector3()
  const closest = new Vector3()
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i).applyMatrix4(source.matrixWorld)
    if (!Number.isFinite(vertex.lengthSq())) throw Error('Invalid skin vertex: ' + i)
    let best = Infinity
    for (const [j, line] of segments.entries()) {
      const t = line.closestPointToPointParameter(vertex, true)
      const distance = line.at(t, closest).distanceToSquared(vertex)
      if (distance >= best) continue
      best = distance
      const mix = MathUtils.smoothstep(t, 1 - blend, 1)
      indices[4 * i] = j
      indices[4 * i + 1] = j + 1
      weights[4 * i] = 1 - mix
      weights[4 * i + 1] = mix
    }
  }
  const geometry = source.geometry.clone()
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4))
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
  const mesh = new SkinnedMesh(geometry, source.material)
  mesh.name = source.name
  mesh.position.copy(source.position)
  mesh.quaternion.copy(source.quaternion)
  mesh.scale.copy(source.scale)
  mesh.castShadow = source.castShadow
  mesh.receiveShadow = source.receiveShadow
  mesh.frustumCulled = false
  const skeleton = new ThreeSkeleton(bones)
  mesh.bind(skeleton, source.matrixWorld)
  validateSkin(mesh)
  const visible = source.visible
  mesh.visible = visible
  source.visible = false
  parent.add(mesh)
  let disposed = false
  return {
    mesh,
    dispose() {
      if (disposed) return
      disposed = true
      source.visible = visible
      mesh.removeFromParent()
      geometry.dispose()
      skeleton.dispose()
    },
  }
}
