import {
  BoxGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  TorusGeometry,
  type Scene,
  type WebGLRenderer,
} from 'three'
import { paintCast } from './paint'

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
  const set = new Group()
  function carve(
    shape: BoxGeometry | CylinderGeometry | TorusGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new Mesh(shape, new MeshStandardMaterial({ color }))
    mesh.position.set(x, y, z)
    set.add(mesh)
    return mesh
  }
  function board(w: number, h: number, d: number, color: string, x: number, y: number, z: number) {
    return carve(new BoxGeometry(w, h, d), color, x, y, z)
  }
  const gold = '#dc9954',
    wood = '#753f32',
    claret = '#662b3b'
  board(6, 6, 0.08, claret, 0, 1, -0.41)
  board(1.06, 1.64, 0.08, '#813748', 0, 1.12, -0.36)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) board(0.022, 3, 0.045, wood, side * (0.49 + i * 0.038), 1.25, -0.29)
    board(0.008, 3, 0.02, gold, side * 0.49, 1.25, -0.26)
    for (let i = 0; i < 3; i++) {
      carve(
        new TorusGeometry(0.47 - i * 0.024, i === 1 ? 0.003 : 0.007, 8, 64, Math.PI),
        i === 1 ? gold : wood,
        0,
        1.55,
        -0.29 - i * 0.002,
      ).rotation.z = side === 1 ? 0 : Math.PI
      board(0.008, 1, 0.018, i === 1 ? gold : wood, side * (0.47 - i * 0.024), 1.05, -0.29)
    }
    for (let i = 0; i < 3; i++)
      board(0.025, 0.025, 0.012, gold, side * (0.38 - i * 0.081), 1.99 + i * 0.043, -0.26).rotation.z =
        Math.PI / 4
    board(0.12, 0.013, 0.03, gold, side * 0.33, 1.058, -0.25)
    for (let i = 0; i < 4; i++) {
      const x = side * (0.31 + i * 0.072),
        y = 1.08
      const pigment = ['#313634', '#af6534', '#483337', '#44615a'][i]
      const h = [0.13, 0.092, 0.17, 0.115][i]
      carve(new CylinderGeometry(0.026, 0.03, h, 12), pigment, x, y + h / 2, -0.24)
      carve(new CylinderGeometry(0.01, 0.012, 0.058, 12), pigment, x, y + h + 0.025, -0.24)
      carve(new CylinderGeometry(0.013, 0.013, 0.015, 12), gold, x, y + h + 0.053, -0.24)
      carve(new CylinderGeometry(0.03, 0.031, 0.05, 12), '#ba8c64', x, y + h * 0.42, -0.24)
    }
  }
  board(3, 0.04, 0.19, wood, 0, 1.06, -0.23)
  board(3, 0.012, 0.02, gold, 0, 1.067, -0.13)
  board(4, 0.075, 0.78, '#b76942', 0, 0.8125, 0.56)
  board(4, 0.02, 0.78, gold, 0, 0.77, 0.56)
  board(4, 1, 0.05, wood, 0, 0.26, 0.89)
  for (let i = -9; i <= 9; i++) board(0.058, 0.96, 0.032, '#633130', i * 0.076, 0.26, 0.92)
  paintCast(set)
  scene.add(set)
}
