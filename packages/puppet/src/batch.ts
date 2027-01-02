import {
  type BufferGeometry,
  DynamicDrawUsage,
  InstancedMesh,
  Material,
  Matrix4,
  type Mesh,
  NormalBlending,
  Object3D,
  Sphere,
} from 'three'

function supported(mesh: Mesh): mesh is Mesh<BufferGeometry, Material> {
  const { geometry, material } = mesh
  return (
    mesh.type === 'Mesh' &&
    !('isInstancedMesh' in mesh || 'isBatchedMesh' in mesh || 'isSkinnedMesh' in mesh) &&
    !('isInstancedBufferGeometry' in geometry) &&
    !mesh.morphTargetInfluences &&
    !mesh.customDepthMaterial &&
    !mesh.customDistanceMaterial &&
    mesh.onBeforeRender === Object3D.prototype.onBeforeRender &&
    mesh.onAfterRender === Object3D.prototype.onAfterRender &&
    mesh.onBeforeShadow === Object3D.prototype.onBeforeShadow &&
    mesh.onAfterShadow === Object3D.prototype.onAfterShadow &&
    !Array.isArray(material) &&
    ['MeshBasicMaterial', 'MeshStandardMaterial', 'MeshLambertMaterial', 'MeshPhongMaterial'].includes(
      material.type,
    ) &&
    !material.transparent &&
    material.blending === NormalBlending &&
    material.onBeforeCompile === Material.prototype.onBeforeCompile &&
    material.onBeforeRender === Material.prototype.onBeforeRender
  )
}

type Draw = { source: Mesh; copies: number; instances?: InstancedMesh }

// Enclose all instance origins, then pad by the largest possible transformed
// distance from the origin. The Frobenius norm bounds stretch even under shear.
function updateBounds(mesh: InstancedMesh) {
  const sphere = (mesh.boundingSphere ??= new Sphere())
  if (!mesh.count) return sphere.makeEmpty()
  const { geometry } = mesh
  if (!geometry.boundingSphere) geometry.computeBoundingSphere()
  const local = geometry.boundingSphere!
  const m = mesh.instanceMatrix.array
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity
  let stretchSq = 0
  for (let i = 0; i < mesh.count * 16; i += 16) {
    // A manually supplied projective matrix needs Three's homogeneous divide.
    if (m[i + 3] || m[i + 7] || m[i + 11] || m[i + 15] !== 1) return mesh.computeBoundingSphere()
    const x = m[i + 12],
      y = m[i + 13],
      z = m[i + 14]
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    minZ = Math.min(minZ, z)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
    maxZ = Math.max(maxZ, z)
    stretchSq = Math.max(
      stretchSq,
      m[i] ** 2 +
        m[i + 1] ** 2 +
        m[i + 2] ** 2 +
        m[i + 4] ** 2 +
        m[i + 5] ** 2 +
        m[i + 6] ** 2 +
        m[i + 8] ** 2 +
        m[i + 9] ** 2 +
        m[i + 10] ** 2,
    )
  }
  sphere.center.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2)
  sphere.radius =
    Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) / 2 +
    Math.sqrt(stretchSq) * (local.center.length() + local.radius)
}

// Most attachments only translate and scale. Multiply just the nonzero
// terms of those local matrices, including the parent's homogeneous row.
function updateWorld(node: Object3D, parent: Object3D | undefined) {
  const { matrix, matrixWorld, quaternion: q } = node
  if (
    parent &&
    node.matrixAutoUpdate &&
    node.matrixWorldAutoUpdate &&
    !node.pivot &&
    q.x === 0 &&
    q.y === 0 &&
    q.z === 0
  ) {
    const { position: p, scale: s } = node
    matrix.makeScale(s.x, s.y, s.z).setPosition(p)
    const a = parent.matrixWorld.elements
    const b = matrixWorld.elements
    for (let i = 0; i < 4; i++) {
      b[i] = a[i] * s.x
      b[i + 4] = a[i + 4] * s.y
      b[i + 8] = a[i + 8] * s.z
      b[i + 12] = a[i] * p.x + a[i + 4] * p.y + a[i + 8] * p.z + a[i + 12]
    }
  } else {
    if (node.matrixAutoUpdate) node.updateMatrix()
    if (node.matrixWorldAutoUpdate) {
      if (parent) matrixWorld.multiplyMatrices(parent.matrixWorld, matrix)
      else matrixWorld.copy(matrix)
    }
  }
  node.matrixWorldNeedsUpdate = false
}

