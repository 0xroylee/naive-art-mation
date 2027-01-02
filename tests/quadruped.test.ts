import { expect, test } from 'bun:test'
import { Group } from 'three'
import { bindDog } from '../examples/elevator/src/dog'
import { limbIK } from '../packages/puppet/src/ik'
import { bindQuadruped } from '../packages/puppet/src/quadruped'

function terrier() {
  const model = new Group()
  function part(name: string, x: number, y: number, z: number) {
    const node = new Group()
    node.name = name
    node.position.set(x, y, z).multiplyScalar(0.001)
    node.add(new Group())
    model.add(node)
  }
  part('torso', 0, 167, -145)
  part('tail', 0, 198, -178)
  part('head', 0, 265, 179)
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? -1 : 1
    part('iris' + side, 40 * sign, 300, 250)
    part('front' + side, 49 * sign, 170, 131)
    part('carpal' + side, 49 * sign, 94, 131)
    part('frontPaw' + side, 49 * sign, 18, 131)
    part('hind' + side, 53 * sign, 167, -145)
    part('hock' + side, 53 * sign, 93, -145)
    part('hindPaw' + side, 53 * sign, 19, -145)
  }
  return model
}

test('the terrier keeps every Elevator joint and mouth transform across gait and proportion changes', () => {
  for (const scale of [0.8, 1, 1.2]) {
    const proportions = { head: scale, body: scale, legs: scale }
    const model = terrier()
    const reference = model.clone()
    const dog = bindDog(reference, proportions)
    const actor = bindQuadruped(model, proportions)
    const pairs: [number[], number[]][] = []
    reference.traverse((node) => {
      if (node.name)
        pairs.push([node.matrixWorld.elements, model.getObjectByName(node.name)!.matrixWorld.elements])
    })
    for (let i = 0; i < 16; i++)
      for (const sit of [0, 0.35, 0.7, 1])
        for (const beg of [0, 0.25, 0.5, 1]) {
          const pose = { walk: i / 16, sniff: i / 15, wag: i / 7, tilt: (2 * i) / 15 - 1, sit, beg }
          actor.pose(pose)
          dog.pose(pose)
          model.updateMatrixWorld(true)
          reference.updateMatrixWorld(true)
          for (const [a, b] of pairs)
            expect(Math.max(...a.map((value, j) => Math.abs(value - b[j])))).toBeLessThan(1e-6)
        }
  }
})

test('all four legs resolve and the left foreleg supports IK', () => {
  const { skeleton } = bindQuadruped(terrier())
  for (const name of ['frontL', 'frontR', 'hindL', 'hindR']) expect(skeleton.chain(name)).toHaveLength(3)
  expect(limbIK(skeleton, 'frontL')).toBeDefined()
})

test('an incomplete carving identifies the missing pivot', () => {
  const model = terrier()
  model.getObjectByName('carpalR')!.removeFromParent()
  expect(() => bindQuadruped(model)).toThrow(/carpalR/)
})
