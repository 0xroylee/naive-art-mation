import { bedLevel, type TempoMap } from './tempo'
import { bandSamples, groove, selectedBand } from './groove'
import { renderSection } from './stretch'
import { gain, type Layer, layer } from './mix'
import { level } from './radio'
import type { Pack } from './songpack'
import { rate, type Voice, voices } from './voices'

function audioAt(context: AudioContext, stamp: number) {
  const ts = context.getOutputTimestamp?.()
  const now = performance.now()
  if (ts?.contextTime && ts.performanceTime && Math.abs(now - ts.performanceTime) < 250) {
    return ts.contextTime + (stamp - ts.performanceTime) / 1000
  }
  return context.currentTime - (context.outputLatency || context.baseLatency || 0) + (stamp - now) / 1000
}

// One transport per run. The caller owns context.resume() and context.close().
export function sequencer(context: AudioContext, { song, track, clip }: Pack, tempo?: TempoMap) {
  const output = context.createGain()
  output.connect(context.destination)
  function channel(volume: number) {
    const node = context.createGain()
    node.gain.value = volume
    node.connect(output)
    return node
  }
  const band = { khartal: channel(0), dholak: channel(0) }
  const radio = [channel(track.levels[0][0]), channel(0)]
  function buffer(...channels: (Float32Array | Float64Array)[]) {
    const b = context.createBuffer(channels.length, channels[0].length, rate)
    channels.forEach((samples, i) => b.getChannelData(i).set(samples))
    return b
  }
  const base = tempo || clip ? [] : [buffer(track.narrow), buffer(track.left, track.right)]
  const channels = clip ? Array.from({ length: clip.numberOfChannels }, (_, i) => clip.getChannelData(i)) : []
  const style = selectedBand()
  const drums = voices()
  const ensemble = new Map(Object.entries(bandSamples(drums)).map(([id, data]) => [id, buffer(data)]))
  const samples = new Map(Object.entries(drums).map(([id, data]) => [id, buffer(data)]))
  const active = new Set<AudioBufferSourceNode>()
  let origin = 0,
    last = 0,
    cursor = 0,
    running = false,
    used = false
  let timer: ReturnType<typeof setInterval> | undefined
  const stats = { expected: song.strokes.length, late: 0, leads: [] as number[] }

  function play(
    data: AudioBuffer,
    destination: GainNode,
    volume: number,
    when?: number,
    measure = false,
    loop = false,
  ) {
    const source = context.createBufferSource()
    source.buffer = data
    source.loop = loop
    const amp = context.createGain()
    amp.gain.value = volume
    source.connect(amp).connect(destination)
    active.add(source)
    source.addEventListener(
      'ended',
      () => {
        active.delete(source)
        source.disconnect()
        amp.disconnect()
      },
      { once: true },
    )
    const now = context.currentTime
    if (measure && when !== undefined) {
      const lead = (when - now) * 1000
      if (stats.leads.length < 512) stats.leads.push(lead)
      if (lead <= 0) stats.late++
    }
    source.start(Math.max(when ?? now, now))
  }
  function pump() {
    if (!running) return
    if (tempo) {
      while (true) {
        const section = tempo.section(cursor)
        const when = origin + section.frame / rate
        if (when > context.currentTime + 0.27) return
        if (clip) {
          const parts = renderSection(channels, tempo, section)
          play(buffer(...parts), output, bedLevel, when, true)
        }
        for (const { sound, offset, volume } of groove(section, tempo.count, style)) {
          play(ensemble.get(sound)!, output, volume, origin + (section.frame + offset) / rate, true)
        }
        cursor++
      }
    }
    while (true) {
      const { ms, voice } = song.strokes[cursor % song.strokes.length]
      const when = origin + (ms + Math.floor(cursor / song.strokes.length) * song.durationMs) / 1000
      if (when > context.currentTime + 0.15) return
      const bus = layer(voice)
      play(samples.get(voice)!, bus ? band[bus] : output, gain[voice], when, true)
      cursor++
    }
  }
  function start() {
    if (used) throw Error('Create a new sequencer to replay')
    used = running = true
    origin = context.currentTime + 0.15
    if (clip && !tempo) {
      play(clip, output, bedLevel, origin, false, true)
      return
    }
    base.forEach((data, i) => play(data, radio[i], 1, origin, false, true))
    timer = setInterval(pump, 20)
    pump()
  }
  function eventMs(stamp: number) {
    return (audioAt(context, stamp) - origin) * 1000
  }
  function songMs() {
    if (running) last = Math.max(last, eventMs(performance.now()))
    return last
  }
  function boundary(ms: number) {
    // An input can arrive after its intended boundary (a delayed chord or frame).
    // Choose the first matra still available to the renderer.
    const now = context.currentTime
    const time = Math.max(ms, (now - origin) * 1000)
    return Math.max(now, origin + Math.ceil(time / 300) * 0.3)
  }
  function setLayer(id: Layer, on: boolean, ms = songMs()) {
    band[id].gain.setValueAtTime(on ? 1 : 0, boundary(ms))
  }
  function setRiders(riders: number, ms = songMs()) {
    if (tempo || clip) return
    const at = boundary(ms)
    track.levels[level(riders)].forEach((v, i) => radio[i].gain.setValueAtTime(v, at))
    setLayer('khartal', riders >= 3, ms)
    setLayer('dholak', riders >= 8, ms)
  }
  // Hits depend on input. Never put them in the lookahead queue.
  function strike(voice: Voice, scale = 1) {
    if (running) play(samples.get(voice)!, output, gain[voice] * scale)
  }
  function stop() {
    songMs()
    running = false
    clearInterval(timer)
    for (const source of active) source.stop()
    active.clear()
    output.disconnect()
    used = true
  }
  return { start, stop, dispose: stop, songMs, eventMs, setRiders, setLayer, strike, stats }
}
