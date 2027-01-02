import { hop } from './hop.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { meadow, rand, ground } from './grass.js'
const { sin, cos, PI, max, exp } = Math
const duration = 8000,
  tau = 2 * PI
const canvas = document.querySelector('canvas')
canvas.setAttribute('aria-label', 'Pip and the flock. Tap to pause or resume.')
canvas.style.cursor = 'pointer'
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(60, 9 / 16, 0.12, 125)
scene.fog = new T.FogExp2(0xfff6ce, 0.014)
const sky = new T.Mesh(
  new T.SphereGeometry(95, 36, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying float elevation;
  void main(){elevation=position.y/95.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float elevation;
  void main(){gl_FragColor=vec4(mix(vec3(.79,.95,.82),vec3(.13,.67,.85),smoothstep(-.1,.31,elevation)),1.);}`,
  }),
)
scene.add(sky)
scene.add(new T.HemisphereLight(0xfff6ed, 0xfde2cb, 1.42))
const sun = new T.DirectionalLight(0xffecd4, 2.64)
sun.castShadow = true
sun.position.set(-9, 15, -4)
sun.target.position.set(0, 0, -8)
Object.assign(sun.shadow.camera, {
  left: -14,
  right: 14,
  top: 15,
  bottom: -15,
  near: 0.1,
  far: 54,
})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.normalBias = 0.025
sun.shadow.bias = -0.00024
sun.shadow.radius = 3
scene.add(sun, sun.target)
const rim = new T.DirectionalLight(0xfff2bd, 1.18)
rim.position.set(4, 4, -7)
scene.add(rim)
const phase = { value: 0 },
  lift = { value: 0 }
const loader = new GLTFLoader()
const [pip, flock, set] = await Promise.all(
  ['pip', 'flock', 'meadow'].map(async (id) => (await loader.loadAsync('./' + id + '.glb')).scene),
)
function place(name, x, y, z, s) {
  const item = set.getObjectByName(name).clone()
  item.position.set(x, y, z)
  item.scale.setScalar(s)
  item.traverse((n) => {
    if (n.isMesh) n.castShadow = true
  })
  scene.add(item)
  return item
}
const mill = place('mill', -5.1, ground(-5.1, -22) - 0.12, -22, 1.07)
const rotor = mill.getObjectByName('sails')
const trees = []
for (const [x, z, h] of [
  [-7.6, -19, 1.28],
  [-6.55, -19.7, 0.96],
  [-3, -23, 0.8],
  [-2, -24, 0.6],
  [4.5, -21, 1.3],
  [5.9, -22, 1.7],
  [7.3, -20, 1.24],
  [8.2, -21, 0.86],
  [-5.7, -11, 1.03],
  [5.2, -10, 0.81],
]) {
  trees.push(place('poplar', x, ground(x, z) - 0.45, z, h))
}
const clouds = [
  [-11, 10, -35, 1.78],
  [8.6, 11, -40, 2.45],
  [1, 7.2, -32, 0.86],
].map(([x, y, z, s]) => place('cloud', x, y, z, s))
for (const [x, z, w, h, c] of [
  [-16, -43, 23, 10, 0x66ad68],
  [12, -48, 22, 13, 0x529b72],
  [3, -36, 14, 7.7, 0x8abc44],
  [13, -30, 12, 7, 0x499951],
  [-13, -30, 11, 6, 0x549d49],
]) {
  const hill = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.MeshLambertMaterial({ color: c }))
  hill.position.set(x, -2.2, z)
  hill.scale.set(w, h, 8)
  scene.add(hill)
}
const tread = meadow(scene, phase, lift)

// Change just the blue-green painted wool hats on the distant carvings.
const variants = [flock]
for (const hex of [0xc14728, 0xd58a1d, 0x4c5985, 0x8e3753]) {
  const model = flock.clone()
  const dye = new T.Color(hex)
  model
    .getObjectByName('head')
    .children.filter((n) => n.isMesh)
    .forEach((n) => {
      n.geometry = n.geometry.clone()
      const c = n.geometry.attributes.color
      for (let i = 0; i < c.count; i++) {
        if (c.getZ(i) > c.getX(i) * 1.6) {
          const light = c.getY(i) * 9
          c.setXYZ(i, dye.r * light, dye.g * light, dye.b * light)
        }
      }
    })
  variants.push(model)
}
const sheep = []
function add(x, z, size, yaw, hero = false) {
  const model = hero ? pip : variants[Math.floor(rand() * variants.length)].clone()
  const part = (name) => model.getObjectByName(name)
  model.scale.setScalar(size)
  model.rotation.y = yaw
  model.position.set(x, ground(x, z) - 0.035, z)
  model.traverse((n) => {
    if (n.isMesh) {
      n.castShadow = true
      n.receiveShadow = hero
    }
  })
  scene.add(model)
  sheep.push({
    model,
    hero,
    y: model.position.y,
    body: part('torso'),
    head: part('head'),
    pom: part('pom'),
    ears: [part('earL'), part('earR')],
    legs: ['frontL', 'frontR', 'hindL', 'hindR'].map(part),
    offset: rand() * tau,
    peak: 4.68 + z * 0.175 + x * 0.26 + (hero ? 0 : rand() * 0.32 - 0.16),
    height: hero ? 1.32 : 0.52 + rand() * 0.54,
  })
}
add(0, 0, 1, -0.46, true)
for (const s of [-1, 1]) add(2.68 * s, -0.9, 0.76, -s * 0.6)
for (let row = 0; row < 10; row++) {
  const z = -2.85 - row * 1.88
  const count = Math.floor((8 - z) * 0.335) + 1
  for (let i = 0; i < count; i++) {
    const x = 2.05 * (i - (count - 1) / 2) + (rand() - 0.5) * 0.54
    if (trees.some((t) => Math.hypot(t.position.x - x, t.position.z - z) < 1.2)) continue
    add(x, z + rand() * 0.68 - 0.34, 0.52 + 0.19 * rand(), (rand() - 0.5) * 2.64)
  }
}
const press = tread(sheep.map(({ model }) => [model.position.x, model.position.z, model.scale.x]))
const petals = []
const goldPetal = new T.MeshBasicMaterial({ color: 0xffdc60 })
const creamPetal = new T.MeshBasicMaterial({ color: 0xfffce4 })
const petalGeo = new T.SphereGeometry(1, 7, 5)
for (let i = 0; i < 96; i++) {
  const obj = new T.Mesh(petalGeo, i % 3 === 0 ? goldPetal : creamPetal)
  obj.scale.set(0.058, 0.017, 0.028).multiplyScalar(0.55 + 0.67 * rand())
  scene.add(obj)
  petals.push({ obj, f: rand(), z: 3 - rand() * 16, y: 0.35 + rand() * 3 })
}

function draw(ms) {
  const t = (ms % duration) / 1000,
    a = (t * tau) / 8
  phase.value = a
  const push = (1 - cos(a)) * 0.5
  camera.position.set(0.44 * sin(a), 4.22 - 0.59 * push, 7.68 - 1.44 * push)
  camera.lookAt(0, 1.75 + 0.47 * push, 0)
  sky.position.copy(camera.position)
  rotor.rotation.z = 0.36 - a
  trees.forEach((tree, i) => (tree.rotation.z = -0.055 - 0.038 * sin(a * 3 + i)))
  clouds.forEach((cloud, i) => (cloud.position.x = [-11, 8.6, 1][i] + 1.7 * sin(a + i)))
  for (const { obj, f, z, y } of petals) {
    const travel = (f + t / 8 + 0.044 * sin(a - 2.5)) % 1
    obj.position.set(
      (travel - 0.5) * max(9, (9 - z) * 0.83),
      y + 0.33 * sin(3 * a + 34 * f) + 0.17 * sin(6 * a + f * 61),
      z + 0.42 * cos(2 * a + tau * f),
    )
    obj.rotation.set(4 * a + f * 40, 2 * a + f * 17, 3 * a + f * 30)
  }
  let n = 0
  for (const { model, hero, body, head, pom, ears, legs, offset, peak, height, y } of sheep) {
    const local = ((t - peak + 12) % 8) - 4
    const { u, jump } = hop(local, height)
    const squat = exp(-(((u + 1.08) * 5) ** 2)) + 0.75 * exp(-(((u - 1.12) * 5) ** 2))
    const breath = sin(a * 2 + offset)
    const wind = exp(-((local * 1.36) ** 2))
    if (hero) lift.value = jump
    press[n++] = 1 - jump
    model.position.y = y + height * jump
    body.position.y = 0.75 + 0.026 * breath - 0.165 * squat
    body.scale.y = 1 + 0.02 * breath - 0.105 * squat
    head.rotation.x = 0.073 + 0.115 * sin(a * 2 + offset) - jump * 0.24 + 0.145 * squat
    head.rotation.z = -0.075 + 0.085 * sin(a + offset) - 0.17 * wind
    head.rotation.y = 0.16 * sin(a + offset)
    pom.rotation.z = 0.18 * breath + 0.46 * wind + 0.19 * sin(9 * a) * wind
    ears.forEach(
      (ear, i) =>
        (ear.rotation.z = (i ? 1 : -1) * (0.07 * breath + 0.49 * jump + 0.19 * wind * sin(8 * a + offset))),
    )
    legs.forEach((leg, i) => (leg.rotation.x = (i < 2 ? -1 : 1) * jump * (i % 2 ? 0.84 : 0.58)))
  }
  renderer.render(scene, camera)
}
function resize() {
  const width = Math.min(innerWidth, (innerHeight * 9) / 16)
  const height = (width * 16) / 9
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1080 / width))
  renderer.setSize(width, height)
  canvas.style.margin = 'auto'
  document.body.style.display = 'grid'
  document.body.style.background = '#142d24'
  draw(0)
}
resize()
window.addEventListener('resize', resize)
const beats = { breeze: 0, flock: 3100, leap: 4680, landing: 5240 }
window.naiveitStory = {
  beats: Object.keys(beats),
  takes: [{ id: 'meadow', durationMs: duration }],
  inspect(beat) {
    draw(beats[beat])
    // Project the silhouette itself. A rotated world box includes empty corners.
    const bounds = new T.Box3()
    const point = new T.Vector3()
    pip.traverseVisible((node) => {
      if (!node.isMesh) return
      const positions = node.geometry.attributes.position
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld)
        bounds.expandByPoint(point.project(camera))
      }
    })
    const rect = canvas.getBoundingClientRect(),
      dim = bounds.getSize(new T.Vector3())
    return {
      targets: [
        {
          id: 'Pip',
          x: rect.x + ((bounds.min.x + 1) * rect.width) / 2,
          y: rect.y + ((1 - bounds.max.y) * rect.height) / 2,
          width: (dim.x * rect.width) / 2,
          height: (dim.y * rect.height) / 2,
        },
      ],
      masks: [],
    }
  },
  render(id, ms) {
    draw(ms)
    return canvas.toDataURL()
  },
}
document.body.dataset.ready = 'true'
document.body.dataset.flock = sheep.length
if (!new URLSearchParams(location.search).has('naiveit')) {
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  let last = performance.now(),
    ms = 0
  function frame(now) {
    if (playing) {
      ms += now - last
      draw(ms)
    }
    last = now
    requestAnimationFrame(frame)
  }
  canvas.addEventListener('click', () => {
    playing = !playing
  })
  requestAnimationFrame(frame)
}
