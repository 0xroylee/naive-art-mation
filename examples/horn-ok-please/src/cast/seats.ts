import { Vector3 } from 'three'

export const cabinSize = 24
export const articulated = cabinSize + 24
export const inCabin = (index: number) => index < cabinSize
// Preserve the performers' places at the rear of the rack.
const roofOrder = [7, 2, 3, 0, 6, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]
export const roofId = (index: number) => roofOrder[index - cabinSize] ?? index + 8
const passengers = [0, 1, 4, 3, 1, 0, 3, 4]
export function recipeIndex(index: number) {
  if (inCabin(index)) return [1, 0, 3, 4, 3, 0, 0, 1, 4, 1, 4, 3, 1, 3, 4, 0, 4, 1, 0, 3, 1, 0, 4, 3][index]
  const id = roofId(index) ?? index
  return id === 7 ? 5 : id === 2 ? 2 : passengers[id % passengers.length]
}
export function seat(index: number) {
  if (!Number.isInteger(index) || index < 0) throw RangeError('No such seat')
  if (inCabin(index)) {
    return new Vector3(0.69 * ((index % 4) - 1.5), 0.88, 0.405 + Math.floor(index / 4) * 0.692)
  }
  if (index >= articulated) {
    const out = new Vector3()
    upperSeat(index - articulated, out)
    return out
  }
  const slot = index - cabinSize
  return new Vector3(
    (slot < 4 ? [0.33, -0.99, 0.99, -0.33] : [-0.33, 0.33, -0.99, 0.99])[slot % 4],
    2.31,
    3.435 - 0.5 * Math.floor(slot / 4),
  )
}

// The next tier fits progressively smaller puppets. Fill it in a fixed
// order so a new arrival never shuffles everybody already on the roof.
export function upperSeat(j: number, out: Vector3) {
  let k = 0,
    slot = j
  while (slot >= (5 + 2 * k) * (3 + k)) {
    slot -= (5 + 2 * k) * (3 + k)
    k++
  }
  const columns = 5 + 2 * k
  const column = slot % columns
  const row = Math.floor(slot / columns)
  const x = (column % 2 ? -1 : 1) * Math.ceil(column / 2)
  const offset = ((x + 0.21 * Math.sin(j * 2.9 + k) + 0.14 * Math.sin(row * 4.6)) * 2.76) / columns
  const z = 2.64 - (row * 1.73) / (2 + k) + (0.11 * Math.sin(4.1 * j) * 5) / columns
  const dome = 0.16 - 0.16 * offset ** 2 - 0.14 * (z - 1.84) ** 2
  out.set(offset, 2.77 + (1.18 * k) / (k + 1.9) + dome + (0.096 * Math.sin(j * 1.97) * 5) / columns, z)
  return 5 / (5 + 2 * k)
}
