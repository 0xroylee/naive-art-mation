import { expect, test } from 'bun:test'
import { BoxGeometry, Mesh, MeshStandardMaterial } from 'three'
import { wood } from '../src/wood'

function coat(color: number, width: number) {
  const mesh = new Mesh(new BoxGeometry(width, 0.1, 0.1), new MeshStandardMaterial({ color }))
  mesh.name = 'coat'
  return mesh
}

test('riders with the same part name keep distinct paint and proportions when carved together', async () => {
  const finish = wood()
  const red = coat(0xff0000, 0.08)
  const blue = coat(0x0000ff, 0.08)
  const wide = coat(0x0000ff, 0.12)
  await finish.puppets([red, blue, wide])
  expect(red.geometry.attributes.color.getX(0)).toBeGreaterThan(0)
  expect(blue.geometry.attributes.color.getX(0)).toBe(0)
  expect(blue.geometry.attributes.color.getZ(0)).toBeGreaterThan(0)
  blue.geometry.computeBoundingBox()
  wide.geometry.computeBoundingBox()
  expect(wide.geometry.boundingBox!.max.x).toBeGreaterThan(blue.geometry.boundingBox!.max.x)
})
