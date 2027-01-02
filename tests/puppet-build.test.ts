import { expect, test } from 'bun:test'
import { assertBuild, buildLengths } from '../packages/puppet/src/build'

test('invalid builds cannot silently change the figure', () => {
  for (const value of [1.01, -0.01, NaN, Infinity, '0.6', null]) {
    expect(() => assertBuild(value)).toThrow(RangeError)
    expect(() => assertBuild(value)).toThrow(/build.*0.*1/)
  }
})

test('the stout figure keeps its reach while the legs shorten and the head grows', () => {
  expect(buildLengths(0)).toEqual({ head: 1, armLength: 1, legLength: 1 })
  expect(buildLengths(1)).toEqual({ head: 1.2, armLength: 1, legLength: 0.68 })
})
