import { round, advance, move, duration } from './rules'
import settings from './settings.json'
import replacement from './player.json'
import { drawWorld, drawRabbit } from './art'

export type Player = { url: string; kind: 'image' | 'glb' } | null
const asset = replacement as Player
const get = (id: string) => document.getElementById(id)!
const root = get('game')
const canvas = get('world') as HTMLCanvasElement
const actors = get('actors') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
const start = get('start') as HTMLButtonElement
const timer = get('timer')
const bar = document.querySelector('progress')!
let g = round(0)
let phase = 'ready'
let last = performance.now(),
  time = 0
let height = 800
let draw: () => void
let pointer: number | null = null

function change(next: string) {
  root.dataset.phase = phase = next
  pointer = null
  last = performance.now()
  if (phase === 'playing') return
  const escaped = phase === 'won'
  get('title').textContent = phase === 'paused' ? 'PAUSED' : escaped ? 'SAFE!' : 'GULP!'
  get('message').textContent =
    phase === 'paused'
      ? 'Ready to run?'
      : escaped
        ? 'You dodged all ' + g.score + ' strikes!'
        : 'Caught after ' + g.time.toFixed(1) + ' seconds'
  get('retry').textContent = escaped ? 'Play again' : 'Try again'
}

function begin() {
  g = round(Math.random() * 2 ** 32)
  time = 0
  change('playing')
  render()
}
start.addEventListener('click', begin)
get('retry').addEventListener('click', begin)
get('resume').addEventListener('click', () => change('playing'))
function pause() {
  if (phase === 'playing') change('paused')
}
get('pause').addEventListener('click', pause)
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
function steer(e: PointerEvent) {
  const box = root.getBoundingClientRect()
  move(g, (e.clientX - box.left) / box.width)
}
root.addEventListener('pointerdown', (e) => {
  if (phase !== 'playing' || (e.target as Element).closest('button') || !e.isPrimary) return
  root.setPointerCapture((pointer = e.pointerId))
  steer(e)
})
root.addEventListener('pointermove', (e) => {
  if (e.pointerId === pointer) steer(e)
})
root.addEventListener('lostpointercapture', (e) => {
  if (e.pointerId === pointer) pointer = null
})

// Only write changed values. The progress bar still advances smoothly while playing.
let lastX: number, lastTarget: number | null, lastScore: number, lastSecond: number, lastTime: number
function render() {
  const target = phase === 'playing' ? g.target : null
  if (lastX !== g.x) root.dataset.x = String((lastX = g.x))
  if (lastTarget !== target) {
    lastTarget = target
    root.dataset.target = target === null ? '' : String(target)
  }
  if (lastScore !== g.score) root.dataset.score = String((lastScore = g.score))
  if (lastTime !== g.time) {
    lastTime = g.time
    const remaining = duration - g.time
    const second = Math.ceil(remaining)
    if (lastSecond !== second) timer.textContent = (lastSecond = second) + 's'
    bar.value = remaining
  }
  drawWorld(ctx, height, time, g, settings.mode === '2d')
  draw()
}
function tick(now: number) {
  const dt = Math.max(0, (now - last) / 1000)
  last = now
  if (phase === 'ready' || phase === 'playing') {
    time += dt
    if (phase === 'playing') {
      advance(g, dt)
      if (g.phase !== 'playing') change(g.phase)
    }
    render()
  }
  requestAnimationFrame(tick)
}
async function setup() {
  let resize: ((width: number, height: number, h: number, ratio: number) => void) | undefined
  if (settings.mode === '3d') {
    const scene = await (await import('./scene')).createScene(actors, asset)
    resize = scene.resize
    draw = () => scene.draw(height, time, g)
  } else {
    const img = new Image()
    if (asset) {
      img.src = asset.url
      await img.decode()
    }
    draw = () => drawRabbit(ctx, height, time, g, asset ? img : null)
  }
  let width = 0,
    pixels = 0,
    ratio = 0
  function layout() {
    const w = root.clientWidth,
      h = root.clientHeight,
      dpr = Math.min(devicePixelRatio, 2)
    if (!w || !h || (w === width && h === pixels && dpr === ratio)) return
    width = w
    pixels = h
    ratio = dpr
    height = (400 * h) / w
    canvas.width = Math.ceil(w * dpr)
    canvas.height = Math.ceil(h * dpr)
    ctx.setTransform(canvas.width / 400, 0, 0, canvas.height / height, 0, 0)
    resize?.(w, h, height, dpr)
    render()
  }
  new ResizeObserver(layout).observe(root)
  layout()
  root.dataset.loaded = 'true'
  start.disabled = false
  start.textContent = 'Run!'
  requestAnimationFrame(tick)
}
setup().catch((error) => {
  root.dataset.loaded = 'error'
  get('error').hidden = false
  get('error').textContent = 'Unable to load the game. ' + error.message
  console.error(error)
})
