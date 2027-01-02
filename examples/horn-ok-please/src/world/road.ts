export type Lane = 'left' | 'right' | 'horn'
export const lanes = ['left', 'horn', 'right'] as const
export const stride = 3.6
export const spacing = 3.65
export const contact = 8.25
export const preview = 10
export const capacity = 6
const offset = { left: -spacing, horn: 0, right: spacing }
const frequency = Math.PI / (16 * stride)

// Remove the bus position and tangent so its deck stays in cast coordinates.
export function road(beat: number, beatMs = 300, speed = 12) {
  const phase = beat * stride * frequency
  const origin = Math.sin(phase)
  const tangent = Math.cos(phase)
  function center(distance: number) {
    const arc = distance * frequency
    return 2.48 * (Math.sin(phase + arc) - origin - arc * tangent)
  }
  function at(distance: number, lateral = 0) {
    const slope = 2.48 * frequency * (Math.cos(phase + distance * frequency) - tangent)
    return { x: center(distance) + lateral, y: 0, z: -distance, heading: -Math.atan(slope) }
  }
  // Hold late cues on the contact line until the judge resolves them.
  function place(lane: Lane, msAhead: number) {
    // Keep the full preview inside the road mesh. Only the far part of
    // the approach is compressed, so notes match asphalt speed up close.
    const metres = (speed * Math.max(0, msAhead)) / 1000
    const visible = metres <= 42 ? metres : 42 + 48 * (1 - Math.exp(-(metres - 42) / 48))
    return at(contact + visible, offset[lane])
  }
  return { beat, beatMs, bend: -origin, center, at, place }
}
export type Road = ReturnType<typeof road>
