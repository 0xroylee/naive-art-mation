import * as T from 'three'
import { meadow } from '@naiveit/puppet'
import { ground, radius, scenery, soil } from './globe.js'
import { beats } from './timeline.js'

const { smoothstep } = T.MathUtils

export function earth(scene, assets) {
  const globe = new T.Group()
  scene.add(globe)
  const loopMs = 8000
  const field = meadow(globe, { radius, tufts: 26000, height: 0.1, ground, spots: 4, loopMs, seed: 9717 })
  const blades = field.group.children.find((mesh) => mesh.geometry.attributes.flex)
  soil(globe)
  const { items, sails } = scenery(globe, assets.meadow)
  function sample(ms, tint) {
    globe.visible = ms >= 22300
    const rise = smoothstep(ms, 22300, 24000)
    globe.position.y = -13 * (1 - rise) + 0.08 * Math.sin(Math.PI * smoothstep(ms, 23900, 24200))
    blades.visible = ms >= 26300
    blades.position.y = -0.32 * (1 - smoothstep(ms, 26300, 28800))
    for (const mesh of field.group.children) mesh.material.color.copy(tint)
    // The SDK gust at x=z=0 peaks at 3.65 radians.
    field.sample(ms - beats.noon.still + (loopMs * 3.65) / (2 * Math.PI))
    items.forEach(({ model, scale }, i) => {
      const start = 28600 + i * 120
      const p = smoothstep(ms, start, start + 520)
      model.visible = p > 0
      model.scale.setScalar(scale * p * (1 + 0.16 * Math.sin(p * Math.PI)))
    })
    sails.rotation.z = 0.36 - (ms - 28600) * 0.001
  }
  return { ground, sample, horizon, spots: field.spots }
}

// The camera aims along a diameter. Project the far half of the dome
// along the centre column, including the crest between centre and rim.
function horizon(camera) {
  const point = new T.Vector3()
  const direction = camera.position.clone().setY(0).normalize()
  let top = -Infinity
  for (let i = 0; i <= 64; i++) {
    point.copy(direction).multiplyScalar((-radius * i) / 64)
    point.y = ground(point.x, point.z)
    top = Math.max(top, point.project(camera).y)
  }
  return (1 - top) * 960
}
