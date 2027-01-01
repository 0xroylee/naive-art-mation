import {
  DodecahedronGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  OctahedronGeometry,
} from 'three'
import { disposePuppet } from './dispose.js'

// Local metres, Y up. Each cue owns one geometry and one material.
const cues = {
  impact: { count: 7, ms: 380, color: 0xffcb52 },
  surprise: { count: 3, ms: 630, color: 0xffefac },
  glint: { count: 4, ms: 480, color: 0xfff6c9 },
  streak: { count: 3, ms: 310, color: 0xffebbd },
  trail: { count: 6, ms: 580, color: 0xffd585 },
  splash: { count: 9, ms: 660, color: 0x92e0f4 },
  sweat: { count: 2, ms: 740, color: 0x82d8f7 },
  dust: { count: 8, ms: 710, color: 0xe4be90 },
  steam: { count: 6, ms: 1600, color: 0xfff6e4 },
  breath: { count: 5, ms: 900, color: 0xd4ebee },
  particles: { count: 12, ms: 3600, color: 0xffde8f },
}

export type EffectKind = keyof typeof cues

/** Mount at a socket. Steam and particles loop until hidden with a negative age. */
export function effect(target: Object3D, kind: EffectKind) {
  const { count, ms, color } = cues[kind]
  const group = new Group()
  group.visible = false
  const puff = kind === 'dust' || kind === 'breath' || kind === 'steam'
  const geometry =
    puff || kind === 'splash' || kind === 'sweat' ? new DodecahedronGeometry() : new OctahedronGeometry()
  const material = new MeshBasicMaterial({
    color,
    transparent: puff,
    depthWrite: !puff,
    opacity: puff ? 0.42 : 1,
  })
  const pieces = Array.from({ length: count }, () => new Mesh(geometry, material))
  group.add(...pieces)
  target.add(group)

  function sample(ageMs: number) {
    const loop = kind === 'steam' || kind === 'particles'
    group.visible = Number.isFinite(ageMs) && ageMs >= 0 && (loop || ageMs < ms)
    if (!group.visible) return
    const t = (ageMs % ms) / ms
    const reach = 1 - (1 - t) ** 3
    const pulse = Math.sin(Math.PI * t)
    for (const [i, piece] of pieces.entries()) {
      const u = i / (count - 1)
      const side = 2 * u - 1
      const seed = i * 2.4
      const size = 1 + 0.2 * Math.sin(seed)
      switch (kind) {
        case 'impact':
        case 'surprise': {
          const angle = side * (kind === 'impact' ? 1.23 : 0.54)
          const r = 0.1 + 0.15 * reach
          piece.position.set(Math.sin(angle) * r, 0.084 + Math.cos(angle) * r, 0.02)
          piece.rotation.z = -angle
          piece.scale.set(0.015, 0.073 * size, 0.012).multiplyScalar(1 - t * t)
          break
        }
        case 'glint': {
          const angle = (i * Math.PI) / 2 + t * 0.8
          piece.rotation.z = angle
          piece.position.set(-Math.sin(angle), Math.cos(angle), 0).multiplyScalar(0.045 * pulse)
          piece.scale.set(0.016, 0.057, 0.01).multiplyScalar(pulse)
          break
        }
        case 'splash':
        case 'sweat': {
          const sweat = kind === 'sweat'
          const x = sweat ? 0.05 + u * 0.06 : side * 0.36
          const rise = sweat ? 0.24 : size * 0.75
          piece.position.set(x * t, t * (rise - (sweat ? 0.48 : rise) * t), 0.045 * Math.sin(seed) * t)
          piece.rotation.z = -Math.atan2(x, rise * (1 - 2 * t))
          piece.scale.set(0.014, 0.028, 0.014).multiplyScalar(size * (1 - t ** 4))
          break
        }
        case 'dust':
          piece.position.set(
            Math.cos(seed) * 0.22 * reach,
            0.075 * size * reach,
            Math.sin(seed) * 0.13 * reach,
          )
          piece.scale.setScalar(0.064 * pulse * size)
          break
        case 'steam':
        case 'particles': {
          const p = (t + i / count) % 1
          const steam = kind === 'steam'
          const spread = steam ? 0.035 : 0.42
          piece.position.set(
            spread * Math.sin(seed + p * 4),
            p * (steam ? 0.36 : 0.9),
            spread * Math.cos(seed),
          )
          piece.scale.setScalar((steam ? 0.025 + 0.043 * p : 0.009) * Math.sin(Math.PI * p) * size)
          break
        }
        case 'breath':
          piece.position.set(t * (0.11 + 0.18 * u), t * 0.09 * size, 0.032 * Math.cos(seed))
          piece.scale.setScalar(0.052 * pulse * size)
          break
        case 'streak':
          piece.position.set(-0.24 * (1 - t) * size, 0.048 * side, 0)
          piece.scale.set(0.135 * size, 0.01, 0.008).multiplyScalar(pulse)
          break
        case 'trail':
          piece.position.set(-0.31 * u * reach, -0.08 * u * u, 0)
          piece.scale.setScalar(0.034 * (1 - u * 0.86) * (1 - t))
          break
      }
    }
  }

  return { group, sample, dispose: () => disposePuppet(group) }
}
