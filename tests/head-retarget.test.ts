import { expect, spyOn, test } from 'bun:test'
import { Object3D, Quaternion, Vector3 } from 'three'
import * as stage from '@naive-art-mation/stage'
import { fitHead } from '@naive-art-mation/stage/head'

function part(parent: Object3D, name: string) {
  const node = new Object3D()
  node.name = name
  parent.add(node)
  return node
}

function face(prefix = '') {
  const head = new Object3D()
  const sides = ['L', 'R'].map((side) => ({
    eye: part(head, prefix + 'eye' + side),
    pupil: part(head, prefix + 'pupil' + side),
    brow: part(head, prefix + 'brow' + side),
  }))
  return { head, sides }
}

test('fitHead binds before mounting identical names and restores the original face', () => {
  expect(stage.fitHead).toBe(fitHead)
  const driver = face()
  const portrait = face()
  portrait.head.position.set(1, 2, 3)
  const originals = driver.head.children.slice()
  const show = fitHead(driver.head, portrait.head, originals)
  expect(portrait.head.parent).toBe(driver.head)
  expect(portrait.head.position.toArray()).toEqual([0, 0, 0])
  driver.sides[0].pupil.position.x = 2
  driver.sides[1].brow.position.y = 4
  show(true)
  expect(originals.every((node) => !node.visible)).toBe(true)
  expect(portrait.head.visible).toBe(true)
  expect(portrait.sides[0].pupil.position.x).toBe(2)
  expect(portrait.sides[1].brow.position.y).toBe(4)
  show(false)
  expect(originals.every((node) => node.visible)).toBe(true)
  expect(portrait.head.visible).toBe(false)
})

test('mapped expressions and accessory offsets follow rest across 500 random seeks without clones', () => {
  const driver = face()
  const portrait = face('alt')
  const moustache = part(portrait.head, 'moustache')
  moustache.position.y = 12
  moustache.rotation.z = 0.1
  for (const side of driver.sides) {
    side.pupil.position.set(1, 2, 3)
    side.brow.position.y = 5
    side.brow.rotation.z = 0.2
  }
  for (const side of portrait.sides) {
    side.pupil.position.set(10, 20, 30)
    side.brow.position.y = 50
    side.brow.rotation.z = -0.2
  }
  const show = fitHead(driver.head, portrait.head, driver.head.children.slice(), {
    eyes: ['eyeL', 'alteyeL', 'eyeR', 'alteyeR'],
    pupils: ['pupilL', 'altpupilL', 'pupilR', 'altpupilR'],
    brows: ['browL', 'altbrowL', 'browR', 'altbrowR'],
    pupilScale: 2,
    browScale: 3,
    accessory: 'moustache',
  })
  const vector = spyOn(Vector3.prototype, 'clone')
  const quaternion = spyOn(Quaternion.prototype, 'clone')
  try {
    let seed = 17
    for (let i = 0; i < 500; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const t = seed / 2 ** 32
      const tilt = 0.25 - t
      driver.sides.forEach(({ eye, pupil, brow }, index) => {
        const d = index ? t : -t
        eye.scale.y = 0.5 + d / 2
        pupil.scale.y = 0.4 + d / 3
        pupil.visible = d > 0.15
        pupil.position.set(1 + d, 2 - d, 3 + 2 * d)
        brow.position.y = 5 - d
        brow.rotation.z = 0.2 + d
      })
      show(true, t, tilt)
      portrait.sides.forEach(({ eye, pupil, brow }, index) => {
        const d = index ? t : -t
        expect(eye.scale.y).toBeCloseTo(0.5 + d / 2)
        expect(pupil.scale.y).toBeCloseTo(0.4 + d / 3)
        expect(pupil.visible).toBe(d > 0.15)
        expect(pupil.position.x).toBeCloseTo(10 + 2 * d)
        expect(pupil.position.y).toBeCloseTo(20 - 2 * d)
        expect(pupil.position.z).toBeCloseTo(30 + 4 * d)
        expect(brow.position.y).toBeCloseTo(50 - 3 * d)
        expect(brow.rotation.z).toBeCloseTo(-0.2 + d)
      })
      expect(moustache.position.y).toBeCloseTo(12 + 0.003 * t, 8)
      expect(moustache.rotation.z).toBeCloseTo(0.1 + tilt + 0.18 * t)
    }
    show(false)
    show(true)
    expect(moustache.position.y).toBe(12)
    expect(moustache.rotation.z).toBe(0.1)
    expect(vector).not.toHaveBeenCalled()
    expect(quaternion).not.toHaveBeenCalled()
  } finally {
    vector.mockRestore()
    quaternion.mockRestore()
  }
})
