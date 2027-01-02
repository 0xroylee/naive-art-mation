import { flight } from './flight'
import { Matrix4, MathUtils, Quaternion, Vector3, type Object3D } from 'three'
import { arc, parabolicFlight } from '../../../../examples/studio/src/choreo'
import { bindLimb } from '../../../../examples/studio/src/rig'
import { musician } from './puppets'
import type { Instrument } from '../../cast/recipes'
import { inCabin, seat, articulated, upperSeat } from './seats'

export type Lane = 'left' | 'right' | 'horn'
type Point = { x: number; y: number; z: number }

export interface Waiting {
  lane: Exclude<Lane, 'horn'>
  position: Point
  /** Prospective zero-based seat, assuming the preceding previews hit. */
  index: number
  yaw?: number
}

export interface Change {
  grade?: import('../music/judge').Verdict['grade']
  ms: number
  lane: Lane
  before: number
  after: number
  /** Animation duration in milliseconds. Misses use this as the tumble time unit. */
  durationMs: number
  /** Waiting marker at takeoff, in the same space as the seats. */
  position: Point
  yaw?: number
}

function facing(lane: Lane) {
  return lane === 'left' ? 0.53 : lane === 'right' ? -0.53 : 0
}

function waveAt(beat: number) {
  return 0.94 + 0.06 * Math.sin(beat * Math.PI * 2)
}

