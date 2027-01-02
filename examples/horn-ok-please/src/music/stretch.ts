import type { Section, TempoMap } from './tempo'

// Pitch-preserving waveform-similarity overlap-add. Stereo channels share
// one alignment. Copy both ends exactly so adjacent sections meet at the
// original waveform, including when their tempos differ.
function stretch(input: Float32Array[], length: number) {
  const size = input[0].length
  if (length === size) return input
  const out = input.map(() => new Float32Array(length))
  const overlap = 768,
    search = 336
  const steps = Math.round((length - overlap) / 1200)
  const weights = new Float32Array(overlap)
  for (let j = 0; j < overlap; j++) weights[j] = 0.5 - 0.5 * Math.cos((Math.PI * j) / (overlap - 1))
  let offset = 0
  for (let k = 0; k <= steps; k++) {
    const begin = Math.round((k * (length - overlap)) / steps)
    const stop = k === steps ? length : Math.round(((k + 1) * (length - overlap)) / steps) + overlap
    const desired = Math.round(((size - length) * k) / steps)
    let best = desired
    if (k > 0 && k < steps) {
      const a = out[0],
        b = input[0]
      const low = Math.max(offset, desired - search),
        high = Math.min(size - length, desired + search)
      let quality = -Infinity
      function test(delta: number, stride: number) {
        let dot = 0,
          norm = 1e-9
        for (let j = begin; j < begin + overlap; j += stride) {
          const x = a[j],
            y = b[j + delta]
          dot += x * y
          norm += x * x + y * y
        }
        const error = (delta - desired) / search
        const score = (2 * dot) / norm - 0.16 * error * error
        if (score > quality) {
          quality = score
          best = delta
        }
      }
      for (let d = low; d <= high; d += 4) test(d, 6)
      test(desired, 6)
      const coarse = best
      quality = -Infinity
      for (let d = Math.max(low, coarse - 4); d <= Math.min(high, coarse + 4); d++) test(d, 1)
    }
    offset = best
    for (let ch = 0; ch < out.length; ch++) {
      const dst = out[ch],
        src = input[ch]
      const cross = k === 0 ? 0 : overlap
      for (let j = 0; j < cross; j++) {
        const i = begin + j
        dst[i] += weights[j] * (src[i + offset] - dst[i])
      }
      dst.set(src.subarray(begin + cross + offset, stop + offset), begin + cross)
    }
  }
  return out
}

export function renderSection(channels: Float32Array[], map: TempoMap, s: Section) {
  const start = (s.id % map.count) * map.samples
  const input = channels.map((c) => c.subarray(start, start + map.samples))
  const half = Math.floor(s.length / 2)
  const left = stretch(
    input.map((c) => c.subarray(0, map.samples / 2)),
    half,
  )
  const right = stretch(
    input.map((c) => c.subarray(map.samples / 2)),
    s.length - half,
  )
  return left.map((a, i) => {
    const out = new Float32Array(s.length)
    out.set(a)
    out.set(right[i], half)
    return out
  })
}
