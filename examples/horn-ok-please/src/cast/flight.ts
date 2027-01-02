import { MathUtils, Vector3, type Matrix4 } from 'three'
import { arc, parabolicFlight } from '../../../../examples/studio/src/choreo'
import { seat } from './seats'
import type { Change } from './moves'

// Actor and trail use the same path. Move in from the shoulder early,
// then bring the passenger towards the camera above the swaying deck.
export function flight(change: Change, index: number, matrix: Matrix4) {
  const from = new Vector3().copy(change.position)
  const to = seat(index).applyMatrix4(matrix)
  const height = Math.max(2.05, 4.32 - to.y * 0.5)
  return (t: number, out: Vector3) => {
    const u = MathUtils.clamp(t, 0, 1)
    parabolicFlight(from, to, u, height, out)
    out.x = MathUtils.lerp(from.x, to.x, 1 - (1 - u) ** 1.48)
    out.z += arc(u) * 1.24
    return out
  }
}
