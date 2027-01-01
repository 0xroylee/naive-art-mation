import { bindTorso } from './rig'
import {
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  PlaneGeometry,
  type Scene,
  ShadowMaterial,
  Shape,
  ShapeGeometry,
  type Texture,
  type WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { carpet, dialAngle, dialAspect, door, facade, hall, paint } from './scenery'

const layout = {
  doors: -0.78,
  landing: -1.51,
  rearWall: -2.46,
  doorWidth: 0.52,
  doorHeight: 1.84,
  benchX: -0.87,
  panelX: 0.71,
}

type RoomCue = { open: number; floor: number; bow: number; arrival: number }

function flat(parent: Object3D, map: Texture, x: number, y: number, z: number) {
  const { width, height } = map.userData
  const mesh = new Mesh(
    new PlaneGeometry(width / 1000, height / 1000),
    new MeshBasicMaterial({ map, alphaTest: 0.5 }),
  )
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

function block(
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
) {
  const mesh = new Mesh(
    new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.22),
    new MeshStandardMaterial({ color, roughness: 0.54 }),
  )
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function furnishings(room: Group) {
  const { benchX: x, panelX: p } = layout
  for (const s of [-1, 1]) {
    block(room, x + s * 0.135, 0.18, -0.42, 0.039, 0.36, 0.05, '#a97943')
    block(room, s * 0.995, 0.79, -0.645, 0.788, 0.048, 0.06, '#855a35')
    block(room, s * 0.995, 0.805, -0.61, 0.788, 0.01, 0.02, '#ffda82')
  }
  block(room, x, 0.358, -0.47, 0.416, 0.048, 0.41, '#be8147')
  block(room, x, 0.412, -0.47, 0.406, 0.068, 0.4, '#903f32')
  block(room, p, 1.186, -0.68, 0.164, 0.48, 0.025, '#bd8d52')
  block(room, p, 1.186, -0.664, 0.145, 0.458, 0.01, '#322822')
  const buttons = []
  for (let i = 0; i < 12; i++) {
    const bx = p + ((i % 2) - 0.5) * 0.068
    const by = 1.006 + Math.floor(i / 2) * 0.071
    const button = new Mesh(
      new CylinderGeometry(0.021, 0.024, 0.018, 20),
      new MeshStandardMaterial({ roughness: 0.38 }),
    )
    button.rotation.x = Math.PI / 2
    button.position.set(bx, by, -0.65)
    room.add(button)
    buttons.push(button)
  }
  return buttons
}

function dial(room: Group) {
  const needle = new Group()
  const bezel = new Group()
  bezel.position.set(0, 1.904, layout.doors + 0.048)
  bezel.scale.y = dialAspect
  bezel.add(needle)
  const pointer = new Shape()
  pointer.moveTo(-0.012, -0.017)
  pointer.lineTo(-0.017, 0.148)
  pointer.lineTo(0, 0.212)
  pointer.lineTo(0.017, 0.148)
  pointer.lineTo(0.012, -0.017)
  const arm = new Mesh(new ShapeGeometry(pointer), new MeshBasicMaterial({ color: '#ac3822' }))
  needle.add(arm)
  block(needle, 0, 0, 0.006, 0.048, 0.048, 0.012, '#e9a84c').rotation.z = Math.PI / 4
  room.add(bezel)
  return needle
}

function visitors(room: Group, model: Object3D) {
  model.position.z = layout.landing
  const { body: torso, head } = bindTorso(model, 'torso')
  room.add(model)
  return (visible: boolean, bow: number) => {
    model.visible = visible
    torso.rotation.x = bow * 0.38
    head.rotation.x = 0.02 + bow * 0.14
  }
}

function lights(room: Group, renderer: WebGLRenderer) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const fill = new HemisphereLight('#fffafa', '#c6bab5', 1.46)
  const key = new DirectionalLight('#fff1dc', 2.48)
  key.position.set(-2.45, 4.15, 2.45)
  key.castShadow = true
  key.target.position.set(0, 0.7, -0.43)
  Object.assign(key.shadow.camera, { left: -1.75, right: 1.75, bottom: -1.9, top: 1.9, near: 0.2, far: 8 })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.003
  key.shadow.bias = -0.00028
  key.shadow.radius = 4
  const edge = new DirectionalLight('#ffe6c2', 1.95)
  edge.position.set(1.5, 1.6, -3)
  room.add(fill, key, key.target, edge)
  const shadows = new Mesh(new PlaneGeometry(3, 4.3), new ShadowMaterial({ color: '#241221', opacity: 0.48 }))
  shadows.rotation.x = -Math.PI / 2
  shadows.position.set(0, 0.001, -0.35)
  shadows.receiveShadow = true
  room.add(shadows)
}

export function createRoom(scene: Scene, renderer: WebGLRenderer, guard: Object3D, clerk: Object3D) {
  const room = new Group()
  scene.add(room)
  lights(room, renderer)
  const { rearWall, doors, doorHeight, doorWidth } = layout
  flat(room, paint(2000, 2430, hall), 0, 1.215, rearWall)
  block(room, 0, -0.012, -1.83, 3, 0.02, 1.41, '#946448')
  flat(room, paint(3000, 4100, carpet), 0, 0, 0.48).rotation.x = -Math.PI / 2
  flat(room, paint(3000, 2600, facade), 0, 1.3, doors + 0.04)
  block(room, 0, 0.006, doors + 0.04, 1.15, 0.012, 0.09, '#dab169')
  const map = paint(520, 1840, door)
  const leaves = [-1, 1].map((side) => {
    const leaf = flat(room, map, 0, doorHeight / 2, doors)
    leaf.scale.x = side
    return leaf
  })
  const buttons = furnishings(room)
  const needle = dial(room)
  // In the rear of the landing, the guard must clear the riders' shoulders.
  guard.scale.setScalar(1.135)
  guard.position.x = 0.025
  const departure = visitors(room, guard)
  const destination = visitors(room, clerk)
  return ({ open, floor, bow, arrival }: RoomCue) => {
    const x = doorWidth * (0.5 + open) - 0.001
    leaves[0].position.x = -x
    leaves[1].position.x = x
    needle.rotation.z = -dialAngle(floor)
    buttons.forEach((button, i) =>
      button.material.color.set(i + 1 === Math.round(floor) ? '#fff3ad' : '#ad7e4a'),
    )
    departure(open > 0 && arrival === 0, bow)
    destination(open > 0 && arrival === 1, bow)
  }
}
