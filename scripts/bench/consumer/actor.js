import * as sdk from '@naiveit/puppet'
import { Matrix4, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three'

export function actor(model, assets, shadows = false) {
  const stout = model === 'stout'
  const sizes = {
    headScale: stout ? 1.2 : 1,
    shoulderScale: stout ? 1.25 : 1,
    legScale: stout ? 0.75 : 1,
    armScale: 1,
  }
  const rig = sdk.biped(sizes)
  const { joint, socket } = rig
  const ball = assets?.ball ?? new SphereGeometry(1, 12, 8)
  const paints = assets?.paints ?? new Map()
  function part(parent, color, x, y, z, w, h, d) {
    if (!paints.has(color)) paints.set(color, new MeshStandardMaterial({ color, flatShading: true }))
    const mesh = new Mesh(ball, paints.get(color))
    mesh.castShadow = mesh.receiveShadow = shadows
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    parent.add(mesh)
    return mesh
  }
  const skin = 0xffbf82,
    ink = 0x253461,
    gold = 0xffbc1e,
    red = 0xe94431
  const head = joint('head'),
    torso = joint('torso')
  const face = part(head, skin, 0, 0.14, 0, 0.169, 0.167, 0.15)
  part(socket('capMount'), red, 0, 0.013, 0, 0.184, 0.09, 0.16)
  part(socket('capMount'), red, 0, -0.025, 0.088, 0.184, 0.024, 0.12)
  part(socket('capMount'), gold, 0, 0.103, 0, 0.032, 0.032, 0.032)
  part(head, red, 0, 0.11, 0.153, 0.029, 0.023, 0.025)
  part(torso, gold, 0, 0.124, 0, 0.154 * sizes.shoulderScale, 0.218, 0.122).name = 'coat'
  part(joint('pelvis'), ink, 0, 0.018, 0, 0.126, 0.079, 0.104)
  part(torso, red, 0, 0.299, 0, 0.143, 0.048, 0.113)
  for (const y of [0.09, 0.18]) part(torso, ink, 0, y, 0.122, 0.015, 0.015, 0.012)
  for (const [side, sign] of [
    ['L', 1],
    ['R', -1],
  ]) {
    part(head, ink, 0.062 * sign, 0.157, 0.14, 0.015, 0.026, 0.014)
    part(head, skin, 0.167 * sign, 0.114, 0, 0.031, 0.052, 0.038)
    part(joint('shoulder' + side), gold, 0, -0.09, 0, 0.065, 0.143, 0.065)
    part(joint('elbow' + side), red, 0, -0.095, 0, 0.05, 0.126, 0.05)
    part(joint('hand' + side), skin, 0, -0.025, 0, 0.057, 0.068, 0.057)
    for (const bone of ['hip', 'knee'])
      part(joint(bone + side), ink, 0, -0.12 * sizes.legScale, 0, 0.062, 0.16 * sizes.legScale, 0.062)
    part(joint('foot' + side), red, 0, -0.027, 0.045, 0.066, 0.058, 0.119)
  }
  const left = rig.chain('armL'),
    right = rig.chain('armR')
  const hips = [joint('hipL'), joint('hipR')]
  function pose(t) {
    const wave = Math.sin(t)
    torso.rotation.y = 0.23 * Math.cos(t)
    head.rotation.z = 0.17 * wave
    left[0].rotation.set(0, 0, 0.92 + 0.53 * wave)
    right[0].rotation.set(0, 0, -0.92 + 0.53 * wave)
    left[1].rotation.set(0, 0, 0.65)
    right[1].rotation.set(0, 0, -0.65)
    hips[0].rotation.x = 0.45 * wave
    hips[1].rotation.x = -0.45 * wave
  }
  return { rig, sizes, ball, paints, pose, face, root: rig.model }
}

function solvers({ rig, root }) {
  const arm = sdk.limbIK(rig, 'armL')
  const leg = sdk.chainIK(rig.chain('legL'))
  const spring = sdk.springChain(rig.chain('armR'))
  const target = new Vector3(),
    pole = new Vector3()
  return (t, dt) => {
    const x = Math.cos(t),
      y = Math.sin(t)
    arm.solve(
      target.set(0.4 + 0.05 * x, 1 + 0.18 * y, 0.18).add(root.position),
      pole.set(0.5, 0.68, 0).add(root.position),
    )
    leg.solve(target.set(0.09, 0.145 + 0.04 * y, 0.07 * x).add(root.position))
    spring.captureFK()
    if (!dt) spring.reset()
    else spring.update(dt)
  }
}

export function cast(
  scene,
  { mode, path, count, model, seed, shadows = false, shared = 0, reuse = false, lodFps = 0, lod = false },
  aspect,
) {
  if (
    !Number.isSafeInteger(shared) ||
    shared < 0 ||
    shared >= count ||
    (shared && mode !== 'crowd') ||
    (reuse && (!shared || path !== 'batch'))
  )
    throw Error('Invalid shared pose configuration')
  if (
    !Number.isInteger(lodFps) ||
    lodFps < 0 ||
    lodFps > 30 ||
    (lodFps && (shared || count < 2 || path !== 'batch' || mode !== 'crowd')) ||
    (lod && !lodFps)
  )
    throw Error('Invalid animation LOD configuration')
  const cols = Math.min(count, Math.max(1, Math.round(Math.sqrt(count * aspect * 1.35))))
  const rows = Math.ceil(count / cols)
  const template = actor(model, undefined, shadows)
  const batch = path === 'batch' && Reflect.get(sdk, 'rigidBatch')?.(scene, [template.root], count)
  if (path === 'batch' && !batch) throw Error('Packed SDK does not support rigidBatch for this model')
  // Both paths use exactly the same authored motion groups. Only the candidate
  // evaluates each pose once and replays it at multiple placements.
  const captures = reuse ? Array.from({ length: shared }, () => batch.capture(template.root)) : null
  const placement = reuse ? new Matrix4() : null
  // Put the rear three quarters six units behind the front row in both runs.
  // Orthographic projection keeps the same screen coverage at either depth.
  const detail = lod ? batch.lod({ distance: 8, fps: lodFps }) : null
  const actors = Array.from({ length: count }, (_, i) => {
    const puppet = batch || !i ? template : actor(model, template, shadows)
    if (!batch) scene.add(puppet.root)
    return {
      puppet,
      z: lodFps && i >= Math.ceil(count / 4) ? -6 : 0,
      sampled: true,
      lastSample: 0,
      ik: mode === 'rig' ? solvers(puppet) : null,
      x: ((i % cols) - (cols - 1) / 2) * 1.52,
      y: ((rows - 1) / 2 - Math.floor(i / cols)) * 1.72 - 0.74,
      phase: ((seed % 1009) / 1009) * 2 * Math.PI + (shared ? i % shared : i) * 2.39996322973,
      previousTilt: NaN,
      previousTurn: NaN,
    }
  })
  // The face, ears and hands share one draw in the batch. Locate the face
  // by its slot in each actor's traversal, without changing draw grouping.
  const samePaint = (node) =>
    node.geometry === template.face.geometry && node.material === template.face.material
  const faces = batch && scene.children.find((node) => node.isInstancedMesh && samePaint(node))
  if (batch && !faces) throw Error('Missing face instances')
  let stride = 0,
    slot = 0
  let triangles = 0
  template.root.traverse((node) => {
    if (node === template.face) slot = stride
    if (samePaint(node)) stride++
    if (node.isMesh) triangles += node.geometry.index.count / 3
  })
  return {
    height: Math.max(rows * 1.72, (cols * 1.52) / aspect),
    triangles: triangles * count,
    draw(ms, dt, stats) {
      const start = performance.now()
      if (batch) batch.begin()
      if (detail && !dt) detail.reset()
      if (captures) {
        for (let i = 0; i < captures.length; i++) {
          template.pose(ms * 0.004 + actors[i].phase)
          captures[i].refresh()
        }
        for (let i = 0; i < actors.length; i++) {
          const { x, y } = actors[i]
          captures[i % captures.length].add(placement.makeTranslation(x, y, 0))
        }
      } else if (detail) {
        for (let i = 0; i < actors.length; i++) {
          const a = actors[i]
          template.root.position.set(a.x, a.y, a.z)
          a.sampled = detail.add(i, template.root, ms, 5 - a.z, (t) => template.pose(t * 0.004 + a.phase))
          if (a.sampled) a.lastSample = ms
          else {
            if (!a.z || ms - a.lastSample > 1000 / lodFps + 0.01) throw Error('Stale pose at actor ' + i)
            stats.heldPoses++
          }
        }
      } else
        for (const a of actors) {
          const { puppet, ik, x, y, phase } = a
          const t = ms * 0.004 + phase
          puppet.root.position.set(x, y, a.z)
          puppet.pose(t)
          if (ik) {
            const before = performance.now()
            ik(t, dt)
            stats.ikMs += performance.now() - before
          }
          if (batch) batch.add(puppet.root)
        }
      if (batch) batch.end()
      stats.poseMs += performance.now() - start
    },
    submittedPose(stats) {
      if (faces && (!faces.visible || faces.count !== count * stride))
        throw Error('Incomplete face instances')
      let changed = 0,
        expected = count,
        hash = 0
      for (let i = 0; i < count; i++) {
        const a = actors[i]
        // Instanced meshes are identity children of the untransformed scene.
        const m = faces ? faces.instanceMatrix.array : a.puppet.face.matrixWorld.elements
        const offset = faces ? 16 * (i * stride + slot) : 0
        const x = Math.fround(m[offset + 12]),
          y = Math.fround(m[offset + 13])
        // The expected cells are disjoint. Reject repeated copies in a single cell.
        if (lodFps && Math.abs(m[offset + 14] - a.z) > 0.2) throw Error('Misplaced depth at actor ' + i)
        if (!(Math.abs(x - a.x) < 0.1 && Math.abs(y - a.y - 1.1) < 0.15))
          throw Error('Misplaced face at actor ' + i)
        // The two independent basis components follow head tilt and torso turn.
        const tilt = Math.fround(m[offset + 1]),
          turn = Math.fround(m[offset + 8])
        if (!Number.isFinite(tilt + turn)) throw Error('Invalid face transform')
        const moved = tilt !== a.previousTilt || turn !== a.previousTurn
        if (detail && !a.sampled) {
          if (moved) throw Error('Held pose changed at actor ' + i)
          expected--
        } else if (moved) changed++
        a.previousTilt = tilt
        a.previousTurn = turn
        hash = Math.imul(hash, 31) + Math.round(tilt * 1e8)
        hash = Math.imul(hash, 31) + Math.round(turn * 1e8)
        hash = Math.imul(hash, 31) + Math.round(x * 1e5)
        hash = Math.imul(hash, 31) + Math.round(y * 1e5)
      }
      if (expected && changed === expected) stats.poses++
      return hash
    },
    dispose() {
      if (batch) batch.dispose()
      for (const { puppet } of actors) puppet.root.removeFromParent()
      sdk.disposePuppet(template.root)
    },
  }
}
