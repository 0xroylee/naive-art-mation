import { earth } from './earth.js'
import { captions } from './caption.js'
import { create } from './sheep.js'
import { day } from './day.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { beats, duration, filmDuration, speed } from './timeline.js'

const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
renderer.setSize(canvas.width, canvas.height, false)
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(60, 9 / 16, 0.04, 100)
const loader = new GLTFLoader()
const assets = Object.fromEntries(
  await Promise.all(
    ['pip', 'flock', 'meadow'].map(async (name) => [
      name,
      (await loader.loadAsync('./' + name + '.glb')).scene,
    ]),
  ),
)
const caption = await captions(ctx)
const world = earth(scene, assets)
const lighting = day(scene, renderer, ctx)
const params = new URLSearchParams(location.search)
const sheep = create(scene, assets, params.get('lod') === '1' && !params.has('naiveit'))
function draw(ms, live = false) {
  const angle = T.MathUtils.degToRad(
    -30 + 47 * T.MathUtils.smoothstep(ms, beats.bones.start, beats.flock.start),
  )
  // Leave room for the accessories as they fly in from outside the silhouette.
  const distance =
    2.7 +
    1.05 *
      T.MathUtils.smoothstep(ms, 8150, beats.dress.start) *
      (1 - T.MathUtils.smoothstep(ms, beats.dress.start, 10900))
  camera.position.set(distance * Math.sin(angle), 0.95, distance * Math.cos(angle))
  const pull = 1 - (1 - T.MathUtils.clamp((ms - beats.flock.start) / 5000, 0, 1)) ** 2
  camera.position.lerp(new T.Vector3(0, 4.6, 13.4), pull)
  const wide = T.MathUtils.smoothstep(ms, beats.earth.start, 23800)
  const close = T.MathUtils.smoothstep(ms, beats.grass.start, beats.sun.start)
  camera.position.lerp(new T.Vector3(0, 4, 28), wide).lerp(new T.Vector3(0, 2.2, 6.4), close)
  const aim = new T.Vector3(0, 0.48 - 0.28 * pull, -0.3 * pull)
    .lerp(new T.Vector3(0, -4.2, 0), wide)
    .lerp(new T.Vector3(0, 0.62, 0), close)
  const sway = Math.max(0, ms - beats.sun.start) / 1000
  camera.position.x += 0.3 * Math.sin(sway * 0.5)
  camera.position.z -= 0.6 * Math.exp(-(((ms - beats.noon.still) / 2100) ** 2))
  aim.y += 0.25 * T.MathUtils.smoothstep(ms, beats.moon.start, 43000)
  camera.lookAt(aim)
  camera.updateMatrixWorld()
  world.sample(ms, lighting.sample(ms, world.horizon(camera)))
  const { target, count } = sheep.sample(ms, world, live ? camera.position : null)
  renderer.render(scene, camera)
  ctx.drawImage(renderer.domElement, 0, 0)
  return { target, ticket: caption.sample(ms, count) }
}

function inspect(id) {
  const { target, ticket } = draw(beats[id].still)
  const bounds = new T.Box3()
  const point = new T.Vector3()
  target.traverseVisible((node) => {
    if (!node.isMesh) return
    const positions = node.geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      bounds.expandByPoint(
        point.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld).project(camera),
      )
    }
  })
  const rect = canvas.getBoundingClientRect()
  const size = bounds.getSize(point)
  return {
    targets: [
      {
        id: 'Pip',
        x: rect.x + ((1 + bounds.min.x) * rect.width) / 2,
        y: rect.y + ((1 - bounds.max.y) * rect.height) / 2,
        width: (size.x * rect.width) / 2,
        height: (size.y * rect.height) / 2,
      },
    ],
    masks: [
      {
        id: 'caption',
        kind: 'ui',
        x: rect.x + (ticket.x * rect.width) / 1080,
        y: rect.y + (ticket.y * rect.height) / 1920,
        width: (ticket.width * rect.width) / 1080,
        height: (ticket.height * rect.height) / 1920,
      },
    ],
  }
}
function storyTime(filmMs) {
  return T.MathUtils.clamp(filmMs * speed, 0, duration)
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const seconds = Number(params.get('t'))
let time = params.has('t')
  ? storyTime(Number.isFinite(seconds) ? seconds * 1000 : 0)
  : reduced
    ? beats.noon.still
    : 0
draw(time)
window.naiveitStory = {
  beats: Object.keys(beats),
  takes: [{ id: 'zero', durationMs: filmDuration }],
  inspect,
  render(id, ms) {
    draw(storyTime(ms))
    return canvas.toDataURL()
  },
}
document.body.dataset.ready = 'true'
if (!params.has('naiveit')) {
  let playing = !reduced && !params.has('t')
  let last = performance.now()
  canvas.addEventListener('click', () => {
    playing = !playing
  })
  function frame(now) {
    if (playing) {
      // The first frame timestamp can precede the call to performance.now().
      time = (time + Math.max(0, now - last) * speed) % duration
      draw(time, true)
    }
    last = now
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
