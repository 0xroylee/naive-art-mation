import * as T from 'three'
import { bindLimb } from '../../../examples/studio/src/rig'

// Reframe the parked coach at the rear hub. All prop coordinates are in
// the same space as the bus carving, even if it stopped mid-turn.
export function repairScene(bus: T.Object3D, driver: T.Object3D) {
  const set = new T.Group()
  bus.add(set)
  set.visible = false
  const camera = new T.PerspectiveCamera(35, 1, 0.035, 140)
  const fill = new T.DirectionalLight(0xfff0ce, 2.1)
  fill.position.set(5, 5, 5)
  set.add(fill, fill.target)
  fill.target.position.set(1.75, 0.4, 3.2)
  const ink = 0x243552,
    steel = 0xa9bdcd,
    red = 0xde3224,
    gold = 0xffb128
  const cube = new T.BoxGeometry()
  const paint = new Map<number, T.MeshStandardMaterial>()
  function shape(parent: T.Object3D, geo: T.BufferGeometry, color: number, x: number, y: number, z: number) {
    if (!paint.has(color)) paint.set(color, new T.MeshStandardMaterial({ color, roughness: 0.74 }))
    const m = new T.Mesh(geo, paint.get(color))
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  function box(p: T.Object3D, c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const m = shape(p, cube, c, x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  const tool = new T.Group()
  set.add(tool)
  tool.position.set(1.62, 0.41, 3.48)
  // Socket and a long handled ratchet with a striped grip.
  function bolt(x: number, r: number, w: number, c: number) {
    shape(tool, new T.CylinderGeometry(r, r, w, 8), c, x, 0, 0).rotation.z = Math.PI / 2
  }
  bolt(0.065, 0.068, 0.15, ink)
  bolt(0.12, 0.08, 0.115, steel)
  bolt(0.19, 0.059, 0.049, ink)
  bolt(0.22, 0.036, 0.022, gold)
  box(tool, steel, 0.138, 0, -0.233, 0.048, 0.046, 0.38)
  box(tool, ink, 0.138, 0, -0.427, 0.065, 0.063, 0.203)
  box(tool, gold, 0.138, 0, -0.427, 0.07, 0.07, 0.159)
  const kit = new T.Group()
  set.add(kit)
  kit.position.set(2.4, 0, 3.63)
  kit.rotation.y = 0.24
  box(kit, ink, 0, 0.042, 0, 0.266, 0.05, 0.42)
  box(kit, red, 0, 0.106, 0, 0.27, 0.132, 0.424)
  box(kit, ink, 0, 0.168, 0, 0.284, 0.014, 0.435)
  box(kit, red, 0, 0.2, 0, 0.28, 0.055, 0.43)
  for (const z of [-1, 1]) {
    box(kit, gold, 0.144, 0.169, z * 0.135, 0.023, 0.07, 0.043)
    box(kit, ink, 0, 0.251, z * 0.076, 0.03, 0.066, 0.028)
  }
  box(kit, ink, 0, 0.282, 0, 0.035, 0.032, 0.18)
  box(kit, steel, 0.143, 0.104, 0, 0.01, 0.042, 0.113)
  for (let i = 0; i < 3; i++) {
    const m = shape(
      set,
      new T.CylinderGeometry(0.032, 0.032, 0.039, 6),
      steel,
      2.23 + i * 0.08,
      0.024,
      3.29 + 0.058 * (i % 2),
    )
    m.rotation.y = i
    shape(set, new T.CylinderGeometry(0.015, 0.015, 0.003, 8), ink, m.position.x, 0.044, m.position.z)
  }
  const shade = new T.MeshBasicMaterial({
    color: 0x20162f,
    transparent: true,
    opacity: 0.41,
    depthWrite: false,
  })
  const circle = new T.CircleGeometry(1, 32)
  for (const [x, z, w, d] of [
    [2.4, 3.63, 0.21, 0.294],
    [1.98, 2.83, 0.32, 0.29],
    [1.48, 3.48, 0.31, 0.31],
  ]) {
    const patch = new T.Mesh(circle, shade)
    patch.position.set(x, 0.014, z)
    patch.rotation.x = -Math.PI / 2
    patch.scale.set(w, d, 1)
    set.add(patch)
  }
  set.add(driver)
  driver.name = 'driver'
  driver.position.set(2.01, 0, 2.69)
  driver.rotation.y = -0.28
  driver.traverse((o) => {
    if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true
  })
  const joint = (name: string) => driver.getObjectByName(name)!
  const pelvis = joint('pelvis'),
    torso = joint('torso'),
    head = joint('head')
  const level = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0.4)
  pelvis.position.y = 0.305
  for (const side of ['L', 'R']) {
    const hip = joint('hip' + side)
    const leg = bindLimb(hip, joint('knee' + side), joint('foot' + side))
    const sign = side === 'L' ? 1 : -1
    leg.solve(
      hip.scale.x,
      new T.Vector3(0.133 * sign, 0.084 - pelvis.position.y, 0.216 - 0.045 * sign),
      up,
      level,
    )
  }
  joint('shoulderL').rotation.set(-0.58, 0, 0.41)
  joint('elbowL').rotation.set(-0.8, 0.05, -0.63)
  const shoulder = joint('shoulderR')
  const arm = bindLimb(shoulder, joint('elbowR'), joint('handR'))
  const pole = new T.Vector3(-1, -1, -0.2),
    goal = new T.Vector3()
  const grip = joint('gripR')
  function pose(time: number) {
    const t = time % 2.8
    const pull = (a: number) =>
      T.MathUtils.smoothstep(t, a, a + 0.28) - T.MathUtils.smoothstep(t, a + 0.36, a + 0.78)
    const effort = pull(0.15) + pull(1.03)
    const glance = T.MathUtils.smoothstep(t, 1.86, 2.17) - T.MathUtils.smoothstep(t, 2.46, 2.79)
    tool.rotation.x = 0.75 - 0.46 * effort
    torso.rotation.x = 0.26 + 0.17 * effort - 0.13 * glance
    head.rotation.set(
      0.28 - 0.15 * effort - 0.45 * glance,
      0.36 + 0.8 * glance,
      -0.09 * effort + 0.11 * glance,
    )
    tool.localToWorld(goal.set(0.138, 0, -0.413))
    torso.worldToLocal(goal).sub(grip.position)
    arm.solve(shoulder.scale.x, goal, pole, level)
  }
  function frame(w: number, h: number) {
    set.visible = true
    const wide = w > h
    camera.aspect = w / h
    const target = new T.Vector3(1.88, 0.61, 3.16)
    camera.position.copy(target).add(new T.Vector3(2.75, 0.91, 1.29))
    camera.lookAt(target)
    const height = wide ? Math.max(1.88, 2.08 / (camera.aspect * 0.53)) : Math.max(2.96, 2.02 / camera.aspect)
    camera.fov = (2 * Math.atan(height / (2 * camera.position.distanceTo(target))) * 180) / Math.PI
    camera.setViewOffset(w, h, wide ? w * 0.217 : 0, wide ? 0 : h * (h < 660 ? 0.227 : 0.188), w, h)
    camera.updateMatrixWorld()
    const x = wide ? w * 0.283 : w / 2,
      y = wide ? h / 2 : h * (h < 660 ? 0.273 : 0.312)
    return { x, y, size: Math.min(w, (2.28 * h) / height, 2 * x, (2 * y) / 0.72) }
  }
  return {
    camera,
    driver,
    frame,
    pose,
    hide() {
      set.visible = false
    },
  }
}