export function bindMoves(model: Object3D, instrument?: Instrument) {
  const joint = (name: string) => model.getObjectByName(name)!
  const pelvis = joint('pelvis')
  const standing = pelvis.position.y
  const torso = joint('torso')
  const head = joint('head')
  const play = instrument && musician(model, instrument)
  const goal = new Vector3()
  const level = new Quaternion()
  const up = new Vector3(0, 1, 0.1)
  const sides = (['L', 'R'] as const).map((side) => {
    const hip = joint('hip' + side)
    const leg = bindLimb(hip, joint('knee' + side), joint('foot' + side))
    const shoulder = joint('shoulder' + side)
    const elbow = joint('elbow' + side)
    const hand = joint('hand' + side)
    const sign = side === 'L' ? 1 : -1
    return (sit: number, lift: number, wave: number, cabin: boolean) => {
      // Draw up the knees, keeping the soles level on the deck at both endpoints.
      goal.set(
        hip.position.x,
        0.085 - pelvis.position.y + 0.09 * lift,
        (cabin ? 0.232 : 0.342) * hip.scale.x * sit + 0.04 * lift,
      )
      leg.solve(hip.scale.x, goal, up, level)
      if (play) return
      const reach = side === 'L' ? wave : 0
      shoulder.rotation.set(-0.1 - 0.41 * sit - 1.45 * lift, 0, sign * (0.12 + 0.5 * lift + 1.88 * reach))
      elbow.rotation.set(-0.32 - 0.61 * sit - 0.47 * lift, 0, sign * 0.57 * reach)
      hand.rotation.set(0, 0, sign * 0.29 * reach)
    }
  })
  // Make the clothing and wave readable against roadside posts. Return
  // smoothly to seat scale before the shoes reach their seat.
  const seatedScale = 0.74
  const shoulderScale = 1.27
  function pose(beat: number, sit: number, lift: number, wave: number, playing: boolean, cabin = false) {
    const rhythm = Math.cos(beat * Math.PI * 2)
    pelvis.position.y = MathUtils.lerp(standing, 0.071 + (cabin ? 0.11 / 0.97 : 0), sit)
    torso.rotation.set(
      (0.035 * rhythm + (cabin ? 0.21 : 0)) * sit - 0.15 * lift,
      0,
      0.035 * Math.sin(beat * Math.PI),
    )
    head.rotation.set(
      0.073 * rhythm - 0.22 * lift - (cabin ? 0.12 : 0.04) * sit,
      0.13 * Math.sin(beat * 1.4),
      0.09 * wave,
    )
    for (const side of sides) side(sit, lift, wave, cabin)
    play?.(playing ? beat : 0.5)
  }

  return {
    model,
    wait(person: Waiting, beat: number) {
      model.scale.setScalar(shoulderScale)
      model.position.copy(person.position)
      model.rotation.set(0, person.yaw ?? facing(person.lane), 0)
      pose(beat, 0, 0, waveAt(beat), false)
    },
    ride(index: number, beat: number, change?: Change, t = 1, fall?: number, spread = 0) {
      const cabin = inCabin(index)
      model.scale.setScalar(
        MathUtils.lerp(shoulderScale, cabin ? 0.97 : seatedScale, MathUtils.smoothstep(t, 0, 0.58)),
      )
      const sit = MathUtils.smoothstep(t, 0.68, 1)
      const lift = arc(t)
      const wave = waveAt(beat) * (1 - MathUtils.smoothstep(t, 0, 0.4))
      const end = seat(index)
      const yaw = cabin ? Math.PI : -end.x * 0.09
      if (change && t < 1) {
        // Travel in road space so a high roll cannot fling a new rider
        // outside the frame. Only the target moves with the deck.
        const side = change.lane === 'right' ? 1 : -1
        flight(change, index, globalThis.window?.coach.matrix ?? new Matrix4())(t, model.position)
        model.position.applyMatrix4(globalThis.window?.busInverse ?? new Matrix4())
        const targetScale = index < articulated ? seatedScale : 0.84 * upperSeat(index - articulated, end)
        model.scale.setScalar(MathUtils.lerp(shoulderScale, targetScale, sit) + 0.26 * lift)
        model.rotation.set(
          -0.16 * lift,
          MathUtils.lerp(-side * 0.53, yaw, t),
          -side * 0.35 * lift - (globalThis.window?.coach.rotation.z ?? 0) * (1 - t),
        )
      } else {
        model.position.copy(end)
        model.rotation.set(0, yaw, 0)
      }
      if (fall === undefined) {
        pose(beat, sit, lift, wave, t >= 1, cabin)
        if (change && t < 1) {
          for (const side of ['L', 'R']) {
            const arm = joint('shoulder' + side)
            const sign = side === 'L' ? 1 : -1
            arm.rotation.z = MathUtils.lerp(arm.rotation.z, sign * 2.43, lift)
            arm.rotation.x *= 1 - lift * 0.85
            joint('elbow' + side).rotation.x *= 1 - lift * 0.75
            joint('knee' + side).rotation.x += lift * (side === 'L' ? 0.68 : 0.31)
          }
          head.rotation.x += 0.22 * lift
        }
        return
      }
      // A horn miss can interrupt a half-matra pickup. Start at the exact
      // flight sample, then throw consecutive riders over opposite rails.
      const start = model.position.clone()
      const sign = index % 2 ? 1 : -1
      const tFly = Math.min(1, fall)
      const arcHeight = 4 * tFly * (1 - tFly)
      const out = new Vector3(sign * (4.45 - 0.75 * spread), 0, 4.55 - 1.1 * spread)
      parabolicFlight(start, out, tFly, 3.5 + 1.52 * spread, model.position)
      model.position.x = MathUtils.lerp(start.x, out.x, tFly ** 1.25)
      model.position.z = MathUtils.lerp(start.z, out.z, Math.sin(tFly * Math.PI * 0.5))
      model.scale.setScalar(0.74 + 0.52 * arcHeight)
      model.rotation.set(
        (-0.65 + 0.64 * spread) * arcHeight,
        sign * 6.28 * tFly,
        -sign * (6.28 * tFly + 0.72 * spread * arcHeight),
      )
      const release = MathUtils.smoothstep(tFly, 0, 0.18)
      pose(beat, sit * (1 - release), arcHeight, release, false, cabin)
      for (const side of ['L', 'R']) {
        const dir = side === 'L' ? 1 : -1
        const hand = joint('shoulder' + side)
        hand.rotation.set(-0.4, 0, dir * (2.2 + 0.54 * Math.sin(tFly * 22)) * release)
        joint('knee' + side).rotation.x += dir * 0.54 * arcHeight
      }
    },
  }
}
