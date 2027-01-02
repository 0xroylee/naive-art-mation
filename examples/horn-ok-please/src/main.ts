import { story, projection } from './story'
import { village } from './world/village'
import { scorecard } from './scorecard'
import { repairScene } from './repair'
import { feedback } from './music/mix'
import { skid } from './world/skid'
import { pace, initial } from './pace'
import { burst } from './sparks'
import { cabinSize } from './cast/seats'
import * as T from 'three'
import { WebGLRenderer } from 'three'
import { gameParts } from './models'
import { loadRiders } from './cast/riders'
import { hud, type Phase } from './hud'
import { listen } from './input'
import { sequencer } from './music/sequencer'
import { loadSong } from './music/songpack'
import { route, type State } from './rules'
import { capacity, createWorld, type Cue, passenger, preview } from './world'
import './style.css'

let liftCamera = 0
function installDrivingPoses() {
  window.lens = (c, bend) => {
    c.fov = (c.aspect >= 0.51 ? 76 : 72) + Math.abs(lean) * 11
    c.position.set(0.28 + steerX * 0.63 - Math.sin(lean) * 1.46, 7.32 + liftCamera, 8.68)
    c.rotation.order = 'YXZ'
    c.rotation.set(-0.498 - liftCamera * 0.068, 0.046, -bend * 0.026)
    c.updateProjectionMatrix()
  }
  window.block = (m, i, beat, index) => {
    const p = m.position,
      side = Math.sign(p.x),
      row = Math.round((3.435 - p.z) * 2)
    const hero = i === 7
    const yaw = hero ? -0.27 : -side * (Math.abs(p.x) > 0.7 ? 0.95 : 0.38) + 0.38 * Math.sin(4 * i)
    const size = hero ? 1.2 : 0.971 + 0.075 * Math.cos(i * 3.86) - 0.042 * row
    p.x = hero
      ? 0.07
      : i === 3
        ? 0.86
        : i === 0
          ? -0.55
          : i === 2
            ? -1.08
            : p.x * 0.92 + 0.086 * Math.cos(i * 2.7)
    p.z = hero
      ? 3.3
      : i === 3
        ? 3.24
        : i === 0
          ? 3.13
          : i === 2
            ? 3.14
            : p.z + 0.064 * Math.sin(3.9 * i) - 0.076 + 0.016 * row
    m.scale.setScalar(size)
    m.rotation.y = yaw
    const torso = m.getObjectByName('torso')!,
      head = m.getObjectByName('head')!
    torso.rotation.x += hero ? -0.13 : 0.12 * Math.sin(4.32 * i) + 0.09
    torso.rotation.z += hero ? 0.094 : 0.18 * Math.cos(row * 0.86 + side * 0.6) + 0.09 * Math.sin(i)
    head.rotation.y += hero ? -0.08 : -yaw * 0.38 + 0.25 * Math.sin(i * 2)
    head.rotation.z += 0.11 * Math.cos(i)
    head.rotation.x -= hero ? 0.27 : 0.2
    wind(m, i, row, torso, head)
    if (index >= shakyFrom) {
      const wobble = Math.sin(beat * Math.PI * 1.32 + i * 0.65)
      torso.rotation.z += 0.52 * wobble
      head.rotation.z -= 0.23 * wobble
      m.position.y += 0.095 * Math.abs(wobble)
      for (const name of ['shoulderL', 'shoulderR']) {
        const arm = m.getObjectByName(name)!
        arm.rotation.z = (name.endsWith('L') ? 1 : -1) * (2.25 + 0.46 * wobble)
      }
    }
    const cheer = driveTime - cheerAt - (5 - row) * 38
    if (cheer > 0 && cheer < 440) {
      const lift = Math.sin((cheer * Math.PI) / 440)
      m.position.y += 0.24 * lift
      if (!hero && i !== 2) {
        m.getObjectByName('shoulderL')!.rotation.z += 1.85 * lift
        m.getObjectByName('shoulderR')!.rotation.z -= 1.85 * lift
      }
    }
    if (i !== 2 && !hero) {
      const arm = m.getObjectByName('shoulder' + (side > 0 ? 'L' : 'R'))!
      arm.rotation.x += 0.42 * Math.cos(i * 3.3)
      arm.rotation.z += side * (i % 3 === 0 ? 0.75 : 0.13)
    }
  }
}
function sunlight(scene: T.Scene, bus: T.Object3D, renderer: T.WebGLRenderer) {
  if (!renderer.shadowMap.enabled) {
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    const key = scene.children[0].children[1] as T.DirectionalLight
    key.castShadow = true
    key.position.set(-5, 8, 6)
    key.target.position.set(0, 1.3, 2)
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.25, far: 20 })
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.bias = -0.00017
    key.shadow.normalBias = 0.006
    key.shadow.radius = 3
    ;(scene.children[0].children[0] as T.Light).intensity = 1.49
    ;(scene.children[0].children[3] as T.Light).intensity = 1.25
    bus.traverse((n) => {
      if (n instanceof T.Mesh && n.name !== 'windows') n.castShadow = n.receiveShadow = true
    })
    scene.children
      .filter((n) => n instanceof T.Mesh && !(n instanceof T.InstancedMesh))
      .forEach((n) => (n.receiveShadow = true))
  }
}

