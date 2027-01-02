export type FoleyKind = 'clack' | 'thud' | 'clink' | 'spill' | 'whoosh'
export type FoleyCue = { atMs: number; kind: FoleyKind; gain?: number }
export const foleyRate = 48000

const lengths = { clack: 240, thud: 540, clink: 1140, spill: 600, whoosh: 350 }

// Fold cycles to a quarter wave and use fixed arithmetic so libm differences
// between browsers cannot change the sample bytes.
function sine(cycles: number) {
  const phase = cycles + 0.25 - Math.floor(cycles + 0.25)
  const x = (0.25 - Math.abs(phase - 0.5)) * 2 * Math.PI
  const y = x * x
  return x * (1 - y * (1 / 6 - y * (1 / 120 - y * (1 / 5040 - y / 362880))))
}

function decay(time: number, seconds: number) {
  let value = 1 / (1 + time / (seconds * 256))
  for (let i = 0; i < 8; i++) value *= value
  return value
}

export function renderFoley(kind: FoleyKind): Float32Array {
  const samples = new Float32Array(lengths[kind] * 48)
  let seed = 1701
  let low = 0
  let band = 0
  let phase = 0
  let peak = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / foleyRate
    const progress = i / (samples.length - 1)
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const noise = seed / 2147483648 - 1
    let sample = 0
    switch (kind) {
      case 'clack':
        sample =
          sine(820 * t) * decay(t, 0.06) +
          0.56 * sine(1730 * t) * decay(t, 0.038) +
          0.3 * sine(2900 * t) * decay(t, 0.025) +
          0.5 * noise * Math.max(0, 1 - t / 0.004)
        break
      case 'thud':
        phase += (55 + 85 * decay(t, 0.05)) / foleyRate
        low += 0.1 * (noise - low)
        sample = sine(phase) * decay(t, 0.12) + low * Math.max(0, 1 - t / 0.02)
        break
      case 'clink':
        sample =
          sine(2100 * t) * decay(t, 0.4) +
          0.65 * sine(3370 * t) * decay(t, 0.28) +
          0.42 * sine(5480 * t) * decay(t, 0.18)
        break
      case 'spill':
      case 'whoosh': {
        const bell = 4 * progress * (1 - progress)
        const centre = kind === 'spill' ? 2400 - 1900 * progress : 280 + 1550 * bell
        // State-variable bandpass, swept at sample rate.
        const step = 2 * sine(centre / (2 * foleyRate))
        low += step * band
        band += step * (noise - low - 0.65 * band)
        sample = band * bell
        if (kind === 'spill') {
          for (const start of [0.04, 0.135, 0.29, 0.47]) {
            const age = t - start
            if (age >= 0) sample += 0.36 * sine(age * (1050 - 800 * start + 2200 * age)) * decay(age, 0.018)
          }
        } else sample *= bell
        break
      }
    }
    samples[i] = sample * Math.min(1, i / 24, (samples.length - 1 - i) / 960)
    peak = Math.max(peak, Math.abs(samples[i]))
  }
  for (let i = 0; i < samples.length; i++) samples[i] *= 0.82 / peak
  return samples
}

export function mixFoley(cues: readonly FoleyCue[], durationMs: number): Float32Array {
  const mix = new Float32Array(Math.ceil(durationMs * 48))
  const sounds = new Map<FoleyKind, Float32Array>()
  for (const { atMs, kind, gain = 1 } of cues) {
    if (!Number.isFinite(gain) || gain < 0 || gain > 1)
      throw new RangeError('Foley gain must be between 0 and 1')
    if (!(atMs >= 0 && atMs < durationMs)) continue
    const sound = sounds.get(kind) ?? renderFoley(kind)
    sounds.set(kind, sound)
    const start = Math.floor(atMs * 48)
    const count = Math.min(sound.length, mix.length - start)
    for (let i = 0; i < count; i++) mix[start + i] += sound[i] * gain
  }
  for (let i = 0; i < mix.length; i++) mix[i] = Math.max(-1, Math.min(1, mix[i]))
  return mix
}

export function encodeWav(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2)
  const view = new DataView(bytes.buffer)
  const tag = (offset: number, name: string) => bytes.set(new TextEncoder().encode(name), offset)
  tag(0, 'RIFF')
  view.setUint32(4, bytes.length - 8, true)
  tag(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, foleyRate, true)
  view.setUint32(28, foleyRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, bytes.length - 44, true)
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true)
  }
  return bytes
}

export function soundtrackUrl(cues: readonly FoleyCue[], durationMs: number): string {
  const bytes = encodeWav(mixFoley(cues, durationMs))
  const chunks = []
  for (let i = 0; i < bytes.length; i += 8192)
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)))
  return 'data:audio/wav;base64,' + btoa(chunks.join(''))
}

export function foleyPlayer(context: AudioContext, destination: AudioNode = context.destination) {
  const buffers = new Map<FoleyKind, AudioBuffer>()
  const active = new Set<AudioBufferSourceNode>()
  let disposed = false
  return {
    play(kind: FoleyKind, gain = 1): void {
      try {
        if (disposed || context.state !== 'running') return
        let buffer = buffers.get(kind)
        if (!buffer) {
          const sound = renderFoley(kind)
          buffer = context.createBuffer(1, sound.length, foleyRate)
          buffer.getChannelData(0).set(sound)
          buffers.set(kind, buffer)
        }
        const source = context.createBufferSource()
        source.buffer = buffer
        const level = context.createGain()
        level.gain.value = gain
        source.connect(level)
        level.connect(destination)
        source.addEventListener(
          'ended',
          () => {
            source.disconnect()
            level.disconnect()
            active.delete(source)
          },
          { once: true },
        )
        source.start()
        active.add(source)
      } catch {
        // A closed context or unavailable output must not interrupt a performance.
      }
    },
    dispose(): void {
      disposed = true
      for (const source of active) source.stop()
      active.clear()
      buffers.clear()
    },
  }
}
