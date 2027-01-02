import * as T from 'three'

export const radius = 7.8
export const centre = new T.Vector3(0, -radius, 0)
const up = new T.Vector3(0, 1, 0)
export const cap = T.MathUtils.degToRad(62)

export const fieldRadius = radius * Math.sin(cap)

export function ground(x, z) {
  return Math.sqrt(Math.max(0, radius * radius - x * x - z * z)) - radius
}

export function place(model, sink = 0) {
  const { x, z } = model.position
  const distance = Math.hypot(x, z)
  const angle = distance / radius
  const k = distance ? Math.sin(angle) / distance : 0
  const normal = new T.Vector3(x * k, Math.cos(angle), z * k)
  const yaw = new T.Quaternion().setFromAxisAngle(up, model.rotation.y)
  model.position.copy(centre).addScaledVector(normal, radius - sink)
  model.quaternion.setFromUnitVectors(up, normal).multiply(yaw)
  return normal
}

export function turf(angle = cap) {
  const ball = new T.SphereGeometry(radius, 160, Math.round((42 * angle) / cap), 0, 2 * Math.PI, 0, angle)
  const { position } = ball.attributes
  const paint = []
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = position.getZ(i)
    const tone = 1.03 + 0.23 * Math.sin(1.3 * x + 0.43 * z) + 0.15 * Math.cos(2.6 * z - 1.3 * x)
    paint.push(0.078 * tone, 0.315 * tone, 0.042 * tone)
  }
  ball.setAttribute('color', new T.Float32BufferAttribute(paint, 3))
  const earth = new T.Mesh(ball, new T.MeshLambertMaterial({ vertexColors: true }))
  earth.position.copy(centre)
  earth.receiveShadow = true
  return earth
}

export function scenery(globe, meadow) {
  const items = [
    ['mill', -1.6, -3.35, 0.33],
    ['poplar', -2.63, -3, 0.32],
    ['poplar', 1.37, -3.62, 0.36],
    ['poplar', 2.12, -3.3, 0.49],
    ['poplar', 2.78, -2.96, 0.31],
  ].map(([name, x, z, scale]) => {
    const model = meadow.getObjectByName(name).clone()
    model.position.set(x, 0, z)
    place(model, 0.06)
    model.traverse((node) => {
      if (node.isMesh) node.castShadow = true
    })
    globe.add(model)
    return { model, scale }
  })
  return { items, sails: items[0].model.getObjectByName('sails') }
}
