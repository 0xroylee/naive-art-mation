import { expect, test } from 'bun:test'
import manifest from '../examples/studio/src/manifest.json'
import { decodeLook, type Dress, encodeLook, parts } from './look'

const attendant = {
  head: 'attendant-face',
  hair: 'swept-back',
  outfit: 'station-uniform',
  cap: false,
  satchel: false,
  parcel: false,
}
const courier = {
  head: 'courier-face',
  hair: 'side-part',
  outfit: 'courier-coat',
  cap: true,
  satchel: true,
  parcel: true,
}

test('the default pair keeps its published link', () => {
  expect(encodeLook([attendant, courier])).toBe('v1.awu0.csc7')
})

test('opening a link restores both puppets for every wardrobe combination', () => {
  const dresses: Dress[] = []
  for (const head of Object.values(parts.head))
    for (const hair of Object.values(parts.hair))
      for (const outfit of Object.values(parts.outfit))
        for (const cap of [false, true])
          for (const satchel of [false, true])
            for (const parcel of [false, true]) dresses.push({ head, hair, outfit, cap, satchel, parcel })
  expect(dresses).toHaveLength(64)
  for (const left of dresses)
    for (const right of dresses) expect(decodeLook(encodeLook([left, right]))).toEqual([left, right])
})

test('missing, malformed and unknown links never dress either puppet', () => {
  for (const text of [
    null,
    '',
    'v1.awu0.csc7'.repeat(3),
    'v2.awu0.csc7',
    'v1.awu0',
    'v1.awu0.csc7.',
    'v1.awu.csc7',
    'v1.awu0.csc70',
    'v1.xwu0.csc7',
    'v1.axu0.csc7',
    'v1.awu0.csx7',
    'v1.awu0.csc8',
    'v1.awu .csc7',
  ])
    expect(decodeLook(text)).toBeNull()
})

test('a link cannot advertise a missing or unknown part', () => {
  for (const [slot, table] of Object.entries(parts))
    for (const id of Object.values(table))
      expect(manifest.parts.some((part) => part.id === id && part.slot === slot)).toBe(true)
  expect(() => encodeLook([attendant, { ...courier, head: 'unknown' }])).toThrow()
})
