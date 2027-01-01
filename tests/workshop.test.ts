import { expect, test } from 'bun:test'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three'
import { workshop } from '../packages/puppet/src/index'

test('rewinding construction restores the same exploded part without changing the original puppet', () => {
  const actor = new Group()
  const hat = new Mesh(new BoxGeometry(0.24, 0.06, 0.2), new MeshStandardMaterial())
  hat.name = 'crown'
  hat.position.y = 1.3
  const body = new Group()
  body.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()))
  actor.add(body, hat)
  const replay = workshop(actor, { accessories: ['crown'] })
  replay.seek('dress')
  replay.explode(1)
  const part = replay.inspect('crown')!
  const y = part.position.y
  expect(y).toBeGreaterThan(1.3)
  replay.seek('skeleton')
  expect(part.visible).toBe(false)
  replay.seek('dress')
  expect(part.position.y).toBe(y)
  replay.dispose()
  expect(actor.children).toEqual([body, hat])
  expect(hat.visible).toBe(true)
  expect(hat.position.y).toBe(1.3)
})
