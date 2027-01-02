import {
  Group,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  Scene,
  PerspectiveCamera,
  Vector3,
  Matrix4,
  RingGeometry,
} from 'three'
import type { Change } from './cast/riders'
import { cabinSize, seat } from './cast/seats'
import { flight } from './cast/flight'

export function burst(scene: Scene, camera: PerspectiveCamera) {
  const group = new Group()
  scene.add(group)
  const shape = new Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.39 : 1
    shape[i ? 'lineTo' : 'moveTo'](r * Math.sin(a), r * Math.cos(a))
  }
  const geometry = new ShapeGeometry(shape)
  const colors = [0xffcb2c, 0xff6246, 0xfff8d6, 0x6cffe1].map(
    (color) => new MeshBasicMaterial({ color, fog: false }),
  )
  // Pool two flights so an early second tap never cuts off the first.
  const effects = Array.from({ length: 2 }, () => {
    const root = new Group()
    group.add(root)
    const stars = Array.from({ length: 18 }, (_, i) => new Mesh(geometry, colors[i % 3]))
    const ring = new Mesh(
      new RingGeometry(0.88, 1, 40),
      new MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }),
    )
    root.add(ring, ...stars)
    const point = new Vector3()
    return (ms: number, change: Change | undefined, matrix: Matrix4, falling: Map<number, Vector3>) => {
      const age = ms - (change?.ms ?? 0)
      const miss = change && change.after < change.before
      root.visible = !!change && age >= 0 && age < (miss ? 440 : change.durationMs + 245)
      if (!root.visible || !change) return
      const excellent = change.grade === 'excellent'
      const start = change.before + cabinSize
      const landed = age >= change.durationMs
      const t = miss ? age / 440 : landed ? (age - change.durationMs) / 245 : age / change.durationMs
      const path = miss ? null : flight(change, start, matrix)
      const tint = excellent ? colors[0] : colors[3]
      if (landed && !miss) point.copy(seat(start)).applyMatrix4(matrix)
      ring.visible = landed && !miss
      if (ring.visible) {
        ring.position.copy(point)
        ring.position.y += 0.53
        ring.quaternion.copy(camera.quaternion)
        ring.material.color.copy(tint.color)
        ring.material.opacity = (1 - t * t) * 0.85
        ring.scale.setScalar(0.25 + t * (excellent ? 1.1 : 0.63))
        ring.scale.y *= 0.48
      }
      stars.forEach((star, i) => {
        const angle = i * 2.4
        star.visible = !!miss || i < (excellent ? 18 : 10)
        if (!star.visible) return
        star.material = i % 3 === 2 ? colors[2] : miss ? colors[1] : tint
        let size = 0
        if (miss) {
          const index = cabinSize + change.after + (i % (change.before - change.after))
          const center = falling.get(index)
          if (!center) {
            star.visible = false
            return
          }
          const r = 0.36 + 0.83 * t
          star.position.copy(center)
          star.position.x += r * Math.cos(angle + t * 1.5)
          star.position.y += r * Math.sin(angle + t * 1.5)
          star.position.z += 0.36
          size = (0.09 + 0.045 * (i % 3)) * Math.sin(t * Math.PI) ** 0.65
        } else if (!landed) {
          const tail = (i + 1) / (excellent ? 18 : 10)
          path!(t - 0.36 * tail, star.position)
          star.position.x += 0.26 * Math.sin(angle + t * 5) * tail
          star.position.y += 0.17 + 0.25 * Math.cos(angle + t * 5) * tail
          size = (1 - tail * 0.72) * 0.145 * Math.min(1, 6 * t, 7 * (1 - t))
        } else {
          const r = 0.36 + (excellent ? 1.2 : 0.75) * t
          star.position.copy(point)
          star.position.x += r * Math.sin(angle)
          star.position.y += 0.5 + r * Math.cos(angle)
          star.position.z += 0.38
          size = (0.075 + 0.036 * (i % 3)) * Math.sin(t * Math.PI)
        }
        star.quaternion.copy(camera.quaternion)
        star.rotateZ(angle + t * 6)
        star.scale.setScalar(size)
      })
    }
  })
  function draw(ms: number, changes: Change[], matrix: Matrix4, falling: Map<number, Vector3>) {
    effects.forEach((effect, i) => effect(ms, changes.at(-i - 1), matrix, falling))
  }
  return { group, draw }
}
