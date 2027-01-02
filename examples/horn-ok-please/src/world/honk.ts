import { Group, Mesh, MeshBasicMaterial, RingGeometry, Scene } from 'three'
import type { Road } from './road'
import type { Models } from './bus'
import type { Verdict } from '../music/judge'

// Let the animal finish its action after the judge has removed its marker.
export function honk(scene: Scene, models: Models) {
  const root = new Group()
  const goat = models.goat.clone(),
    cow = models.cow.clone()
  scene.add(root)
  root.add(goat, cow)
  const ripples = [0, 1].map(() => {
    const m = new Mesh(
      new RingGeometry(0.93, 1, 48),
      new MeshBasicMaterial({ color: 0xffd344, transparent: true, depthWrite: false }),
    )
    m.rotation.x = -Math.PI / 2
    root.add(m)
    return m
  })
  return (path: Road, ms: number, v?: Verdict) => {
    const age = ms - (v?.atMs ?? 0)
    root.visible = !!v && v.lane === 'horn' && v.grade !== 'miss' && age >= 0 && age < 610
    if (!root.visible || !v) return
    const t = age / 610
    const d = -path.place('horn', v.ms - v.atMs).z - t * 6.2
    const p = path.at(d, 1.05 + 7.5 * t * t)
    cow.visible = v.index % 2 === 0
    goat.visible = !cow.visible
    const animal = cow.visible ? cow : goat
    animal.position.set(p.x, Math.abs(Math.sin(t * 2 * Math.PI)) * (1.14 - 0.52 * t), p.z + 0.26)
    animal.rotation.set(
      0.16 * Math.sin(4 * t * Math.PI),
      p.heading - 0.22 * Math.sin(Math.PI * t),
      -0.23 * Math.sin(t * 4 * Math.PI),
    )
    animal.scale.setScalar((cow.visible ? 0.71 : 0.82) * Math.min(1, (1 - t) * 6))
    ripples.forEach((m, i) => {
      const f = (age - 92 * i) / 390
      m.visible = f > 0 && f < 1
      m.position.set(path.center(5), 0.21, -5)
      m.scale.setScalar(1 + 4.4 * f)
      m.material.opacity = 1 - f
    })
  }
}
