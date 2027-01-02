import { DirectionalLight, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from 'three'
import { cast } from './actor.js'
import { replacePair } from './lifecycle.js'

const query = new URLSearchParams(location.search)
const mode = query.get('mode') ?? 'rig',
  path = query.get('path') ?? 'ordinary',
  model = query.get('model') ?? 'biped'
const count = Number(query.get('count') ?? 1),
  seed = Number(query.get('seed') ?? 1),
  shared = Number(query.get('shared') ?? 0),
  lodFps = Number(query.get('lodFps') ?? 0),
  lod = query.get('lod') === '1',
  reuse = query.get('reuse') === '1',
  shadows = query.get('shadows') === '1'
const phone = query.get('phone') === '1',
  freeze = query.get('freeze') === '1'
const lifecycle = mode === 'lifecycle'
if (
  !['rig', 'crowd', 'lifecycle'].includes(mode) ||
  !['biped', 'stout'].includes(model) ||
  !(path === 'ordinary' || (path === 'batch' && mode === 'crowd')) ||
  (shadows && mode !== 'crowd') ||
  !Number.isSafeInteger(count) ||
  count < 1 ||
  !Number.isSafeInteger(shared) ||
  shared < 0 ||
  !Number.isSafeInteger(seed)
)
  throw Error('Invalid benchmark parameters: ' + query)

const canvas = document.querySelector('canvas')
if (phone) canvas.style.height = 'calc(100dvh - 88px - env(safe-area-inset-bottom))'
const renderer = new WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(devicePixelRatio)
renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
renderer.setClearColor(0x8fd0ee)
const gl = renderer.getContext()
const debug = gl.getExtension('WEBGL_debug_renderer_info')
const gpu = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null
const scene = new Scene(),
  sun = new DirectionalLight(0xfff7dd, 2.2)
sun.position.set(-2, 3, 4)
scene.add(sun, new HemisphereLight(0xffffff, 0xffcf99, 1.75))
const aspect = canvas.width / canvas.height
const config = { mode, path, count, model, seed, freeze, shared, reuse, lodFps, lod, shadows }
const actors = lifecycle ? null : cast(scene, config, aspect)
const h = (actors?.height ?? Math.max(2.2, 3 / aspect)) / 2
const camera = new OrthographicCamera(-h * aspect, h * aspect, h, -h, 0.01, 20)
camera.position.z = 5
let shadowTriangles = 0
if (shadows) {
  // Enclose the full grid, including the distant LOD row, in a single shadow pass.
  const radius = Math.hypot(h * aspect, h, lodFps ? 7 : 1) + 1
  sun.position.setLength(2 * radius)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.0005
  const light = sun.shadow.camera
  Object.assign(light, { left: -radius, right: radius, bottom: -radius, top: radius, far: 4 * radius })
  light.updateProjectionMatrix()
  renderer.shadowMap.enabled = true
  // Three includes shadow work in render counters. Sample once per pass, outside per-mesh draws.
  const renderShadows = renderer.shadowMap.render.bind(renderer.shadowMap)
  renderer.shadowMap.render = (...args) => {
    const before = renderer.info.render.triangles
    renderShadows(...args)
    shadowTriangles = renderer.info.render.triangles - before
  }
}
if (lifecycle) {
  camera.position.y = 1.8
  camera.lookAt(0, 0.75, 0)
}
const blank = () => ({
  intervals: [],
  calls: 0,
  maxCalls: 0,
  triangles: 0,
  shadowTriangles: 0,
  poses: 0,
  heldPoses: 0,
  poseMs: 0,
  ikMs: 0,
})
let stats = blank(),
  poseHash = null,
  firstFrameMs = null,
  cycles = 0
function render() {
  shadowTriangles = 0
  renderer.render(scene, camera)
  firstFrameMs ??= performance.now()
  const { calls, triangles } = renderer.info.render
  if (gl.isContextLost()) throw Error('WebGL context lost')
  const visible = triangles - shadowTriangles
  if (actors && visible !== actors.triangles)
    throw Error('Incomplete cast: ' + visible + ' triangles, expected ' + actors.triangles)
  if (shadows && shadowTriangles !== actors.triangles)
    throw Error('Incomplete shadow pass: ' + shadowTriangles + ' triangles, expected ' + actors.triangles)
  if (actors) poseHash = actors.submittedPose(stats)
  stats.calls += calls
  stats.maxCalls = Math.max(stats.maxCalls, calls)
  stats.triangles += triangles
  stats.shadowTriangles += shadowTriangles
}
function sample() {
  const result = {
    ...stats,
    ...renderer.info.memory,
    programs: renderer.info.programs?.length ?? null,
    width: canvas.width,
    height: canvas.height,
    gpu,
    actors: lifecycle ? 0 : count,
    poseHash,
    firstFrameMs,
    cycles,
  }
  stats = blank()
  return result
}
function cycle() {
  if (!lifecycle || disposed) throw Error('No active lifecycle test')
  replacePair(scene, model, seed, render)
  cycles++
}
let paused = false,
  background = document.hidden,
  contextLost = false,
  expired = false,
  disposed = false,
  frame = null,
  last = null,
  elapsed = 0
const samples = [],
  toggle = document.querySelector('#toggle')
function record(event) {
  if (!phone) return
  const data = sample()
  // Chromium's approximate heap counter is neither collected nor process memory.
  const heapEstimateBytes = performance.memory?.usedJSHeapSize ?? null
  samples.push({
    event,
    at: performance.now(),
    heapEstimateBytes,
    contextLost: contextLost || gl.isContextLost(),
    ...data,
  })
  const duration = data.intervals.reduce((sum, t) => sum + t, 0)
  document.querySelector('output').value = lifecycle
    ? cycles + ' cycles'
    : duration
      ? Math.round((data.intervals.length * 1000) / duration) + ' fps'
      : event
}
function summary() {
  const intervals = samples.flatMap((s) => s.intervals).toSorted((a, b) => a - b)
  const frames = intervals.length
  const poses = samples.reduce((sum, s) => sum + s.poses, 0)
  const activeMs = intervals.reduce((sum, ms) => sum + ms, 0)
  return {
    frames,
    poses,
    activeMs,
    fps: activeMs ? (frames * 1000) / activeMs : null,
    poseFps: activeMs && !lifecycle ? (poses * 1000) / activeMs : null,
    p95Ms: intervals[Math.ceil(frames * 0.95) - 1] ?? null,
    maxMs: intervals.at(-1) ?? null,
  }
}
// Some phones suspend timers and monotonic clocks while asleep.
const limitMs = 900000
const endTime = phone ? Date.now() + limitMs - performance.now() : null
function reachedLimit() {
  return performance.now() >= limitMs || Date.now() >= endTime
}
function tick(now) {
  if (phone && reachedLimit()) return sync('time-limit')
  if (last === null) {
    last = now
    frame = requestAnimationFrame(tick)
    return
  }
  const dt = now - last
  stats.intervals.push(dt)
  elapsed += dt
  last = now
  if (lifecycle) cycle()
  else {
    actors.draw(freeze ? 0 : elapsed, freeze ? 0 : dt / 1000, stats)
    render()
  }
  frame = requestAnimationFrame(tick)
}
function sync(event) {
  if (frame !== null) cancelAnimationFrame(frame)
  frame = null
  last = null
  if (phone && !expired && (event === 'time-limit' || reachedLimit())) {
    expired = true
    toggle.disabled = true
    clearInterval(timer)
    clearTimeout(deadline)
    event = 'time-limit'
  }
  if (!disposed && !background && !contextLost && !expired && !paused && (!lifecycle || phone))
    frame = requestAnimationFrame(tick)
  toggle.textContent = expired ? '15 min limit' : paused ? 'Resume' : 'Pause'
  record(event)
}
function visibility(event) {
  const hidden = event.type === 'pagehide' || document.hidden
  if (hidden === background) return
  background = hidden
  sync(background ? 'background' : 'foreground')
}
function seek(ms) {
  paused = true
  sync('seek')
  elapsed = ms
  if (actors) actors.draw(freeze ? 0 : ms, 0, stats)
  render()
}
const controls = new AbortController()
let timer, deadline
if (phone) {
  document.querySelector('nav').hidden = false
  const options = { signal: controls.signal }
  window.addEventListener('pagehide', visibility, options)
  window.addEventListener('pageshow', visibility, options)
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      contextLost = true
      sync('context-lost')
    },
    options,
  )
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      contextLost = false
      sync('context-restored')
    },
    options,
  )
  toggle.addEventListener(
    'click',
    () => {
      paused = !paused
      sync(paused ? 'paused' : 'resumed')
    },
    { signal: controls.signal },
  )
  document.querySelector('#export').addEventListener(
    'click',
    () => {
      record('export')
      const data = {
        schema: 1,
        build: __BENCH_BUILD__,
        config,
        device: query.get('device')?.trim() || null,
        dpr: renderer.getPixelRatio(),
        summary: summary(),
        query: String(query),
        browser: navigator.userAgent,
        timeOrigin: performance.timeOrigin,
        heap: null,
        backingStorage: null,
        gpuMemory: null,
        processFootprint: null,
        samples,
      }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
      link.download = 'puppet-' + mode + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    },
    { signal: controls.signal },
  )
  timer = setInterval(() => {
    if (reachedLimit()) sync('time-limit')
    else if (!paused && !background && !contextLost) record('sample')
  }, 5000)
  deadline = setTimeout(() => sync('time-limit'), Math.max(0, limitMs - performance.now()))
}
function dispose() {
  disposed = true
  sync('disposed')
  clearInterval(timer)
  clearTimeout(deadline)
  document.removeEventListener('visibilitychange', visibility)
  controls.abort()
  actors?.dispose()
  sun.shadow.dispose()
  renderer.dispose()
}
document.addEventListener('visibilitychange', visibility)
if (actors) actors.draw(0, 0, stats)
render()
stats = blank()
sync('start')
window.bench = { sample, cycle: async () => cycle(), seek, dispose }
