import { Object3D, Vector3 } from 'three'
import { bindKenBody } from './rig'

type Controls = {
  look: number
  shrug: number
  turn: number
  sneeze: number
  inhale: number
  crooked: number
  blink: number
  bow: number
}

export function bindKen(model: Object3D) {
  const { body, head, sides, centre } = bindKenBody(model)
  const axis = new Vector3(0, 0, 1)
  function pose(timeMs: number, options: Controls) {
    const { look, shrug, turn, sneeze, inhale, crooked, blink, bow } = options
    const breath = Math.sin(timeMs * 0.0035)
    body.rotation.set(
      0.012 * breath - 0.08 * inhale + 0.39 * sneeze + 0.17 * bow,
      -turn * 0.13,
      0.035 * shrug,
    )
    head.rotation.set(
      0.025 * breath + 0.29 * look - 0.17 * inhale + 0.44 * sneeze + 0.21 * bow,
      -turn * 0.56,
      -0.09 * shrug,
    )
    const twist = 0.07 * shrug - 0.48 * crooked
    for (const {
      sign: side,
      eye,
      pupil,
      brow,
      browY,
      whisker,
      root,
      eyeHeight,
      pupilHeight,
      shoulder,
      shoulderY,
      elbow,
      hand,
    } of sides) {
      eye.scale.y = eyeHeight * (1 - 0.92 * blink)
      pupil.scale.y = pupilHeight * (1 - 0.95 * blink)
      pupil.visible = blink < 0.8
      // Follow the slanted whites and allow for the foreshortening of the downward glance.
      const gaze = 0.002 + 0.012 * look - 0.005 * turn
      pupil.position.set(
        eye.position.x - gaze,
        eye.position.y + (0.001 + 0.004 * look) * (1 - blink),
        eye.position.z + 0.015 + side * 0.4 * gaze,
      )
      brow.position.y = browY + 0.005 + 0.007 * side * shrug - 0.01 * blink
      brow.rotation.z = -0.095 * shrug + side * 0.2 * blink
      whisker.position.copy(root).sub(centre).applyAxisAngle(axis, twist).add(centre)
      whisker.rotation.set(0.45 * sneeze, 0, twist + side * 0.06 * breath)
      // The forearm rolls down as the shoulder rises, keeping each wrist behind his back.
      const lift = (side < 0 ? 0.067 * shrug : 0) + 0.045 * inhale
      shoulder.position.y = shoulderY + lift
      elbow.rotation.z = side * 6 * lift
      hand.rotation.z = -elbow.rotation.z
    }
    model.updateMatrixWorld(true)
  }
  return { pose, head }
}
