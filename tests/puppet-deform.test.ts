import { expect, test } from 'bun:test'
import { Bone, BoxGeometry, Group, Mesh, Vector3 } from 'three'
import { retarget, skin, validateSkin } from '../packages/puppet/src/index'

test('a sleeve follows a retargeted elbow without stretching the recipient bones or accumulating rotation', () => {
  const actor = new Group()
  actor.rotation.y = 0.6
  actor.position.x = -3
  const arm = new Bone(),
    elbow = new Bone(),
    hand = new Bone()
  elbow.name = 'hinge'
  elbow.position.y = hand.position.y = 1
  arm.add(elbow)
  elbow.add(hand)
  const sleeve = new Mesh(new BoxGeometry(0.2, 2, 0.2, 1, 10, 1))
  sleeve.position.y = 1
  actor.add(arm, sleeve)
  const binding = skin(sleeve, [arm, elbow, hand])
  const driver = new Group()
  const joint = new Group()
  joint.name = 'elbowL'
  driver.add(joint)
  const animation = retarget(driver, actor, { elbowL: 'hinge' })
  joint.rotation.z = Math.PI / 2
  const tip = new Vector3()
  const positions = sleeve.geometry.getAttribute('position')
  const i = Array.from({ length: positions.count }, (_, n) => n).find((n) => positions.getY(n) === 1)!
  for (let pass = 0; pass < 2; pass++) {
    animation.apply()
    actor.updateMatrixWorld(true)
    binding.mesh.getVertexPosition(i, tip)
    expect(tip.x).toBeCloseTo(-1, 4)
    expect(hand.position.y).toBe(1)
  }
  animation.reset()
  actor.updateMatrixWorld(true)
  expect(
    binding.mesh.getVertexPosition(i, tip).distanceTo(new Vector3().fromBufferAttribute(positions, i)),
  ).toBeLessThan(1e-5)
  binding.dispose()
  expect(sleeve.visible).toBe(true)
  expect(sleeve.geometry.getAttribute('skinWeight')).toBeUndefined()
  expect(actor.children).toEqual([arm, sleeve])
})

test('a tilted bone rig accepts a mapped head turn, restores its bind pose and rejects invalid weights', () => {
  const actor = new Group()
  const root = new Bone(),
    skull = new Bone()
  skull.name = 'cranium'
  skull.position.y = 1.1
  skull.rotation.set(0.14, -0.09, 0.05)
  root.add(skull)
  const coat = new Mesh(new BoxGeometry(0.3, 1.1, 0.2, 1, 6, 1))
  coat.position.y = 0.55
  actor.add(root, coat)
  const uniform = skin(coat, [root, skull]).mesh
  uniform.name = 'Uniform'
  const driver = new Group()
  const head = new Group()
  head.name = 'head'
  driver.add(head)
  const rest = skull.quaternion.clone()
  const animation = retarget(driver, actor, { head: 'cranium' })
  head.rotation.y = 0.43
  animation.apply()
  expect(skull.quaternion.angleTo(rest)).toBeCloseTo(0.43)
  animation.reset()
  expect(skull.quaternion.angleTo(rest)).toBeLessThan(1e-6)
  validateSkin(uniform)
  uniform.geometry.getAttribute('skinIndex').setX(0, 999)
  expect(() => validateSkin(uniform)).toThrow('Invalid skin influence')
  uniform.geometry.deleteAttribute('skinWeight')
  expect(() => validateSkin(uniform)).toThrow('Incomplete skin on Uniform')
})
