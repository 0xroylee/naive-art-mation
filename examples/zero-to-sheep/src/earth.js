import * as T from 'three'
import { meadow } from '../../../packages/puppet/src/index.ts'
import { centre, fieldRadius, ground, radius, scenery, turf } from './globe.js'
import { beats } from './timeline.js'

const { smoothstep } = T.MathUtils

export function earth(scene, assets) {
  const globe = new T.Group()
  scene.add(globe)
  const loopMs = 8000
  const ball = turf(Math.PI)
  globe.add(ball)
  const field = meadow(globe, {
    radius: fieldRadius,
    tufts: 60900,
    height: 0.1,
    ground,
    spots: 4,
    loopMs,
    seed: 9717,
  })
  const blades = field.group.children.find((mesh) => mesh.geometry.attributes.flex)
  field.group.children[0].visible = false
  const { items, sails } = scenery(globe, assets.meadow)
  function sample(ms, tint) {
    globe.visible = ms >= 22300
    const rise = smoothstep(ms, 22300, 24000)
    globe.position.y = -18 * (1 - rise) + 0.08 * Math.sin(Math.PI * smoothstep(ms, 23900, 24200))
    blades.visible = ms >= 26300
    blades.position.y = -0.32 * (1 - smoothstep(ms, 26300, 28800))
    ball.material.color.copy(tint)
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
  return { sample, horizon, spots: field.spots }
}

// In the camera's vertical plane the upper tangent is asin(R / distance)
// above the ray to the centre. The camera always aims along a diameter.
function horizon(camera) {
  const point = camera.worldToLocal(centre.clone())
  const crest = Math.atan2(point.y, -point.z) + Math.asin(radius / point.length())
  return (1 - camera.projectionMatrix.elements[5] * Math.tan(crest)) * 960
}