let shakyFrom = Infinity,
  cheerAt = -9999
let demo = false,
  cursor = 0,
  moves: { ms: number; dir: number; from: number }[] = [],
  driveTime = 0,
  steerX = 0,
  lean = 0,
  hop = 0,
  angle = 0,
  pitch = 0
const inverse = new T.Matrix4()
const pulse = (ms: number, d: number) => Math.exp(-((ms / d) ** 2))
function steer(lane: Cue['lane'], ms: number) {
  const dir = lane === 'left' ? -1 : lane === 'right' ? 1 : 0
  const prev = moves.at(-1)
  if (prev && ms - prev.ms < 75) return
  moves.push({ ms, dir, from: steerX })
  if (moves.length > 16) moves.shift()
}
function sway(i: number, row: number) {
  let result = 0
  for (const { ms, dir } of moves) {
    const t = driveTime - ms - (5 - row) * 56 - 12 * Math.cos(i * 5)
    if (t >= 0) result += dir * (pulse(t - 135, 116) - 0.44 * pulse(t - 405, 161)) * Math.min(1, t / 80)
  }
  return T.MathUtils.clamp(result + sustain * (0.34 + 0.22 * Math.sin(driveTime * 0.014 + row * 0.55)), -1, 1)
}
function wind(m: T.Object3D, i: number, row: number, torso: T.Object3D, head: T.Object3D) {
  const a = sway(i, row)
  const lift = pulse(bumpDistance - 1.1 - (5 - row) * 0.56, 1.42)
  torso.rotation.z += a * (i === 7 ? 0.49 : 0.43)
  head.rotation.z += 0.13 * a
  head.rotation.x += lift * 0.28
  m.position.y += lift * (i === 7 ? 0.17 : 0.115)
  if (i === 7) head.rotation.y -= a * 0.31
}
function stayOnRoad(m: T.Object3D) {
  m.applyMatrix4(inverse)
}
let bumpDistance = 0
let sustain = 0,
  honking = 0,
  previousFrame = 0
