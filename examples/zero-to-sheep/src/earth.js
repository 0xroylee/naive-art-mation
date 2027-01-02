import * as T from 'three'
import { meadow } from '@naiveit/puppet'
import { beats } from './timeline.js'

const { smoothstep } = T.MathUtils
const radius = 4.5
function ground(x, z) {
  return -0.064 * (x * x + z * z)
}
export function earth(scene, assets) {
  const globe = new T.Group()
  scene.add(globe)
  const loopMs = 8000
  const field = meadow(globe, { radius, tufts: 26000, height: 0.1, ground, spots: 4, loopMs, seed: 9717 })
  const blades = field.group.children.find((mesh) => mesh.geometry.attributes.flex)
  const rim = ground(radius, 0)
  // Adjacent slices of one rounded profile meet at the same ring of vertices.
  const rings = [
    [0, 4.5],
    [0.14, 4.47],
    [0.37, 4.33],
    [0.67, 4.04],
    [1, 3.65],
    [1.28, 3.23],
    [1.64, 2.72],
    [2, 2.1],
    [2.34, 1.34],
    [2.54, 0.65],
    [2.6, 0],
  ]
  for (const [start, end, color] of [
    [0, 2, 0xb9793f],
    [2, 5, 0x96542c],
    [5, 10, 0x6d4528],
  ]) {
    const profile = rings
      .slice(start, end + 1)
      .toReversed()
      .map(([depth, r]) => new T.Vector2(r, rim - depth))
    globe.add(new T.Mesh(new T.LatheGeometry(profile, 64), new T.MeshLambertMaterial({ color })))
  }
  const scenery = [
    ['mill', -1.6, -3.35, 0.33],
    ['poplar', -2.63, -3, 0.32],
    ['poplar', 1.37, -3.62, 0.36],
    ['poplar', 2.12, -3.3, 0.49],
    ['poplar', 2.78, -2.96, 0.31],
  ].map(([name, x, z, scale]) => {
    const model = assets.meadow.getObjectByName(name).clone()
    model.position.set(x, ground(x, z) - 0.06, z)
    model.traverse((node) => {
      if (node.isMesh) node.castShadow = true
    })
    globe.add(model)
    return { model, scale }
  })
  const sails = scenery[0].model.getObjectByName('sails')
  function sample(ms, tint) {
    globe.visible = ms >= 22300
    const rise = smoothstep(ms, 22300, 24000)
    globe.position.y = -13 * (1 - rise) + 0.08 * Math.sin(Math.PI * smoothstep(ms, 23900, 24200))
    blades.visible = ms >= 26300
    blades.position.y = -0.32 * (1 - smoothstep(ms, 26300, 28800))
    for (const mesh of field.group.children) mesh.material.color.copy(tint)
    // The SDK gust at x=z=0 peaks at 3.65 radians.
    field.sample(ms - beats.noon.still + (loopMs * 3.65) / (2 * Math.PI))
    scenery.forEach(({ model, scale }, i) => {
      const start = 28600 + i * 120
      const p = smoothstep(ms, start, start + 520)
      model.visible = p > 0
      model.scale.setScalar(scale * p * (1 + 0.16 * Math.sin(p * Math.PI)))
    })
    sails.rotation.z = 0.36 - (ms - 28600) * 0.001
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
  return { ground, sample, horizon, spots: field.spots }
}
