import {
  Bone,
  Box3,
  BoxGeometry,
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  SphereGeometry,
  Vector3,
} from 'three'
import { effect } from './effect.js'
import type { Skeleton } from './skeleton.js'

export const stages = {
  skeleton: 0,
  blockout: 2000,
  carve: 3800,
  paint: 5800,
  dress: 7800,
  animation: 9900,
  effects: 12900,
}
export type WorkshopStage = keyof typeof stages
export type WorkshopOptions = {
  accessories?: readonly string[]
  /** Snapshot only declared joints and links in the assembled pose. */
  skeleton?: Skeleton
  /** Pose the original rig using elapsed milliseconds. Zero is its assembled pose. */
  pose?: (elapsed: number) => void
  render?: (ms: number, stage: WorkshopStage) => void
}

/** Reconstruct a visible rigid puppet in local space. The host owns the original assets. */
export function workshop(model: Object3D, options: WorkshopOptions = {}) {
  if (model instanceof Mesh) throw Error('Place the puppet meshes inside a group before starting Workshop.')
  const duration = 14500
  const chapters = Object.entries(stages) as [WorkshopStage, number][]
  const roots = model.children.map((node) => ({ node, visible: node.visible }))
  const preview = new Group()
  const clay = new MeshStandardMaterial({ color: 0xe4b37e, roughness: 0.91 })
  const wire = new MeshBasicMaterial({ color: 0xffcf73, wireframe: true })
  const gold = new MeshBasicMaterial({ color: 0xffc447 })
  const bone = new MeshStandardMaterial({ color: 0xffedd0 })
  const sphere = new SphereGeometry(0.024, 12, 10)
  const rod = new CylinderGeometry(0.009, 0.009, 1, 8)
  const box = new BoxGeometry()
  const round = new SphereGeometry(0.5, 10, 7)
  const joints = new Group()
  preview.add(joints)
  model.updateWorldMatrix(true, true)
  const inverse = model.matrixWorld.clone().invert()
  const up = new Vector3(0, 1, 0)
  const center = new Box3().setFromObject(model, true).getCenter(new Vector3()).applyMatrix4(inverse)
  const localPoint = (node: Object3D) => node.getWorldPosition(new Vector3()).applyMatrix4(inverse)
  function addJoint(node: Object3D, parent?: Object3D) {
    const dot = new Mesh(sphere, gold)
    dot.position.copy(localPoint(node))
    joints.add(dot)
    if (!parent) return
    const start = localPoint(parent)
    const link = new Mesh(rod, bone)
    link.position.lerpVectors(start, dot.position, 0.5)
    link.scale.y = start.distanceTo(dot.position)
    link.quaternion.setFromUnitVectors(up, dot.position.clone().sub(start).normalize())
    joints.add(link)
  }
  if (options.skeleton) {
    const parents = new Map(options.skeleton.links.map(({ from, to }) => [to, from]))
    for (const { node } of options.skeleton.joints) addJoint(node, parents.get(node))
  } else {
    model.traverse((node) => {
      if (node instanceof Bone) addJoint(node, node.parent instanceof Bone ? node.parent : undefined)
    })
  }
  // Start with the blanks when the model has no declared rig or Three.js bones.
  if (!joints.children.length) chapters.splice(0, 2, ['blockout', 0])
  const parts: {
    mesh: Mesh
    block: Mesh
    start: Vector3
    offset: Vector3
    original: Mesh
    accessory: boolean
  }[] = []
  model.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return
    const local = inverse.clone().multiply(node.matrixWorld)
    const mesh = new Mesh(node.geometry, node.material)
    mesh.name = node.name
    local.decompose(mesh.position, mesh.quaternion, mesh.scale)
    const bounds = new Box3().setFromBufferAttribute(node.geometry.attributes.position)
    const size = bounds.getSize(new Vector3())
    const mid = bounds.getCenter(new Vector3()).applyMatrix4(local)
    const block = new Mesh(/coat|tread|shoe|hips/.test(node.name) ? box : round, clay)
    block.name = node.name
    block.position.copy(mid)
    block.scale.copy(size).multiply(mesh.scale)
    block.quaternion.copy(mesh.quaternion)
    const offset = mid.clone().sub(center)
    offset.x *= 0.85
    offset.y = Math.max(0, mid.y) * 0.25
    offset.z *= 0.9
    const accessory = options.accessories?.includes(node.name) ?? false
    parts.push({ mesh, block, start: mesh.position.clone(), offset, original: node, accessory })
    preview.add(mesh, block)
  })
  model.add(preview)
  const sparkle = effect(model, 'glint')
  sparkle.group.position.copy(center)
  sparkle.group.position.y =
    Math.max(...parts.map((p) => p.block.position.y + Math.abs(p.block.scale.y) / 2), center.y) + 0.07
  sparkle.group.position.x += 0.14
  let frame: number | undefined
  let clock = 0
  let spread = 0
  let disposed = false
  function sample(ms: number) {
    if (disposed || !Number.isFinite(ms)) return
    clock = MathUtils.clamp(ms, 0, duration)
    let current = chapters[0]
    for (const chapter of chapters) {
      if (chapter[1] > clock) break
      current = chapter
    }
    const [stage, at] = current
    const t = MathUtils.smoothstep(clock - at, 0, 1300)
    const live = clock >= stages.animation && !spread && !!options.pose
    for (const { node, visible } of roots) node.visible = live && visible
    preview.visible = !live
    if (live) options.pose!(clock - stages.animation)
    sparkle.sample(clock - stages.effects)
    joints.visible = stage === 'skeleton' || stage === 'blockout'
    joints.children.forEach((child, i) => {
      child.visible = stage !== 'skeleton' || i <= t * joints.children.length
    })
    if (!live) {
      preview.rotation.y =
        !options.pose && clock >= stages.animation ? Math.sin((clock - stages.animation) * 0.002) * 0.45 : 0
      parts.forEach(({ mesh, original, start, block, offset, accessory }, i) => {
        const order = i / parts.length
        block.visible = stage === 'blockout' && !accessory && block.scale.length() > 0.09 && order <= t
        mesh.visible = clock >= stages.carve && (!accessory || clock >= stages.dress)
        mesh.position
          .copy(start)
          .addScaledVector(offset, spread + (accessory && stage === 'dress' ? (1 - t) * 1.35 : 0))
        mesh.material =
          stage === 'carve' && order > t
            ? wire
            : clock < stages.paint || (stage === 'paint' && order > t)
              ? clay
              : original.material
      })
    }
    options.render?.(clock, stage)
  }
  function pause() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
  }
  function play() {
    if (disposed || frame !== undefined) return
    const start = performance.now() - (clock >= duration ? 0 : clock)
    function tick(now: number) {
      frame = undefined
      sample(now - start)
      if (!disposed && clock < duration) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
  function seek(value: WorkshopStage | number) {
    pause()
    sample(
      typeof value === 'number'
        ? value
        : stages[value] + (value === 'effects' ? 235 : value === 'carve' ? 660 : 1450),
    )
  }
  function explode(amount = 1) {
    if (!Number.isFinite(amount)) return
    spread = MathUtils.clamp(amount, 0, 1)
    sample(clock)
  }
  function dispose() {
    if (disposed) return
    pause()
    disposed = true
    preview.removeFromParent()
    sparkle.dispose()
    for (const { node, visible } of roots) node.visible = visible
    options.pose?.(0)
    for (const item of [sphere, rod, box, round, clay, wire, gold, bone]) item.dispose()
  }
  return {
    duration,
    play,
    pause,
    sample,
    seek,
    explode,
    dispose,
    inspect: (name: string) => parts.find((p) => p.mesh.name === name)?.mesh,
  }
}
