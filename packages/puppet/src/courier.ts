// Shared with CLI measurements before the generated project has installed Three.js.
export const courierAngles = { elbow: [45, 166], knee: [90, 175] } as const
export const courierLengths = {
  shoulderWidth: 368,
  upperArm: 200,
  forearm: 195,
  thigh: 240,
  shin: 240,
  neckToCap: 272,
} as const
export const courierTrunk = [
  { name: 'pelvis' },
  { name: 'torso', parent: 'pelvis' },
  { name: 'head', parent: 'torso' },
]
export const courierSides = ['L', 'R'].map((side) => ({
  side,
  face: ['eye' + side, 'pupil' + side, 'brow' + side],
  arm: ['shoulder' + side, 'elbow' + side, 'hand' + side] as const,
  leg: ['hip' + side, 'knee' + side, 'foot' + side] as const,
}))

/** Legacy measurement order includes facial controls, excludes accessory sockets. */
export const courierBodyNames = [
  ...courierTrunk.map(({ name }) => name),
  ...courierSides.flatMap(({ face, arm, leg }) => [...face, ...arm, ...leg]),
]
