import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { duration, filmDuration, speed } from '../src/timeline.js'

const rate = 48000
const frames = Math.round((filmDuration * rate) / 1000)
const left = new Float64Array(frames)
const right = new Float64Array(frames)
const tau = 2 * Math.PI
const { sin, exp, min, max } = Math

function hz(note) {
  const semitone = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[note[0]]
  return 440 * 2 ** ((12 * (Number(note[1]) - 4) + semitone - 9) / 12)
}

// Only cue positions use the story clock. Resonances ring in real seconds.
function play(beat, seconds, level, pan, tone) {
  const start = Math.round((beat * rate) / speed)
  const length = min(frames - start, Math.round(seconds * rate))
  const l = level * Math.sqrt(1 - pan)
  const r = level * Math.sqrt(1 + pan)
  for (let i = 0; i < length; i++) {
    const sample = tone(i / rate) * min(1, i / 32, (length - i) / 128)
    left[start + i] += l * sample
    right[start + i] += r * sample
  }
}

// Decay times give the time to a tenth of the initial amplitude.
function pluck(beat, note, level, decay = 0.9) {
  const f = hz(note)
  const pan = 0.16 * Math.sin(Math.log2(f / 440) * 2)
  play(beat, decay * 3, level, pan, (t) => {
    const phase = tau * f * t
    const ring = exp((-Math.LN10 * t) / decay)
    const click = 0.16 * max(0, 1 - t / 0.005) * sin(tau * 2900 * t)
    return ring * (sin(phase) + ring * (0.21 * sin(2 * phase) + 0.09 * sin(3.01 * phase))) + click
  })
}
function bass(beat, note, level) {
  const f = hz(note)
  play(beat, 1.5, level, 0, (t) => {
    const phase = tau * f * t
    const rolloff = exp(-t)
    const tone =
      sin(phase) +
      0.5 * rolloff * sin(2 * phase) +
      0.35 * rolloff ** 2 * sin(3 * phase) +
      0.2 * rolloff ** 3 * sin(4 * phase)
    return 0.87 * min(1, t / 0.009) * exp((-Math.LN10 * t) / 0.5) * tone
  })
}
function bell(beat, note, level) {
  const f = hz(note)
  play(beat, 3.6, level, 0.21, (t) => {
    const phase = tau * f * t
    const ring = exp((-Math.LN10 * t) / 1.2)
    return 0.56 * ring * (sin(phase) + ring * (0.36 * sin(2.01 * phase) + 0.2 * sin(3.9 * phase)))
  })
}
function block(beat, pitch, level) {
  const f = pitch === 'lo' ? 550 : 920
  play(beat, 0.04, level, pitch === 'lo' ? -0.22 : 0.22, (t) => {
    const phase = tau * f * t
    return 0.67 * exp(-100 * t) * (sin(phase) + 0.48 * sin(1.63 * phase) + 0.18 * sin(3.47 * phase))
  })
}
function sweep(t, length, start, end) {
  const u = t / length
  return u >= 1 ? 0 : (1 - u) ** 2 * sin(tau * t * (start + ((end - start) * u) / 2))
}
function thump(beat, level, deep = false) {
  const length = deep ? 0.26 : 0.12
  const start = deep ? 76 : 90
  const end = deep ? 38 : 50
  play(beat, length, level, 0, (t) => {
    const knock = deep ? sweep(t, 0.14, 240, 120) : sweep(t, 0.07, 320, 180)
    return 0.94 * (sweep(t, length, start, end) + 0.6 * knock)
  })
}
function run(start, step, notes, playNote) {
  notes.split(' ').forEach((note, i) => playNote(start + step * i, note, i))
}

// Workshop
bell(1.45, 'G6', 0.25)
run(1.5, 1.3 / 14, 'C4 D4 E4 G4 A4 C5 D5 E5 G5 A5 C6 D6 E6 G6 A6', (b, n) => pluck(b, n, 0.25, 0.15))
for (const [b, n] of [
  [3.5, 'C4'],
  [5.3, 'E4'],
  [7.3, 'G4'],
  [9.3, 'C5'],
]) {
  block(b, 'lo', 0.5)
  pluck(b, n, b === 9.3 ? 0.55 : 0.5)
}
bass(3.5, 'C2', 0.5)
bass(7.3, 'G2', 0.4)
bass(9.3, 'C2', 0.5)
block(10.6, 'hi', 0.4)
pluck(10.6, 'E5', 0.35)
run(11.4, 0.15, 'C5 E5 G5', (b, n) => pluck(b, n, 0.4))
bell(13, 'E6', 0.3)
thump(13.25, 0.6)
bell(14.4, 'C7', 0.3)
bell(14.5, 'G6', 0.25)
pluck(15, 'G4', 0.4)
pluck(15.5, 'A4', 0.4)

// Flock
bass(16, 'C2', 0.5)
bass(18, 'F2', 0.5)
bass(20, 'G2', 0.5)
bass(21, 'G2', 0.4)
run(16.6, 0.6, 'C5 D5 E5 G5 A5 C6 D6', (b, n, i) => {
  pluck(b, n, [0.45, 0.5, 0.5, 0.55, 0.55, 0.6, 0.6][i])
  thump(b + 0.34, 0.25 + (0.25 * i) / 6)
})
bell(20.2, 'D7', 0.25)
pluck(21.5, 'G4', 0.35)

