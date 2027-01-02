import { Group, Mesh, MeshBasicMaterial, SphereGeometry, Scene, Object3D, Vector3, MathUtils } from 'three'

// A short blast of ochre dust marks the wheel carrying the load.
// The source is in coach space, but the dust stays level with the road.
export function skid(scene: Scene, bus: Object3D) {
  const cloud = new Group()
  scene.add(cloud)
  const ball = new SphereGeometry(1, 12, 8)
  const puffs = Array.from({ length: 12 }, (_, i) => {
    const mesh = new Mesh(
      ball,
      new MeshBasicMaterial({
        color: [0xffe2a6, 0xe5ae67, 0xffedcc][i % 3],
        transparent: true,
        depthWrite: false,
      }),
    )
    cloud.add(mesh)
    return mesh
  })
  const contact = new Vector3()
  return (ms: number, roll: number) => {
    const dir = -Math.sign(roll)
    const strength = MathUtils.smoothstep(Math.abs(roll), 0.1, 0.42)
    cloud.visible = strength > 0
    if (!cloud.visible) return
    contact.set(dir * 1.42, 0.05, 3.6).applyMatrix4(bus.matrix)
    for (let i = 0; i < puffs.length; i++) {
      const t = (ms / 285 + i * 0.372) % 1
      const m = puffs[i]
      m.position.set(
        contact.x + dir * (0.15 + t * (0.33 + (i % 4) * 0.18)),
        0.04 + 0.19 * t + 0.09 * Math.sin(i * t),
        contact.z + 0.3 + t * (1.12 + (i % 3) * 0.26),
      )
      const r = (0.085 + 0.125 * t) * (1 + 0.32 * Math.sin(i * 14)) * strength
      m.scale.set(1.13 * r, r * 0.72, r)
      m.material.opacity = strength * 0.86 * Math.sin(Math.PI * t)
    }
  }
}
