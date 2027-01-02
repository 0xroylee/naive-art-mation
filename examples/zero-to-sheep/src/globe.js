import * as T from 'three'

export const radius = 4.5
export function ground(x, z) {
  return -0.064 * (x * x + z * z)
}

export function soil(globe) {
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
    const band = rings.slice(start, end + 1)
    band.reverse()
    const profile = band.map(([depth, r]) => new T.Vector2(r, rim - depth))
    globe.add(new T.Mesh(new T.LatheGeometry(profile, 64), new T.MeshLambertMaterial({ color })))
  }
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
    model.position.set(x, ground(x, z) - 0.06, z)
    model.traverse((node) => {
      if (node.isMesh) node.castShadow = true
    })
    globe.add(model)
    return { model, scale }
  })
  return { items, sails: items[0].model.getObjectByName('sails') }
}