// Earth
play(22.3, 2.7 / speed, 0.5, 0, (t) => {
  const age = t * speed
  const swell = min(age / 1.7, 2.7 - age)
  const phase = tau * 65 * t
  const tone = sin(phase) + 0.4 * sin(2 * phase) + 0.25 * sin(3 * phase) + 0.2 * sin(4 * phase)
  return tone * swell * (1 + 0.3 * sin(tau * 7 * t))
})
thump(24, 0.8, true)
bass(24, 'C2', 0.6)
pluck(24, 'C4', 0.4)
for (let i = 0; i < 12; i++) block(24.25 + (0.63 * i) / 11, 'lo', 0.25)
pluck(25, 'E4', 0.3)
pluck(25.5, 'G4', 0.3)

// Grass
bass(26, 'C2', 0.45)
bass(28, 'F2', 0.45)
run(26.5, 0.25, 'C4 E4 G4 C5 E5 G5 C6 E6', (b, n, i) => pluck(b, n, 0.3 + (0.15 * i) / 7))
run(28.85, 0.12, 'G5 A5 C6 D6 E6', (b, n) => {
  block(b, 'hi', 0.4)
  pluck(b, n, 0.3)
})
pluck(29.5, 'G4', 0.4)
pluck(29.75, 'A4', 0.4)

// Sunrise
pluck(30, 'E5', 0.5)
bass(30, 'C2', 0.5)
pluck(31, 'G5', 0.5)
bell(31.5, 'G6', 0.2)
pluck(32, 'A5', 0.55)
bass(32, 'F2', 0.5)
pluck(33, 'G5', 0.5)
pluck(33.5, 'E5', 0.45)

// Noon
run(34, 0.5, 'C5 E5 G5 A5 G5 E5 C6 A5 G5 E5', (b, n, i) => {
  pluck(b, n, [0.6, 0.55, 0.6, 0.55, 0.6, 0.55, 0.7, 0.55, 0.6, 0.5][i])
  if (i % 2) block(b, 'hi', 0.15)
  else if (i > 0) block(b, 'lo', 0.2)
})
run(34, 1, 'C2 G2 A2 F2 G2', (b, n, i) => bass(b, n, [0.55, 0.5, 0.5, 0.55, 0.5][i]))
bell(37, 'C7', 0.3)
thump(37.33, 0.6)

// Moon
pluck(39, 'A5', 0.5)
pluck(39, 'F4', 0.3)
bass(39, 'F2', 0.5)
pluck(40, 'G5', 0.45)
pluck(41, 'E5', 0.45)
pluck(41, 'C4', 0.3)
bass(41, 'C2', 0.45)
pluck(42, 'D5', 0.4)
bass(42, 'G2', 0.4)
pluck(43, 'C5', 0.4)
pluck(43, 'E4', 0.25)
bell(40.6, 'E7', 0.15)
bell(41.4, 'G6', 0.15)
bell(42.3, 'C7', 0.15)
bell(43.2, 'A6', 0.12)

// Night. A 0.06 beat roll spaces the notes 40 ms apart at 90 bpm.
run(44, 0.06, 'C4 E4 G4 C5', (b, n) => pluck(b, n, 0.45))
bass(44, 'C2', 0.5)
bell(45, 'C6', 0.2)

// Four short, diffused reflections with decaying feedback.
function master(channel, delays) {
  const room = new Float64Array(frames)
  for (const delay of delays) {
    const line = new Float64Array(delay)
    let reflected = 0
    for (let i = 0; i < frames; i++) {
      const slot = i % delay
      reflected = 0.62 * line[slot] + 0.38 * reflected
      room[i] += 0.25 * reflected
      line[slot] = 0.65 * channel[i] + 0.35 * reflected
    }
  }
  const gain = 0.75
  const pole = exp((-tau * 20) / rate)
  let low = 0
  const fadeEnd = min(frames - 1, Math.round((duration * rate) / speed))
  for (let i = 0; i < frames; i++) {
    const fade = max(0, min(1, (fadeEnd - i) / (0.4 * rate)))
    const mix = 0.84 * channel[i] + 0.16 * room[i]
    low += (1 - pole) * (mix - low)
    channel[i] = 0.86 * Math.tanh(gain * (mix - low)) * fade
  }
}
master(left, [1061, 1451, 1999, 2539])
master(right, [1151, 1613, 1867, 2683])

const wav = Buffer.alloc(44 + frames * 4)
wav.write('RIFF', 0)
wav.writeUInt32LE(wav.length - 8, 4)
wav.write('WAVEfmt ', 8)
wav.writeUInt32LE(16, 16)
wav.writeUInt16LE(1, 20)
wav.writeUInt16LE(2, 22)
wav.writeUInt32LE(rate, 24)
wav.writeUInt32LE(rate * 4, 28)
wav.writeUInt16LE(4, 32)
wav.writeUInt16LE(16, 34)
wav.write('data', 36)
wav.writeUInt32LE(frames * 4, 40)
for (let i = 0; i < frames; i++) {
  wav.writeInt16LE(Math.round(left[i] * 32767), 44 + i * 4)
  wav.writeInt16LE(Math.round(right[i] * 32767), 46 + i * 4)
}
const output = process.argv[2] ?? '.scratch/bgm.wav'
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, wav)
console.log('Wrote', output)
