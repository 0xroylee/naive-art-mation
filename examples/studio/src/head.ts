import type { Object3D } from 'three'

type Pair = readonly [leftDriver: string, leftTarget: string, rightDriver: string, rightTarget: string]

export type HeadMap = {
  eyes?: Pair
  pupils?: Pair
  brows?: Pair
  pupilScale?: number
  browScale?: number
  accessory?: string
}

function pivot(root: Object3D, name: string) {
  const node = root.getObjectByName(name)
  if (!node) throw Error('Missing head pivot ' + name)
  return node
}

/** Bind a dedicated portrait at rest. Pose the driver before each call, even when hidden. */
export function fitHead(
  driverHead: Object3D,
  template: Object3D,
  originals: readonly Object3D[],
  map: HeadMap = {},
): (active: boolean, rebound?: number, tilt?: number) => void {
  const {
    eyes = ['eyeL', 'eyeL', 'eyeR', 'eyeR'],
    pupils = ['pupilL', 'pupilL', 'pupilR', 'pupilR'],
    brows = ['browL', 'browL', 'browR', 'browR'],
    pupilScale = 1,
    browScale = 1,
  } = map
  const sides = [0, 2].map((i) => {
    const pupil = pivot(driverHead, pupils[i])
    const iris = pivot(template, pupils[i + 1])
    const brow = pivot(driverHead, brows[i])
    const arch = pivot(template, brows[i + 1])
    return {
      eye: pivot(driverHead, eyes[i]),
      lid: pivot(template, eyes[i + 1]),
      pupil,
      iris,
      pupilRest: pupil.position.clone(),
      irisRest: iris.position.clone(),
      brow,
      arch,
      browY: brow.position.y,
      archY: arch.position.y,
      browZ: brow.rotation.z,
      archZ: arch.rotation.z,
    }
  })
  const accessory = map.accessory ? pivot(template, map.accessory) : undefined
  const y = accessory?.position.y ?? 0
  const z = accessory?.rotation.z ?? 0
  const parts = originals.slice()
  template.position.set(0, 0, 0)
  driverHead.add(template)

  function pose(rebound: number, tilt: number) {
    for (const s of sides) {
      s.lid.scale.y = s.eye.scale.y
      s.iris.scale.y = s.pupil.scale.y
      s.iris.visible = s.pupil.visible
      s.iris.position.subVectors(s.pupil.position, s.pupilRest).multiplyScalar(pupilScale).add(s.irisRest)
      s.arch.position.y = s.archY + (s.brow.position.y - s.browY) * browScale
      s.arch.rotation.z = s.archZ + (s.brow.rotation.z - s.browZ)
    }
    if (accessory) {
      accessory.position.y = y + rebound * 0.003
      accessory.rotation.z = z + tilt + rebound * 0.18
    }
  }

  return (active, rebound = 0, tilt = 0) => {
    // Read the driver's blink before hiding any original pupil pivots.
    if (active) pose(rebound, tilt)
    for (const part of parts) part.visible = !active
    template.visible = active
  }
}
