import { MathUtils, type Object3D } from 'three'
import { effect, type EffectKind } from './effect.js'

export type MotionKind = 'swing' | 'bounce' | 'wobble' | 'follow-through' | 'breathing' | 'recoil'
export type ExpressionKind = 'surprised' | 'blink' | 'frown' | 'gaze' | 'nervous' | 'relief'

type Channel = (age: number) => void

// Track just the driven component. A host may pose it again before sampling us.
function channel(
  vector: { x: number; y: number; z: number },
  axis: 'x' | 'y' | 'z',
  offset: (age: number) => number,
  scale = false,
): Channel {
  let base = vector[axis]
  let last = base
  return (age) => {
    if (vector[axis] !== last) base = vector[axis]
    const value = Number.isFinite(age) && age >= 0 ? offset(age) : 0
    last = vector[axis] = scale ? base * (1 + value) : base + value
  }
}

function track(channels: Channel[]) {
  let disposed = false
  function sample(ageMs: number) {
    if (!disposed) for (const apply of channels) apply(ageMs)
  }
  return {
    sample,
    dispose() {
      sample(-1)
      disposed = true
    },
  }
}

function impulse(frequency: number, decay: number, amount: number) {
  return (age: number) => (age >= decay * 7 ? 0 : amount * Math.sin(age * frequency) * Math.exp(-age / decay))
}

/** Bind at rest and sample elapsed milliseconds. A negative age restores the host pose. */
export function secondary(target: Object3D, kind: MotionKind) {
  switch (kind) {
    case 'swing':
      return track([channel(target.rotation, 'z', impulse(0.013, 380, 0.24))])
    case 'bounce':
      return track([channel(target.position, 'y', impulse(0.019, 225, 0.045))])
    case 'wobble':
      return track([channel(target.rotation, 'z', impulse(0.038, 160, 0.12))])
    case 'follow-through':
      return track([channel(target.rotation, 'x', impulse(0.015, 290, -0.17))])
    case 'breathing':
      return track([channel(target.scale, 'y', (age) => 0.012 * (1 - Math.cos(age * 0.002)), true)])
    case 'recoil':
      return track([channel(target.rotation, 'x', impulse(0.024, 172, -0.26))])
  }
}

/** Animate available Studio face pivots. Missing controls are skipped. */
export function expression(actor: Object3D, kind: ExpressionKind) {
  const channels: Channel[] = []
  const pulse = (age: number) =>
    kind === 'blink'
      ? MathUtils.smoothstep(age, 0, 60) - MathUtils.smoothstep(age, 85, 175)
      : MathUtils.smoothstep(age, 0, 90) - MathUtils.smoothstep(age, 340, 620)
  for (const side of ['L', 'R']) {
    const eye = actor.getObjectByName('eye' + side)
    const pupil = actor.getObjectByName('pupil' + side)
    const brow = actor.getObjectByName('brow' + side)
    const sign = side === 'L' ? 1 : -1
    if (pupil && (kind === 'gaze' || kind === 'nervous')) {
      const look = (age: number) => 0.012 * pulse(age) * (kind === 'gaze' ? 1 : Math.sin(age * 0.031))
      channels.push(channel(pupil.position, 'x', look))
    }
    if (kind === 'gaze') continue
    const opening = { blink: -0.94, surprised: 0.34, frown: -0.24, relief: -0.75, nervous: 0.14 }[kind]
    for (const part of [eye, pupil]) {
      if (part) channels.push(channel(part.scale, 'y', (age) => opening * pulse(age), true))
    }
    if (brow && kind !== 'blink') {
      const raise = { surprised: 0.015, frown: -0.008, nervous: 0.009, relief: 0.004 }[kind]
      channels.push(channel(brow.position, 'y', (age) => raise * pulse(age)))
      if (kind === 'frown' || kind === 'nervous') {
        channels.push(
          channel(brow.rotation, 'z', (age) => sign * (kind === 'frown' ? 0.26 : -0.2) * pulse(age)),
        )
      }
    }
  }
  return track(channels)
}

export type PerformanceCue = {
  at: number
  motion?: MotionKind
  expression?: ExpressionKind
  effect?: EffectKind
  /** Local origin for the effect, e.g. a hat or hand socket. */
  anchor?: Object3D
  sound?: () => void
}

/** Absolute milliseconds. Only play dispatches sound, once until reset. */
export function performanceOf(actor: Object3D, cue: PerformanceCue) {
  const tracks = [
    cue.motion && secondary(actor, cue.motion),
    cue.expression && expression(actor, cue.expression),
    cue.effect && effect(cue.anchor ?? actor, cue.effect),
  ]
  let disposed = false
  let sounded = false
  let previous = -Infinity
  function sample(ms: number) {
    if (disposed) return
    previous = ms
    for (const item of tracks) item?.sample(ms - cue.at)
  }
  return {
    sample,
    play(ms: number) {
      const crossing = previous < cue.at && ms >= cue.at
      sample(ms)
      if (!disposed && !sounded && crossing) {
        sounded = true
        cue.sound?.()
      }
    },
    reset() {
      sounded = false
      sample(-Infinity)
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const item of tracks) item?.dispose()
    },
  }
}
