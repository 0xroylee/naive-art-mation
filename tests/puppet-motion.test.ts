import { expect, test } from 'bun:test'
import { Group } from 'three'
import { expression, performanceOf, secondary } from '../packages/puppet/src/motion.js'

test('rewinding a performance restores the prop and face without replaying sound', () => {
  const actor = new Group()
  actor.rotation.x = 0.2
  const eye = new Group()
  eye.name = 'eyeL'
  eye.scale.y = 0.8
  const cap = new Group()
  actor.add(eye, cap)
  let hits = 0
  const beat = performanceOf(actor, {
    at: 830,
    motion: 'recoil',
    expression: 'surprised',
    effect: 'impact',
    anchor: cap,
    sound: () => hits++,
  })
  const frame = () => [actor.rotation.x, eye.scale.y, cap.children[0].visible]
  beat.sample(890)
  const first = frame()
  expect(first[0]).not.toBe(0.2)
  expect(eye.scale.y).toBeGreaterThan(0.8)
  expect(first[2]).toBe(true)
  beat.sample(100)
  expect(frame()).toEqual([0.2, 0.8, false])
  beat.sample(890)
  expect(frame()).toEqual(first)
  beat.play(891)
  expect(hits).toBe(0)
  for (const time of [0, 830, 830, 850, 100, 950]) beat.play(time)
  expect(hits).toBe(1)
  beat.reset()
  beat.play(900)
  expect(hits).toBe(2)
  beat.dispose()
  beat.play(920)
  expect(cap.children).toHaveLength(0)
  expect(actor.children).toEqual([eye, cap])
  expect(actor.rotation.x).toBe(0.2)
  expect(eye.scale.y).toBe(0.8)
  expect(hits).toBe(2)
})

test('a swinging satchel follows a fresh host pose without accumulating rotation', () => {
  const bag = new Group()
  const swing = secondary(bag, 'swing')
  swing.sample(85)
  const angle = bag.rotation.z
  expect(angle).not.toBe(0)
  swing.sample(85)
  expect(bag.rotation.z).toBe(angle)
  bag.rotation.z = 0.3
  swing.sample(85)
  expect(bag.rotation.z).toBeCloseTo(0.3 + angle)
  swing.dispose()
  expect(bag.rotation.z).toBe(0.3)
})

test('a missing face leaves the character untouched', () => {
  const actor = new Group()
  const blink = expression(actor, 'blink')
  blink.sample(60)
  blink.dispose()
  expect(actor.children).toHaveLength(0)
})
