import {
  CanvasTexture,
  MeshBasicMaterial,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from 'three'

// All actors share a floor, scale and lens. The terrier turns to show its profile.
export function drawLineup(renderer: WebGLRenderer, scene: Scene, cast: Object3D[]) {
  const canvas = renderer.domElement
  const root = canvas.parentElement!
  root.dataset.phase = 'lineup'
  canvas.setAttribute('aria-label', 'Clerk, commuter, Ken, terrier and guard at their resting heights')
  const camera = new OrthographicCamera(-1.94, 1.94, 1.09125, -1.09125, 0.1, 50)
  camera.position.set(0, 1.42, 8)
  camera.lookAt(0, 0.87, 0)
  scene.background = new Color('#121818')
  scene.fog = new Fog('#121818', 7.2, 15)
  const floor = new Mesh(
    new PlaneGeometry(14, 18),
    new MeshStandardMaterial({ color: '#778f83', roughness: 1 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const key = new DirectionalLight('#ffe6c9', 2.65)
  key.position.set(-3.8, 5.1, 3)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.radius = 12
  key.shadow.normalBias = 0.003
  key.shadow.bias = -0.00025
  Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.5, bottom: -2, near: 0.1, far: 12 })
  key.shadow.camera.updateProjectionMatrix()
  const rim = new DirectionalLight('#ffdfb5', 2.7)
  rim.position.set(1, 2, -4)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  scene.add(floor, key, rim, new HemisphereLight('#fffaf4', '#dfcdb9', 1.22), ...cast)
  const positions = [-1.51, -0.83, -0.065, 0.74, 1.49]
  const mask = document.createElement('canvas')
  mask.width = mask.height = 128
  const ctx = mask.getContext('2d')!
  const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, 'rgba(25,18,12,.56)')
  fade.addColorStop(1, 'rgba(25,18,12,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 128, 128)
  const shadow = new MeshBasicMaterial({ map: new CanvasTexture(mask), transparent: true, depthWrite: false })
  const patch = new PlaneGeometry(1, 0.86)
  cast.forEach((actor, i) => {
    actor.position.x = positions[i]
    const contact = new Mesh(patch, shadow)
    contact.rotation.x = -Math.PI / 2
    contact.position.set(actor.position.x, 0.001, 0)
    scene.add(contact)
  })
  cast[3].rotation.y = 1.42
  renderer.setSize(1920, 1080, false)
  renderer.render(scene, camera)
}
