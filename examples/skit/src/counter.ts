import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  type Scene,
  type WebGLRenderer,
} from 'three'
import { paintClassic } from './paint'

// A painted landscape sits behind the turned wooden rim of the moon window.
function landscape() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const sky = ctx.createLinearGradient(0, 0, 0, 420)
  sky.addColorStop(0, '#839e9b')
  sky.addColorStop(0.55, '#f2c587')
  sky.addColorStop(1, '#eda066')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 512, 512)
  ctx.fillStyle = '#fff0b5'
  ctx.beginPath()
  ctx.arc(286, 170, 53, 0, 2 * Math.PI)
  ctx.fill()
  for (const [color, path] of [
    ['#cf8961', 'M0 280 Q60 218 95 230 T169 206 Q192 174 212 189 L287 253 Q330 278 390 204 T512 182'],
    ['#916963', 'M0 247 Q53 205 110 243 T226 280 Q260 284 323 259 T421 217 L512 256'],
    ['#4a6263', 'M0 289 Q97 242 190 312 T365 319 Q458 269 512 250'],
    ['#25464b', 'M0 365 Q77 321 187 370 T345 396 L512 310'],
  ]) {
    ctx.fillStyle = color
    const ridge = new Path2D(path + ' L512 512 H0 Z')
    // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- CanvasRenderingContext2D.fill(Path2D)
    ctx.fill(ridge)
  }
  ctx.lineWidth = 4
  ctx.strokeStyle = '#604443'
  ctx.stroke(new Path2D('M158 144 q12 -3 22 8 q4 -11 18 -13 M194 118 q8 -1 14 5 q3 -8 13 -8'))
  const pixels = ctx.getImageData(0, 0, 512, 512)
  let seed = 92
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const fleck = (seed >>> 27) - 16
    for (let c = 0; c < 3; c++) pixels.data[i + c] += fleck
  }
  ctx.putImageData(pixels, 0, 0)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}

export function dressCounter(scene: Scene, renderer: WebGLRenderer) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const key = new DirectionalLight('#ffe6c8', 2.35)
  key.position.set(-1.8, 3.3, 2.4)
  key.target.position.set(0, 1.17, 0)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.002
  key.shadow.bias = -0.00022
  key.shadow.radius = 6
  Object.assign(key.shadow.camera, { left: -0.92, right: 0.92, bottom: -0.95, top: 0.95, near: 1, far: 5 })
  key.shadow.camera.updateProjectionMatrix()
  const rim = new DirectionalLight('#ffd28a', 2.15)
  rim.position.set(1, 2, -2)
  scene.add(key, key.target, rim, new HemisphereLight('#fff5e6', '#b49984', 1.35))

  const wood = new Group()
  let parent = wood
  const walnut = '#693a28'
  const brass = '#d99a4c'
  const jade = '#43817a'
  function carve(
    shape: BoxGeometry | LatheGeometry | TorusGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new Mesh(shape, new MeshStandardMaterial({ color }))
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  function board(w: number, h: number, d: number, color: string, x: number, y: number, z: number) {
    return carve(new BoxGeometry(w, h, d), color, x, y, z)
  }
  function turn(profile: number[][], color: string, x: number, y: number, z: number) {
    return carve(
      new LatheGeometry(
        profile.map(([radius, height]) => new Vector2(radius, height)),
        24,
      ),
      color,
      x,
      y,
      z,
    )
  }

  board(4, 4, 0.08, '#245357', 0, 1, -0.64)
  board(4, 1, 0.1, '#173739', 0, 0.64, -0.57)
  board(4, 0.045, 0.14, walnut, 0, 1.14, -0.54)
  board(4, 0.007, 0.15, brass, 0, 1.145, -0.54)
  const view = new Mesh(new CircleGeometry(0.205, 64), new MeshBasicMaterial({ map: landscape() }))
  view.position.set(0.416, 1.535, -0.58)
  scene.add(view)
  carve(new TorusGeometry(0.211, 0.019, 8, 64), walnut, 0.416, 1.535, -0.56)
  carve(new TorusGeometry(0.195, 0.005, 6, 64), brass, 0.416, 1.535, -0.55)

  // A small wall rack with turned tea caddies and paper labels.
  board(0.53, 0.7, 0.04, '#2f2623', -0.537, 1.47, -0.55)
  board(0.026, 0.7, 0.18, walnut, -0.272, 1.47, -0.48)
  for (const y of [1.17, 1.48, 1.79]) {
    board(0.56, 0.032, 0.19, walnut, -0.537, y, -0.47)
    board(0.56, 0.005, 0.01, '#bb7741', -0.537, y + 0.009, -0.373)
  }
  for (const [i, color] of ['#943e2e', '#386e68', '#436265', '#af6837'].entries()) {
    const x = -0.377 - (i % 2) * 0.164
    const y = (i < 2 ? 1.17 : 1.48) + 0.016
    turn(
      [
        [0, 0],
        [0.061, 0],
        [0.067, 0.013],
        [0.067, 0.166],
        [0.058, 0.18],
        [0, 0.18],
      ],
      color,
      x,
      y,
      -0.46,
    )
    turn(
      [
        [0.067, 0.163],
        [0.069, 0.188],
        [0.064, 0.196],
        [0.016, 0.196],
        [0.014, 0.207],
        [0, 0.207],
      ],
      '#a37642',
      x,
      y,
      -0.46,
    )
    board(0.046, 0.081, 0.006, '#e7bd82', x, y + 0.094, -0.393)
    board(0.018, 0.018, 0.006, walnut, x, y + 0.1, -0.389).rotation.z = Math.PI / 4
  }

  board(2, 0.75, 0.12, '#422922', 0, 0.35, 0.68)
  board(2, 0.064, 0.54, '#af653b', 0, 0.759, 0.48)
  board(2, 0.012, 0.55, '#d49550', 0, 0.746, 0.48)
  board(2, 0.02, 0.15, walnut, 0, 0.704, 0.67)
  // Glazed pot at the far end. The spout points into the scene.
  const pot = new Group()
  parent = pot

  turn(
    [
      [0, 0],
      [0.068, 0],
      [0.07, 0.012],
      [0.101, 0.044],
      [0.105, 0.089],
      [0.091, 0.128],
      [0.058, 0.147],
      [0, 0.147],
    ],
    jade,
    0,
    0,
    0,
  )
  turn(
    [
      [0.07, 0.142],
      [0.068, 0.155],
      [0.036, 0.169],
      [0, 0.169],
    ],
    '#75a093',
    0,
    0,
    0,
  )
  turn(
    [
      [0.014, 0.166],
      [0.021, 0.183],
      [0.015, 0.192],
      [0, 0.192],
    ],
    brass,
    0,
    0,
    0,
  )
  turn(
    [
      [0.042, 0],
      [0.027, 0.062],
      [0.017, 0.098],
      [0.023, 0.119],
      [0.014, 0.12],
      [0.01, 0.09],
    ],
    jade,
    0.075,
    0.064,
    0,
  ).rotation.z = -0.76
  carve(new TorusGeometry(0.09, 0.009, 8, 32, Math.PI), brass, 0, 0.104, 0)
  pot.position.set(-0.204, 0.791, 0.44)
  pot.scale.setScalar(0.79)
  pot.rotation.y = -0.22
  wood.add(pot)
  paintClassic(wood)
  scene.add(wood)
}
