import {
  AmbientLight,
  BoxGeometry,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bindActor, inspectorRig } from './actor'
import { duration, perform } from './performance'
import './style.css'

const view = document.querySelector<HTMLDivElement>('#scene')!
const button = document.querySelector<HTMLButtonElement>('#present')!
const status = document.querySelector<HTMLParagraphElement>('#status')!
const modelUrl = (name: string) => `${import.meta.env.BASE_URL}models/${name}.glb`

async function mount() {
  const stage = new Scene()
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  view.append(renderer.domElement)
  const camera = new OrthographicCamera()
  const loader = new GLTFLoader()
  const [inspector, stamp] = await Promise.all([
    loader.loadAsync(modelUrl('inspector')),
    loader.loadAsync(modelUrl('stamp')),
  ])
  const prop = stamp.scene
  const contact = new Object3D()
  contact.position.set(0, 0.145, 0)
  prop.add(contact)
  stage.add(inspector.scene, prop)
  const actor = bindActor(inspector.scene, inspectorRig)

  const key = new DirectionalLight('#fff0d3', 2.55)
  key.position.set(-2.6, 4, 3)
  const rim = new DirectionalLight('#ffce9d', 1.2)
  rim.position.set(1.7, 2.7, -1.9)
  stage.add(key, rim, new HemisphereLight('#fcf0dd', '#675e68', 2.05), new AmbientLight('#dfc3bd', 0.15))
  const counter = new Mesh(
    new BoxGeometry(3, 0.78, 0.35),
    new MeshStandardMaterial({ color: '#685448', roughness: 0.86 }),
  )
  counter.position.set(0, 0.51, 0.34)
  const ledge = new Mesh(
    new BoxGeometry(3, 0.045, 0.39),
    new MeshStandardMaterial({ color: '#8f725b', roughness: 0.79 }),
  )
  ledge.position.set(0, 0.902, 0.34)
  stage.add(counter, ledge)

  let frame = 0
  let time = 0
  function render() {
    perform(actor, time)
    actor.grip(prop, contact)
    renderer.render(stage, camera)
  }
  function resize() {
    const { width, height } = view.getBoundingClientRect()
    const aspect = width / height
    const halfWidth = Math.max(0.49, 0.58 * aspect)
    const halfHeight = halfWidth / aspect
    const center = Math.min(1.54, 2.21 - halfHeight)
    camera.position.set(0.03, center + 0.14, 4)
    camera.lookAt(0.035, center, 0)
    camera.left = -halfWidth
    camera.right = halfWidth
    camera.top = halfHeight
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    render()
  }

  new ResizeObserver(resize).observe(view)
  resize()
  function idle() {
    actor.reset()
    time = 0
    view.dataset.phase = 'idle'
    button.textContent = 'Present the stamp'
    status.textContent = 'The inspector is waiting.'
    render()
  }
  function present() {
    const began = performance.now()
    view.dataset.phase = 'playing'
    status.textContent = 'He examines the stamp.'
    button.disabled = true
    function animate(now: number) {
      time = Math.max(0, Math.min(duration, now - began))
      render()
      if (time < duration) {
        frame = requestAnimationFrame(animate)
        return
      }
      frame = 0
      view.dataset.phase = 'complete'
      status.textContent = 'Approved. He keeps the stamp.'
      button.textContent = 'Reset scene'
      button.disabled = false
    }
    frame = requestAnimationFrame(animate)
  }

  button.addEventListener('click', () => {
    if (frame) return
    if (view.dataset.phase === 'complete') idle()
    else present()
  })
  idle()
  button.disabled = false
}

mount().catch((error) => {
  status.textContent = 'The counter could not open.'
  view.dataset.phase = 'error'
  console.error(error)
})
