import { expect, test } from 'bun:test'
import { encodeWav, foleyPlayer, mixFoley, renderFoley, soundtrackUrl } from '../packages/puppet/src/foley.js'

const kinds = ['thud', 'clack', 'clink', 'spill', 'whoosh'] as const
for (const kind of kinds) {
  test(`${kind} repeats exactly without clicks, clipping or a long tail`, () => {
    const samples = renderFoley(kind)
    expect(samples).toEqual(renderFoley(kind))
    expect(samples.length).toBeLessThanOrEqual(1.2 * 48000)
    expect(Math.abs(samples[0])).toBeLessThan(0.001)
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001)
    const peak = samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0)
    expect(peak).toBeGreaterThanOrEqual(0.5)
    expect(peak).toBeLessThanOrEqual(0.95)
  })
}

function dot(a: Float32Array, b: Float32Array) {
  return a.reduce((sum, x, i) => sum + x * (b[i] ?? 0), 0)
}

test('effects have distinct waveforms and impacts rise in pitch from foot to wood to ceramic', () => {
  const sounds = kinds.map(renderFoley)
  for (const [i, a] of sounds.entries()) {
    for (const b of sounds.slice(i + 1)) {
      expect(Math.abs(dot(a, b)) / Math.sqrt(dot(a, a) * dot(b, b))).toBeLessThan(0.9)
    }
  }
  const [foot, wood, ceramic] = sounds.map(
    (a) => a.reduce((n, x, i) => n + Number(x * a[i - 1] < 0), 0) / a.length,
  )
  expect(foot).toBeLessThan(wood)
  expect(wood).toBeLessThan(ceramic)
})

test('the mix skips out-of-take cues, trims tails and bounds overlapping hits', () => {
  const cue = { kind: 'clack', atMs: 1 } as const
  const mix = mixFoley([cue, { ...cue, atMs: -1 }, { ...cue, atMs: 2.01 }], 2.01)
  expect(mix.length).toBe(97)
  expect(mix.slice(0, 48)).toEqual(new Float32Array(48))
  expect(mix.slice(48)).toEqual(renderFoley('clack').slice(0, 49))
  expect(mixFoley([{ ...cue, gain: 0.5 }], 2.01)).toEqual(mix.map((x) => x / 2))
  const loud = mixFoley([cue, cue, cue], 50)
  expect(loud.every((x) => Math.abs(x) <= 1)).toBe(true)
  for (const gain of [-0.1, 1.1, NaN, Infinity])
    expect(() => mixFoley([{ ...cue, gain }], 50)).toThrow(RangeError)
})

test('the take URL carries 48 kHz mono PCM with valid chunk sizes', () => {
  const wav = encodeWav(new Float32Array([-1, 0, 1]))
  expect(wav.length).toBe(50)
  const data = new DataView(wav.buffer)
  const tag = (offset: number) => String.fromCharCode(...wav.slice(offset, offset + 4))
  expect([tag(0), tag(8), tag(12), tag(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data'])
  expect([4, 16, 24, 28, 40].map((i) => data.getUint32(i, true))).toEqual([42, 16, 48000, 96000, 6])
  expect([20, 22, 32, 34].map((i) => data.getUint16(i, true))).toEqual([1, 1, 2, 16])
  expect([44, 46, 48].map((i) => data.getInt16(i, true))).toEqual([-32768, 0, 32767])
  const cues = [{ kind: 'thud', atMs: 0 }] as const
  expect(soundtrackUrl(cues, 500)).toBe(
    'data:audio/wav;base64,' + Buffer.from(encodeWav(mixFoley(cues, 500))).toString('base64'),
  )
})

test('suspended playback neither throws nor queues a stale hit', () => {
  let sources = 0
  const player = foleyPlayer({
    state: 'suspended',
    createBufferSource: () => sources++,
  } as unknown as AudioContext)
  expect(() => player.play('clink')).not.toThrow()
  expect(sources).toBe(0)
  player.dispose()
})
