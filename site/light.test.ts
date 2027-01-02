import { expect, test } from 'bun:test'
import { lookAt, sunPosition, times } from './light'

const scenery = ['sky', 'back', 'mid', 'ground', 'sun'] as const
const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))

const keyAcross = (t: number) => lookAt(t, false).from[0]

test('each time of day returns its own keyframe exactly', () => {
  expect(lookAt(times.morning, false)).toMatchObject({
    sky: '#ffdfa6',
    back: '#a9d98c',
    mid: '#63b56e',
    ground: '#93d273',
    sun: '#ffb52e',
    key: '#ffd59a',
    power: 2.6,
    fillSky: '#fff1e6',
    fillGround: '#ecd2a2',
    ambient: 1.6,
  })
  expect(lookAt(times.noon, false)).toMatchObject({
    sky: '#8fd0ee',
    back: '#9ad98a',
    mid: '#58b368',
    ground: '#86d06a',
    sun: '#ffc62e',
    // The light the theatre has had since the first version of the page.
    key: '#ffe6bf',
    power: 3.1,
    fillSky: '#fff5eb',
    fillGround: '#efc594',
    ambient: 1.7,
    shadow: '#39180c',
    shadowOpacity: 0.32,
  })
  expect(lookAt(times.noon, false).from).toEqual([-2.4, 5, 3])
  expect(lookAt(times.sunset, false)).toMatchObject({
    sky: '#ff9e6b',
    back: '#c9a45e',
    mid: '#7e9a55',
    ground: '#b5c766',
    sun: '#ff5a36',
    key: '#ff9e50',
    power: 3.1,
    ambient: 1.5,
  })
})

test('a time between two keyframes lies between them, and the ends hold', () => {
  const morning = lookAt(times.morning, false)
  const noon = lookAt(times.noon, false)
  const between = lookAt((times.morning + times.noon) / 2, false)
  for (const part of scenery) {
    channels(between[part]).forEach((value, i) => {
      const ends = [channels(morning[part])[i], channels(noon[part])[i]]
      expect(value).toBeGreaterThanOrEqual(Math.min(...ends))
      expect(value).toBeLessThanOrEqual(Math.max(...ends))
    })
  }
  expect(between.power).toBeCloseTo((morning.power + noon.power) / 2, 6)
  expect(lookAt(0.03, false).sky).toBe(morning.sky)
  expect(lookAt(0.97, false).sky).toBe(lookAt(times.sunset, false).sky)
})

test('the key light swings from the left in the morning to the right at sunset', () => {
  expect(keyAcross(times.morning)).toBeLessThan(0)
  expect(keyAcross(0.56)).toBeLessThan(0)
  expect(keyAcross(0.58)).toBeGreaterThan(0)
  expect(keyAcross(times.sunset)).toBeGreaterThan(0)
  // From the horizon to about 0.2 the key still moves a little further left.
  for (let t = 0.2; t < 0.95; t += 0.02) expect(keyAcross(t + 0.02)).toBeGreaterThan(keyAcross(t))
})

test('night has one set of colours whatever the time', () => {
  const early = lookAt(0.1, true)
  const late = lookAt(0.9, true)
  expect(early.from[0]).toBeLessThan(0)
  expect(late.from[0]).toBeGreaterThan(0)
  expect(lookAt(times.moon, true).from).toEqual([2.2, 4.2, 2.6])
  expect({ ...early, t: late.t, from: late.from }).toEqual(late)
  expect(early).toMatchObject({
    night: true,
    sky: '#1b2a63',
    back: '#2c4a86',
    mid: '#22397a',
    ground: '#2f6577',
    sun: '#fff3c4',
    key: '#96daff',
    power: 2.3,
    fillSky: '#9aa6ff',
    fillGround: '#3a4a78',
    ambient: 1.25,
    shadow: '#0a1029',
    shadowOpacity: 0.4,
  })
})

test('the sun travels a symmetric arc and stays inside the painting', () => {
  for (const t of [0.03, 0.2, 0.4]) {
    const left = sunPosition(t)
    const right = sunPosition(1 - t)
    expect(left.x + right.x).toBeCloseTo(1200, 6)
    expect(left.y).toBeCloseTo(right.y, 6)
  }
  expect(sunPosition(0.5)).toEqual({ x: expect.closeTo(600, 6), y: 100 })
  expect(sunPosition(-1)).toEqual(sunPosition(0.03))
  expect(sunPosition(2)).toEqual(sunPosition(0.97))
})