function suspension(ms: number, held: Cue['lane'] | undefined, v: State['last'], beatMs: number) {
  // In Watch mode, bridge the simulated gestures through the next beat. A held button
  // keeps moving the coach, but the judge only sees fresh presses.
  const linked =
    demo && v?.chain && v.grade !== 'miss' && v.chain.step < v.chain.length && ms < v.ms + 2 * beatMs + 10
  const lane = held ?? (linked ? v.lane : undefined)
  const side = lane === 'left' ? -1 : lane === 'right' ? 1 : 0
  const dt = Math.max(0, ms - previousFrame)
  previousFrame = ms
  sustain += (side - sustain) * (1 - Math.exp(-dt / (side ? 87 : 96)))
  honking += ((lane === 'horn' ? 1 : 0) - honking) * (1 - Math.exp(-dt / 80))
  if (Math.abs(sustain) < 0.001) sustain = 0
}
function drive(
  bus: T.Object3D,
  group: T.Group,
  ms: number,
  bend: number,
  riders: number,
  distance: number,
  changes: State['changes'],
) {
  bumpDistance = ((distance + 10.4) % 160) - 140
  driveTime = ms
  const recent = moves.at(-1)
  const progress = recent ? T.MathUtils.clamp((ms - recent.ms) / 295, 0, 1) : 0
  const u = 1 - (1 - progress) ** 3
  steerX = recent ? T.MathUtils.lerp(recent.from, recent.dir * 0.61, u) : 0
  angle = recent
    ? (0.092 * (recent.from - recent.dir * 0.61) - recent.dir * 0.044) * Math.sin(Math.PI * progress)
    : 0
  const front = pulse(bumpDistance, 1),
    back = pulse(bumpDistance - 2.79, 1)
  hop = (front + back) * 0.107 - 0.044 * pulse(bumpDistance - 4.5, 1)
  pitch = (front - back) * 0.069
  // A held horn nods the nose. Riders hit the deck with a brief spring.
  hop += honking * 0.14 * (1 + Math.sin((ms * Math.PI) / 150))
  pitch += honking * 0.05 * Math.cos((ms * Math.PI) / 150)
  for (const change of changes) {
    if (change.after < change.before) continue
    const landing = ms - change.ms - change.durationMs
    if (landing >= 0 && landing < 345) hop += 0.15 * Math.sin(landing * 0.022) * Math.exp(-landing / 158)
  }
  // Positive Z roll plants the left wheels and lifts the right pair.
  // Pivot about the low tyre instead of letting the chassis pass through asphalt.
  lean = bend * 0.014
  for (const move of moves) {
    const age = ms - move.ms
    if (age < 0 || age > 800 || !move.dir) continue
    const lift = age < 185 ? T.MathUtils.smoothstep(age, 0, 185) : 1 - T.MathUtils.smoothstep(age, 185, 485)
    const rebound = age < 485 ? 0 : Math.sin(((age - 485) / 315) * Math.PI) * 0.14
    lean -=
      move.dir *
      (0.305 + 0.008 * Math.min(24, riders) + 0.035 * Math.tanh(Math.max(0, riders - 24) / 22)) *
      (lift - rebound)
  }
  const rock = Math.sin((ms * Math.PI) / 200)
  const target = -sustain * (0.315 + 0.068 * rock + 0.024 * Math.cos(ms * 0.031))
  if (Math.abs(sustain) > 0.04) {
    if (target * lean < 0) lean += target
    else if (Math.abs(target) > Math.abs(lean)) lean = target + bend * 0.014
  }
  angle += sustain * 0.036 * Math.cos((ms * Math.PI) / 200)
  lean = T.MathUtils.clamp(lean, -0.53, 0.53)
  const contact = 1.405 * Math.abs(Math.sin(lean)) + 0.41 * (1 - Math.cos(lean))
  for (const n of [bus, group]) {
    n.rotation.order = 'YXZ'
    n.rotation.set(pitch, angle, lean)
    n.position.set(steerX - Math.sin(angle) * 2, contact + hop + 2 * Math.sin(pitch), 2 - Math.cos(angle) * 2)
  }
  group.updateMatrix()
  inverse.copy(group.matrix).invert()
}

const root = document.querySelector<HTMLElement>('#story')!
const view = hud(root)
const query = new URLSearchParams(location.search)
// A positive offset compensates for late taps. Keep the visual clock unchanged.
const adjustment = Number(query.get('offset'))
const offset = Number.isFinite(adjustment) ? adjustment : 0
const mode = query.get('naiveit')

