import { Group, type Object3D } from 'three'

type Vec = readonly [number, number, number]

export function socket(parent: Object3D, at: Vec, rotation: Vec = [0, 0, 0]) {
  const point = new Group()
  point.position.set(...at)
  point.rotation.set(...rotation)
  parent.add(point)
  return point
}
