import { Vector3 } from 'three'

// Index by boarding order. The two band members face the chase camera near the back.
export const capacity = 24
const columns = [-0.33, 0.33, -0.99, 0.99]
const passengers = [0, 1, 4, 3, 1, 0, 3, 4]

export function recipeIndex(index: number) {
  if (index === 2) return 2 // khartal
  if (index === 7) return 5 // dholak
  return passengers[index % passengers.length]
}

export function seat(index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= capacity) throw RangeError('No such roof seat')
  return new Vector3(columns[index % 4], 2.31, 3.435 - 0.5 * Math.floor(index / 4))
}