async function main() {
  window.busInverse = inverse
  window.stayOnRoad = stayOnRoad
  installDrivingPoses()
  const renderer = new WebGLRenderer({ antialias: true })
  root.prepend(renderer.domElement)
  const parts = gameParts()
  const [world, cast, pack] = await Promise.all([
    createWorld(parts.load),
    loadRiders(parts.load, query.has('ordinary')),
    loadSong(),
  ]).finally(parts.dispose)
  const { scene, camera, bus } = world
  cast.initUpper(world.packed as T.Mesh[])
  scene.add(cast.group)
  const dust = skid(scene, bus)
  window.coach = bus
  const sparks = burst(scene, camera)
  let workshop: ReturnType<typeof repairScene> | undefined
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let repairStart = 0
  function repairFrame(time: number) {
    if (!workshop || phase !== 'result') return
    workshop.pose(reduced.matches ? 0.41 : (time - repairStart) / 1000)
    renderer.render(scene, workshop.camera)
    if (!reduced.matches) frame = requestAnimationFrame(repairFrame)
  }
  const { song } = pack
  const sourceBeat = song.matras[1] - song.matras[0]
  let phase: Phase = 'start',
    run = route(song),
    now = 0
  // Cap high-DPI work on very full roofs to the measured 1440 × 900 budget.
  // Keep at least one pixel per CSS pixel and leave small canvases and exports alone.
  let normalRatio = 1
  let packedRatio = 1
  function draw(screen: Phase, state: State, ms: number, inspect = false) {
    const packed = screen === 'playing' && state.riders > 2048 && mode !== 'film' && mode !== 'critique'
    const ratio = packed ? packedRatio : normalRatio
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    const arriving = phase !== screen
    phase = screen
    now = ms
    const playback = run.tempo?.at(state.overAt ?? ms) ?? { speed: 1, sourceMs: ms }
    const beatMs = sourceBeat / playback.speed
    const beat = (playback.sourceMs - song.matras[0]) / sourceBeat
    const cues: Cue[] = []
    if (phase === 'playing')
      for (let i = state.notes; cues.length < capacity; i++) {
        const { lane, ms: target, chain } = run.noteAt(i)
        if (target - ms > preview * beatMs) break
        cues.push({ lane, chain, msAhead: target - ms, animal: i % 2 ? 'goat' : 'cow' })
      }
    const { distance, speed } = pace(state.overAt ?? ms, state.changes.at(-1))
    const travel = distance / 3.6
    const held = phase === 'playing' && !demo ? controls.held() : undefined
    suspension(ms, held, phase === 'playing' ? state.last : undefined, beatMs)
    // A wrong press can interrupt a late jump before it reaches the rack.
    const effects = state.changes.filter((c, i, history) => {
      const next = history[i + 1]
      return c.after < c.before || !next || next.after >= c.after || next.ms >= c.ms + c.durationMs
    })
    drive(bus, cast.group, ms, -Math.sin((travel * Math.PI) / 16), state.riders, distance, effects)
    bus.updateMatrix()
    dust(ms, lean)
    const last = state.changes.at(-1)
    const population = last
      ? T.MathUtils.lerp(last.before, last.after, T.MathUtils.smoothstep(ms - last.ms, 0, 340))
      : state.riders
    liftCamera = 1.25 * T.MathUtils.smoothstep(population, 20, 55)
    const path = world.update(innerWidth, innerHeight, travel, cues, beatMs, speed)
    const v = state.last
    world.honk(path, ms, v)
    const waiting = cues.flatMap((cue, i) => {
      const lane = cue.lane === 'horn' ? 'left' : cue.lane
      return [{ lane, index: cabinSize + state.riders + i, position: passenger(path, { ...cue, lane }) }]
    })
    shakyFrom = state.loose ? cabinSize + state.riders - state.loose : Infinity
    cheerAt = v?.grade === 'excellent' && (state.saved > 0 || state.streak % 5 === 0) ? v.atMs : -9999
    // The cabin is permanent scenery. Only roof slots participate in play.
    const changes = state.changes.map((c) => ({
      ...c,
      before: cabinSize + c.before,
      after: cabinSize + c.after,
    }))
    if (inspect) cast.group.updateMatrixWorld()
    const bounds = inspect && screen !== 'result' ? projection(camera, cast.group.matrixWorld) : undefined
    cast.seek(
      { ms, loose: state.loose, matra: beat, riders: cabinSize + state.riders, changes, waiting },
      bounds?.measure,
    )
    const kmh = state.overAt === null ? Math.round(speed * 3.6) : 0
    view.draw(phase, state, ms, distance, kmh, demo, cues[0], held, run.holding(), playback.speed)
    sparks.draw(ms, effects, bus.matrix, cast.falling)
    sunlight(scene, bus, renderer)
    village(scene, path, bumpDistance)
    if (screen === 'result') {
      if (!workshop) workshop = repairScene(bus, cast.driver())
      for (const n of [bus, cast.group]) {
        n.position.set(0, 0, 0)
        n.rotation.set(0, 0, 0)
        n.updateMatrixWorld(true)
      }
      dust(ms, 0)
      const framing = workshop.frame(innerWidth, innerHeight)
      workshop.pose(0.41)
      renderer.render(scene, workshop.camera)
      // This camera crops the bus deliberately. The mechanic is the subject.
      if (inspect) {
        const repair = projection(workshop.camera, bus.matrixWorld)
        repair.measure(workshop.driver, 'driver')
        return repair.targets
      }
      if (arriving)
        view.picture(
          scorecard(renderer.domElement, framing, [
            state.peak.toLocaleString('en-US'),
            state.longest.toLocaleString('en-US'),
            Math.floor(distance).toLocaleString('en-US') + ' m',
          ]),
        )
    } else {
      workshop?.hide()
      renderer.render(scene, camera)
    }
    if (manual || query.has('stats'))
      Object.assign(window, {
        ride: {
          ms,
          tempo: playback.speed,
          sourceMs: playback.sourceMs,
          beatMs,
          loopMs: song.durationMs,
          kmh,
          distance,
          riders: state.riders,
          peak: state.peak,
          streak: state.streak,
          longest: state.longest,
          loose: state.loose,
          phase,
          holding: run.holding(),
          held,
          sustain,
          honking,
          grade: v?.grade,
          lean,
          angle,
          steerX,
          hop,
          hits: state.hits,
          notes: state.notes,
          counts: { ...cast.counts },
          next: run.noteAt(state.notes),
          overAt: state.overAt,
        },
      })
    if (bounds) {
      bounds.measure(bus, 'bus')
      if (screen === 'start') return bounds.targets
      for (const group of scene.children) {
        if (!group.children.some((n) => n instanceof T.Mesh && n.geometry instanceof T.RingGeometry)) continue
        for (const slot of group.children) if (slot.visible) bounds.measure(slot, 'target')
      }
    }
    return bounds?.targets ?? []
  }
  function resize() {
    // Leave space for the far cues below the counters and the tilted rear
    // bumper above the judgement banner, especially on short phones.
    camera.zoom = innerWidth > innerHeight ? 0.95 : Math.min(0.815, (innerWidth / innerHeight) * 1.72)
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      0,
      innerWidth > innerHeight ? 0 : innerWidth / innerHeight >= 0.51 ? innerHeight * 0.042 : 0,
      innerWidth,
      innerHeight,
    )
    normalRatio = Math.min(devicePixelRatio, 1.6)
    packedRatio = Math.min(normalRatio, Math.max(1, Math.sqrt((1440 * 900) / (innerWidth * innerHeight))))
    renderer.setSize(innerWidth, innerHeight, false)
    draw(phase, run.state, now)
  }
  window.addEventListener('resize', resize)
  let music: ReturnType<typeof sequencer> | undefined
  let context: AudioContext | undefined
  let frame = 0,
    silentStart = 0
  const manual = mode === 'playtest'
  function stop() {
    cancelWarmup?.()
    cancelWarmup = undefined
    cancelAnimationFrame(frame)
    music?.dispose()
    music = undefined
    void context?.close()
    context = undefined
  }
  function tick(ms: number, paint = true) {
    now = ms
    if (demo)
      while (run.noteAt(cursor).ms <= ms) {
        const note = run.noteAt(cursor++)
        run.down(note.lane, note.ms)
      }
    const state = run.advance(ms)
    const done = state.overAt !== null && ms >= state.overAt + 585
    if (done || paint) draw(done ? 'result' : state.overAt === null ? 'playing' : 'fall', state, ms)
    if (done) {
      stop()
      repairStart = performance.now()
      if (!reduced.matches) frame = requestAnimationFrame(repairFrame)
    } else if (!manual)
      frame = requestAnimationFrame(() => tick(music?.songMs() ?? performance.now() - silentStart))
  }
  if (manual)
    Object.assign(window, {
      busTest: { seek: (ms: number, paint = true) => tick(ms, paint), note: (i: number) => run.noteAt(i) },
    })
  const eventMs = (stamp: number) => music?.eventMs(stamp) ?? (manual ? now : stamp - silentStart)
  const controls = listen(
    root,
    (lane, stamp, thumb, button) => {
      if (!demo) run.down(lane, eventMs(stamp), thumb, button)
    },
    (stamp) => {
      if (!demo && phase === 'playing') run.advance(eventMs(stamp))
    },
  )
  resize()
  if (mode === 'film' || mode === 'critique') {
    const hooks = story(
      pack,
      (replay, screen, ms, inspect) => {
        run = replay
        moves = []
        steerX = 0
        for (const e of run.state.changes) steer(e.lane, e.ms)
        return draw(screen, run.state, ms, inspect)
      },
      renderer.domElement,
    )
    Object.assign(window, { naiveitStory: { ...hooks, counts: cast.counts, info: renderer.info.render } })
    return
  }
  // Prepare only while the title is idle. Starting immediately keeps the lazy path.
  let cancelWarmup: (() => void) | undefined
  function warmup() {
    cancelWarmup = undefined
    // First hit effects and the first instanced roof tier are absent from the title render.
    for (const object of [sparks.group, ...cast.prepareUpper()]) {
      void renderer.compileAsync(object, camera, scene)
    }
    workshop = repairScene(bus, cast.driver())
    workshop.frame(innerWidth, innerHeight)
    try {
      // The extra light changes the shader variants used by the entire scene.
      void renderer.compileAsync(scene, workshop.camera)
    } finally {
      workshop.hide()
    }
  }
  if (!manual) {
    if (typeof requestIdleCallback === 'function') {
      const idle = requestIdleCallback(warmup)
      cancelWarmup = () => cancelIdleCallback(idle)
    } else {
      const timer = setTimeout(warmup, 100)
      cancelWarmup = () => clearTimeout(timer)
    }
  }
  for (const action of [view.restart, view.start, view.take])
    action.addEventListener('click', () => begin(false))
  view.watch.addEventListener('click', () => begin(true))
  async function begin(auto: boolean) {
    stop()
    view.clearCard()
    controls.clear()
    sustain = honking = previousFrame = 0
    demo = auto
    cursor = 0
    moves = []
    steerX = 0
    run = route(
      song,
      (change) => {
        music?.setRiders(change.after, change.ms)
        const { voice, scale } = feedback(change, song.durationMs, !!song.wholeLoop)
        music?.strike(voice, scale)
      },
      offset,
      steer,
    )
    view.restart.disabled = view.watch.disabled = view.start.disabled = true
    view.take.hidden = true
    if (!manual) {
      try {
        context = new AudioContext()
        await context.resume()
        music = sequencer(context, pack, run.tempo)
        music.start()
        music.setRiders(initial, 0)
        if (query.has('stats')) Object.assign(window, { busStats: music.stats })
      } catch {
        stop()
      }
    }
    silentStart = performance.now()
    tick(0)
  }
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return
    stop()
    view.clearCard()
    cast.dispose()
    world.dispose()
    renderer.dispose()
  })
}
main().catch((error) => {
  root.textContent = 'The bus could not load. Reload with WebGL and WebAssembly enabled.'
  throw error
})