function custom({ node }: { node: Object3D }) {
  return (
    node.traverseVisible !== Object3D.prototype.traverseVisible ||
    node.updateMatrix !== Object3D.prototype.updateMatrix ||
    node.updateMatrixWorld !== Object3D.prototype.updateMatrixWorld
  )
}

function snapshot(mesh: InstancedMesh, world: Matrix4) {
  mesh.setMatrixAt(mesh.count++, world)
}

/** Snapshot poses from detached, fixed rigid hierarchies in the parent's local space. */
export function rigidBatch(
  parent: Object3D,
  templates: readonly Object3D[],
  capacity: number,
  { shadowActorLimit }: { shadowActorLimit?: number } = {},
) {
  if (!Number.isSafeInteger(capacity) || capacity < 1)
    throw new RangeError('Expected positive actor capacity')
  if (shadowActorLimit !== undefined && (!Number.isSafeInteger(shadowActorLimit) || shadowActorLimit < 0))
    throw new RangeError('Expected a nonnegative shadow actor limit')
  const roots = new Set(templates)
  const draws = new Map<string, Draw>()
  const parts = new Map<Object3D, Draw>()
  for (const root of roots) {
    if (root.parent) return null
    const counts = new Map<Draw, number>()
    let valid = true
    root.traverse((node) => {
      if (
        node === parent ||
        !node.matrixWorldAutoUpdate ||
        (node.matrixAutoUpdate
          ? Math.min(node.scale.x, node.scale.y, node.scale.z) <= 0
          : node.matrix.determinant() <= 0)
      )
        valid = false
      if (!('isMesh' in node)) {
        if (!['Object3D', 'Group', 'Bone'].includes(node.type) || node.renderOrder !== 0) valid = false
        return
      }
      const mesh = node as Mesh
      if (!supported(mesh)) {
        valid = false
        return
      }
      const key = [
        mesh.geometry.id,
        mesh.material.id,
        mesh.castShadow,
        mesh.receiveShadow,
        mesh.layers.mask,
        mesh.renderOrder,
        mesh.frustumCulled,
      ].join('/')
      let draw = draws.get(key)
      if (!draw) {
        draw = { source: mesh, copies: 0 }
        draws.set(key, draw)
      }
      // One actor may use a shared part several times (e.g. four feet).
      const n = (counts.get(draw) ?? 0) + 1
      counts.set(draw, n)
      draw.copies = Math.max(draw.copies, n)
      parts.set(mesh, draw)
    })
    if (!valid || !counts.size) return null
  }
  if (!draws.size) return null

  const meshes: InstancedMesh[] = []
  const castFlags: boolean[] | undefined = shadowActorLimit === undefined ? undefined : []
  const drawIndices = new Map<InstancedMesh, number>()
  for (const draw of draws.values()) {
    const { source } = draw
    const mesh = new InstancedMesh(source.geometry, source.material, capacity * draw.copies)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.castShadow = source.castShadow
    castFlags?.push(mesh.castShadow)
    mesh.receiveShadow = source.receiveShadow
    mesh.layers.mask = source.layers.mask
    mesh.renderOrder = source.renderOrder
    mesh.frustumCulled = source.frustumCulled
    mesh.visible = false
    mesh.count = 0
    draw.instances = mesh
    drawIndices.set(mesh, meshes.length)
    meshes.push(mesh)
    parent.add(mesh)
  }

  // Bind fixed topology once, preserving Three's preorder. Only visibility
  // and world transforms change between snapshots.
  type Part = { node: Object3D; parent?: Part; mesh?: InstancedMesh; visible: boolean }
  const plans = new Map<Object3D, Part[]>()
  for (const root of roots) {
    const plan: Part[] = []
    function bind(node: Object3D, ancestor?: Part) {
      const part = { node, parent: ancestor, mesh: parts.get(node)?.instances, visible: true }
      plan.push(part)
      for (const child of node.children) bind(child, part)
    }
    bind(root)
    plans.set(root, plan)
  }

  function evaluate(template: Object3D, emit: typeof snapshot) {
    const plan = plans.get(template)
    if (plan === undefined || template.parent) throw new Error('Expected a registered detached template')
    if (plan.some(custom)) {
      template.updateMatrixWorld(true)
      template.traverseVisible((node) => {
        const mesh = parts.get(node)?.instances
        if (mesh) emit(mesh, node.matrixWorld)
      })
      return
    }
    for (let i = 0; i < plan.length; i++) {
      const part = plan[i]
      const { node, parent: ancestor, mesh } = part
      updateWorld(node, ancestor?.node)
      part.visible = node.visible && (!ancestor || ancestor.visible)
      if (mesh && part.visible) emit(mesh, node.matrixWorld)
    }
  }

  let frame = 0
  let actors = 0
  let open = false
  function checkSlot() {
    if (!open) throw new Error('Call begin before add')
    if (actors >= capacity) throw new RangeError('Actor capacity exceeded')
  }
  return {
    begin() {
      if (!meshes.length) throw new Error('Batch disposed')
      frame++
      actors = 0
      open = true
      for (const mesh of meshes) mesh.count = 0
    },
    add(template: Object3D) {
      checkSlot()
      evaluate(template, snapshot)
      actors++
    },
    /** Lower the pose rate of stationary extras. Keep all actors in every draw. */
    lod({ distance, fps }: { distance: number; fps: number }) {
      if (!meshes.length) throw new Error('Batch disposed')
      if (!Number.isFinite(distance) || distance <= 0 || !Number.isFinite(fps) || fps <= 0)
        throw new RangeError('Expected a positive LOD distance and frame rate')

      // Keep only placement and slot metadata. The preceding frame's matrices
      // are already in the instance buffers. No per-actor copy of the rig.
      const seen = new Float64Array(capacity)
      const times = new Float64Array(capacity)
      const rootIds = new Float64Array(capacity)
      const visible = new Uint8Array(capacity)
      const placements = new Float64Array(capacity * 16)
      const ranges = new Uint32Array(capacity * meshes.length * 2)
      function canHold(id: number, root: Object3D, time: number, offset: number) {
        if (
          !seen[id] ||
          seen[id] !== frame - 1 ||
          rootIds[id] !== root.id ||
          time < times[id] ||
          visible[id] !== Number(root.visible)
        )
          return false
        // Offset the sample boundaries so a whole crowd doesn't update on one frame.
        const phase = (id * 0.61803398875) % 1
        if (Math.floor((time * fps) / 1000 + phase) !== Math.floor((times[id] * fps) / 1000 + phase))
          return false
        if (root.matrixAutoUpdate) {
          if (root.updateMatrix !== Object3D.prototype.updateMatrix) return false
          root.updateMatrix()
        }
        for (let i = 0; i < 16; i++) if (root.matrix.elements[i] !== placements[id * 16 + i]) return false
        // begin() rewinds every draw. A matching cursor means no earlier actor
        // has overwritten any of this actor's ranges, even with hidden parts.
        for (let i = 0; i < meshes.length; i++) if (meshes[i].count !== ranges[offset + i * 2]) return false
        return true
      }
      return {
        /** Invalidate held poses after a seek, visibility edit or change of cast. */
        reset() {
          seen.fill(0)
        },
        /** Use a stable id in [0, capacity). Returns true when the pose ran. */
        add(
          id: number,
          template: Object3D,
          timeMs: number,
          cameraDistance: number,
          pose: (timeMs: number) => void,
        ) {
          checkSlot()
          if (!Number.isSafeInteger(id) || id < 0 || id >= capacity)
            throw new RangeError('Expected a stable actor id within batch capacity')
          if (!Number.isFinite(timeMs) || !Number.isFinite(cameraDistance) || cameraDistance < 0)
            throw new RangeError('Expected a finite time and nonnegative camera distance')
          if (seen[id] === frame) throw new Error('Duplicate LOD actor id')
          if (!plans.has(template) || template.parent)
            throw new Error('Expected a registered detached template')
          const offset = id * meshes.length * 2
          const hold = cameraDistance >= distance && canHold(id, template, timeMs, offset)
          if (hold) {
            for (let i = 0; i < meshes.length; i++) meshes[i].count = ranges[offset + i * 2 + 1]
          } else {
            pose(timeMs)
            for (let i = 0; i < meshes.length; i++) ranges[offset + i * 2] = meshes[i].count
            evaluate(template, snapshot)
            for (let i = 0; i < meshes.length; i++) ranges[offset + i * 2 + 1] = meshes[i].count
            placements.set(template.matrix.elements, id * 16)
            visible[id] = Number(template.visible)
            rootIds[id] = template.id
          }
          times[id] = timeMs
          seen[id] = frame
          actors++
          return !hold
        },
      }
    },
    /** Capture an exact pose once for many placements. Refresh after posing or seeking. */
    capture(template: Object3D) {
      const slots: { index: number; world: Matrix4 }[] = []
      const placed = new Matrix4()
      let count = 0
      function save(mesh: InstancedMesh, world: Matrix4) {
        const slot = (slots[count++] ??= { index: 0, world: new Matrix4() })
        slot.index = drawIndices.get(mesh)!
        slot.world.copy(world)
      }
      function refresh() {
        if (!meshes.length) throw new Error('Batch disposed')
        count = 0
        evaluate(template, save)
      }
      refresh()
      return {
        refresh,
        /** Premultiply the captured pose by a placement in batch-parent space. */
        add(placement: Matrix4) {
          checkSlot()
          actors++
          for (let i = 0; i < count; i++) {
            const { index, world } = slots[i]
            snapshot(meshes[index], placed.multiplyMatrices(placement, world))
          }
        },
      }
    },
    /** Above shadowActorLimit, skip casting for this batch. Captures retain authored shadows. */
    end(options?: { capture?: boolean }) {
      if (!open) throw new Error('Call begin before end')
      open = false
      // Count actors submitted this frame across all pose paths, not parts or capacity.
      const skipShadows = shadowActorLimit !== undefined && actors > shadowActorLimit && !options?.capture
      for (let i = 0; i < meshes.length; i++) {
        const mesh = meshes[i]
        if (castFlags) mesh.castShadow = castFlags[i] && !skipShadows
        mesh.visible = mesh.count > 0
        if (mesh.visible) {
          const matrices = mesh.instanceMatrix
          // A sparse colour variant may use only a fraction of its slots.
          matrices.clearUpdateRanges()
          if (mesh.count < matrices.count) matrices.addUpdateRange(0, 16 * mesh.count)
          matrices.needsUpdate = true
        }
        updateBounds(mesh)
        if (mesh.boundingBox) mesh.computeBoundingBox()
      }
    },
    dispose() {
      open = false
      for (const mesh of meshes) {
        mesh.removeFromParent()
        mesh.dispose()
      }
      meshes.length = 0
      drawIndices.clear()
      parts.clear()
      draws.clear()
      roots.clear()
      plans.clear()
    },
  }
}
