import { expect, test } from 'bun:test'
import { createPlay, type Bounds } from './play'

const stage: Bounds = {
  left: -6,
  right: 2.3,
  top: 3.5,
  bottom: -1.4,
  platforms: [
    { left: -5.5, right: -4.5, y: 2.2, kind: 'hang' },
    { left: -4.2, right: -2.6, y: 0.55 },
  ],
}

function setup() {
  const play = createPlay()
  const advance = (frames: number) => {
    for (let i = 0; i < frames; i++) play.step(1 / 60, stage)
  }
  return { play, advance }
}

test('the grip stays attached to the swinging coat until dropped', () => {
  const { play, advance } = setup()
  play.grab(1, 0, 1)
  play.move(0.55, 1.8)
  advance(5)
  const b = play.bodies[1]
  expect(b.angle).toBeLessThan(-0.05)
  expect(b.x - 1.14 * Math.sin(b.angle)).toBeCloseTo(0.55, 1)
  advance(300)
  expect(b.held).toBeTrue()
  expect(b.y).toBeCloseTo(0.89, 2)
  play.release()
  expect(Math.abs(b.vx)).toBeLessThan(0.02)
  advance(540)
  expect(play.active).toBeFalse()
})

test('last-frame flick transfers a collision through all three actors and settles', () => {
  const { play, advance } = setup()
  play.grab(0, -0.81, 1, 100)
  advance(10)
  play.move(-0.1, 1, 130)
  play.release(false, 132)
  expect(play.bodies[0].vx).toBeGreaterThan(4)
  advance(10)
  expect(play.bodies[1].hit).toBeGreaterThan(0)
  expect(play.bodies[2].hit).toBeGreaterThan(0)
  advance(600)
  expect(play.active).toBeFalse()
})

test('a puppet can land on a page element or hang by its hands then return', () => {
  for (const [x, y] of [
    [-3.5, 1.55],
    [-5, 0.78],
  ]) {
    const { play, advance } = setup()
    const b = play.bodies[0]
    play.grab(0, b.x, 1)
    play.move(x, 1 + y - 0.09)
    advance(150)
    play.release()
    advance(50)
    expect(b.perched).toBeTrue()
    expect(b.hanging).toBe(x === -5)
    expect(b.y).toBeCloseTo(x === -5 ? 0.78 : 0.55)
    advance(480)
    expect(play.active).toBeFalse()
    expect(b.x).toBe(b.home)
  }
})

test('reset while held or flying clears all motion and preserves references', () => {
  const { play, advance } = setup()
  const first = play.bodies[0]
  play.grab(0, 0, 1)
  play.move(1, 2)
  advance(3)
  play.reset()
  play.release()
  expect(play.bodies[0]).toBe(first)
  expect(play.active).toBeFalse()
  play.tap(1, true)
  expect(play.bodies[1].headTap).toBeTrue()
  advance(90)
  expect(play.active).toBeFalse()
})

test('a high flick turns around the torso and clears neighbours', () => {
  const { play, advance } = setup()
  const b = play.bodies[1]
  play.grab(1, 0, 1)
  play.move(0, 2.3)
  advance(60)
  play.move(0.7, 2.3)
  play.release()
  advance(7)
  expect(Math.abs(b.angle)).toBeGreaterThan(2.7)
  expect(b.y + 0.76 * Math.cos(b.angle)).toBeCloseTo(2.03, 1)
  expect(play.bodies[2].hit).toBe(0)
  advance(600)
  expect(play.active).toBeFalse()
})

test('a slow drop over a button clears its edge and settles on it', () => {
  const { play, advance } = setup()
  const b = play.bodies[0]
  play.grab(0, b.x, 1)
  play.move(-3.5, 0.49)
  advance(120)
  play.release()
  advance(76)
  expect(b.perched).toBeTrue()
  expect(b.y).toBeCloseTo(0.55)
})

test('the boss can sit on the button and be picked up again before returning', () => {
  const play = createPlay()
  const boss = play.bodies[2]
  const page: Bounds = { ...stage, platforms: [{ left: -4, right: -3, y: 0.5, kind: 'seat' }] }
  play.grab(2, boss.x, 1)
  play.move(-3.5, 1.7)
  for (let i = 0; i < 90; i++) play.step(1 / 60, page)
  play.release()
  for (let i = 0; i < 45; i++) play.step(1 / 60, page)
  expect(boss.seated).toBeTrue()
  play.grab(2, boss.x, boss.y + 1)
  expect(boss.seated).toBeFalse()
  expect(boss.held).toBeTrue()
  play.release(true)
  expect(boss.vx).toBe(0)
})

test('all three actors turn toward their mark before moving, then face the audience in place', () => {
  for (const fps of [30, 60, 120]) {
    for (const [i, dx, dy] of [
      [0, -2, 0],
      [1, 1, 0],
      [2, -3, 1],
      [0, 1, -0.6],
      [2, 0, -0.9],
    ]) {
      const play = createPlay()
      const b = play.bodies[i]
      const start = b.home + dx
      b.x = start
      b.y = dy
      b.facing = 2 * Math.PI + 0.2
      const heading = Math.atan2(-dx, dy)
      let walking = false,
        arriving = false
      for (let j = 0; j < fps * 6; j++) {
        play.step(1 / fps, stage)
        if (b.walk) {
          walking = true
          expect(Math.cos(b.facing - heading)).toBeCloseTo(1, 6)
        } else if (!walking) {
          expect(b.x).toBe(start)
          expect(b.y).toBe(dy)
        } else {
          if (b.turning) arriving = true
          expect(b.x).toBe(b.home)
          expect(b.y).toBe(0)
        }
        if (!play.active) break
      }
      expect(walking && arriving).toBeTrue()
      expect(b.facing).toBe(0)
      expect(play.active).toBeFalse()
    }
  }
})

test('catching a turning actor interrupts its return and reset restores the original staging', () => {
  const { play, advance } = setup()
  const actor = play.bodies[0]
  const initial = actor.facing
  actor.x = -3
  advance(3)
  expect(actor.turning).toBeTrue()
  const facing = actor.facing
  play.grab(0, actor.x, 1)
  advance(20)
  expect(actor.facing).toBe(facing)
  expect(actor.turning).toBeFalse()
  expect(actor.walk).toBe(0)
  play.reset()
  expect(actor.facing).toBe(initial)
})
