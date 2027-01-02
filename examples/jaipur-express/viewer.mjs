import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const canvas = document.createElement('canvas')
const context = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true })
if (!context) {
  document.querySelector('output').textContent = 'Open Jaipur Express in a browser with WebGL 2 enabled.'
  throw Error('WebGL 2 is unavailable')
}
const renderer = new T.WebGLRenderer({ canvas, context })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
document.querySelector('main').append(renderer.domElement)
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(31, 1, 0.1, 140)
const controls = new OrbitControls(camera, renderer.domElement)
controls.minDistance = 4
controls.maxDistance = 34
controls.maxPolarAngle = 1.54
controls.enablePan = false
const key = new T.DirectionalLight(0xffebce, 2.62)
key.position.set(-5, 9, 6)
key.castShadow = true
Object.assign(key.shadow.camera, { left: -5.6, right: 5.6, top: 5.6, bottom: -5.6, near: 0.3, far: 28 })
key.shadow.camera.updateProjectionMatrix()
key.shadow.mapSize.set(2048, 2048)
key.shadow.bias = -0.00025
key.shadow.normalBias = 0.009
key.shadow.radius = 4
const rim = new T.DirectionalLight(0xffe6b0, 2.2)
rim.position.set(4, 5, -6)
scene.background = new T.Color('#fae5bc')
scene.fog = new T.Fog('#fae5bc', 16, 34)
const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: '#dcb686' }))
floor.rotation.x = -Math.PI / 2
floor.position.y = -0.004
floor.receiveShadow = true
scene.add(new T.HemisphereLight(0xfff6eb, 0xf7d3b9, 1.67), key, rim, floor)
const draw = () => renderer.render(scene, camera)
controls.addEventListener('change', draw)
function resize() {
  const { clientWidth: w, clientHeight: h } = document.querySelector('main')
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(w, h)
  camera.aspect = w / h
  camera.zoom = Math.min(1, camera.aspect / 0.9)
  camera.updateProjectionMatrix()
  draw()
}
function view(v) {
  const side = v === 'side',
    rear = v === 'rear',
    front = v === 'front'
  controls.target.set(0, front ? 2.47 : 2.34, front ? 1.8 : 0.35)
  camera.up.set(front ? -0.155 : 0, 1, 0).normalize()
  camera.position.set(
    ...(front
      ? [-3.36, 3.58, 14.69]
      : rear
        ? [11.17, 7.07, -12.91]
        : side
          ? [-17.32, 4.57, 0.27]
          : [-8.21, 6.43, 13.8]),
  )
  document
    .querySelectorAll('[data-view]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v))
  controls.update()
  camera.lookAt(controls.target)
  draw()
}
function download(data, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data]))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
async function init() {
  resize()
  const { webBytes } = await import('./web.mjs')
  const bytes = await webBytes()
  const { scene: bus } = await new GLTFLoader().parseAsync(bytes, '')
  bus.traverse((n) => {
    if (n.isMesh) n.castShadow = n.receiveShadow = true
  })
  scene.add(bus)
  const passengers = Array.from({ length: 6 }, (_, i) => bus.getObjectByName('Traveller' + (i + 1)))
  controls.addEventListener('start', () =>
    document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', 'false')),
  )
  document
    .querySelectorAll('[data-view]')
    .forEach((b) => b.addEventListener('click', () => view(b.dataset.view)))
  document.querySelector('#riders').addEventListener('click', (e) => {
    const visible = !passengers[0].visible
    for (const rider of passengers) rider.visible = visible
    e.target.setAttribute('aria-pressed', visible)
    draw()
  })
  document.querySelector('#save').addEventListener('click', () => download(bytes, 'Jaipur-Express.glb'))
  document
    .querySelector('#png')
    .addEventListener('click', () =>
      renderer.domElement.toBlob((data) => download(data, 'Jaipur-Express.png')),
    )
  new ResizeObserver(resize).observe(document.querySelector('main'))
  document.querySelector('output').remove()
  view('hero')
  document.querySelectorAll('button').forEach((b) => (b.disabled = false))
}
Promise.resolve()
  .then(init)
  .catch((e) => {
    document.querySelector('output').textContent = e.message
    console.error(e)
  })
