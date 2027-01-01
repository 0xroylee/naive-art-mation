import { twoBone } from './two-bone'
import {
  AmbientLight,
  Box3,
  BoxGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
  WebGLRenderer,
  BufferGeometry,
  type Object3D,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { sample } from './score'

type Pose = ReturnType<typeof sample>

function part(model: Object3D, name: string) {
  const node = model.getObjectByName(name)
  if (!node) throw Error('Missing GLB part ' + name)
  return node
}

const upperLength = 0.25
const lowerLength = 0.23

function createKeeper(blank: Object3D, right: boolean) {
  const actor = blank.clone(true)
  actor.position.x = right ? 0.421 : -0.421
  actor.scale.x = right ? -1 : 1
  const head = part(actor, 'head')
  part(actor, 'cap').visible = !right
  part(actor, 'hood').visible = right
  if (right) {
    actor.traverse((node) => {
      if (node instanceof Mesh && node.material.name === 'coat') {
        node.material = node.material.clone()
        node.material.color.set('#35858a')
      }
    })
  }
  // Fit each 280 mm sleeve once. Only joint rotations change during the show.
  const upper = part(actor, 'upper')
  const lower = part(actor, 'lower')
  upper.scale.y = upperLength / 0.28
  lower.scale.y = lowerLength / 0.28
  return {
    actor,
    head,
    upper,
    lower,
    palm: part(actor, 'palm'),
  }
}

const up = new Vector3(0, 1, 0)
const direction = new Vector3()
const elbow = new Vector3()
const outward = new Vector3(0.45, -1, -0.55)
const arm = twoBone(upperLength, lowerLength)
const shoulder = new Vector3(0.126, 0.955, 0.006)
const localHand = new Vector3()

function sleeve(segment: Object3D, from: Vector3, to: Vector3) {
  direction.subVectors(to, from)
  segment.position.copy(from)
  segment.quaternion.setFromUnitVectors(up, direction.normalize())
}

function reach(keeper: ReturnType<typeof createKeeper>, x: number, y: number, z: number) {
  const wrist = localHand.set((x - keeper.actor.position.x) * keeper.actor.scale.x, y, z)
  // Project the elbow guide onto the plane perpendicular to the reach.
  direction.subVectors(wrist, shoulder)
  const distance = direction.length()
  if (distance > upperLength + lowerLength || distance <= Math.abs(upperLength - lowerLength))
    throw Error('Star outside arm reach. Move the prop or shoulder.')
  arm.solve(shoulder, wrist, outward)
  elbow.copy(shoulder).add(arm.upper)
  sleeve(keeper.upper, shoulder, elbow)
  sleeve(keeper.lower, wrist, elbow)
  keeper.palm.position.copy(wrist)
}

function paint(color: string) {
  return new MeshStandardMaterial({ color, roughness: 0.94 })
}

function scenery(scene: Scene) {
  function block(size: [number, number, number], at: [number, number, number], color: string) {
    const panel = new Mesh(new BoxGeometry(...size), paint(color))
    panel.position.set(...at)
    scene.add(panel)
  }

  block([5, 5, 0.08], [0, 1.5, -0.88], '#1c263b')
  block([3.2, 0.14, 1.3], [0, -0.076, 0.14], '#674137')
  block([3.25, 0.025, 0.035], [0, -0.055, 0.805], '#c89b60')
  block([3.2, 0.17, 0.12], [0, -0.186, 0.76], '#312534')
  for (const x of [-1, 1]) {
    for (let fold = 0; fold < 6; fold++) {
      const curtain = new Mesh(new BoxGeometry(0.12, 2.8, 0.11), paint(fold % 2 ? '#432b41' : '#542f45'))
      curtain.position.set(x * (0.866 + fold * 0.09), 1.035, -0.53 - fold * 0.009)
      curtain.rotation.z = x * 0.076
      scene.add(curtain)
    }
  }

  // Two painted arch lines sit upstage behind the performers.
  for (const [width, rise] of [
    [0.804, 0.42],
    [0.756, 0.375],
  ]) {
    const points = [new Vector3(-width, 0.03, -0.831)]
    for (let i = 0; i <= 32; i++) {
      const angle = Math.PI * (1 - i / 32)
      points.push(new Vector3(Math.cos(angle) * width, 1.59 + Math.sin(angle) * rise, -0.831))
    }
    points.push(new Vector3(width, 0.03, -0.831))
    scene.add(
      new Line(new BufferGeometry().setFromPoints(points), new LineBasicMaterial({ color: '#9b7152' })),
    )
  }

  const specks = [
    [-0.6, 1.5],
    [-0.55, 1.73],
    [-0.37, 1.63],
    [-0.24, 1.79],
    [-0.12, 1.53],
    [0.08, 1.75],
    [0.2, 1.72],
    [0.31, 1.58],
    [0.44, 1.76],
    [0.57, 1.56],
    [0.61, 1.35],
    [-0.64, 1.27],
    [-0.27, 0.89],
    [0.37, 0.98],
    [0.12, 1.14],
    [-0.14, 1.25],
  ]
  for (const [i, [x, y]] of specks.entries()) {
    const dot = new Mesh(
      new CircleGeometry(i % 4 === 0 ? 0.013 : 0.006, 4),
      new MeshBasicMaterial({ color: i % 4 === 0 ? '#be9a71' : '#82798d' }),
    )
    dot.position.set(x, y, -0.824)
    scene.add(dot)
  }
  for (const x of [-0.421, 0.421]) {
    const shadow = new Mesh(new CircleGeometry(1, 32), new MeshBasicMaterial({ color: '#4f332f' }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.set(x, 0.0005, 0)
    shadow.scale.set(0.19, 0.158, 1)
    scene.add(shadow)
  }
}

export async function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const camera = new PerspectiveCamera(43, 1, 0.1, 20)
  const scene = new Scene()
  scene.background = new Color('#1b1d2c')
  scene.add(new AmbientLight('#7d7fca', 0.62), new HemisphereLight('#ffe6be', '#322d50', 1.4))
  const key = new DirectionalLight('#ffd1a0', 2.06)
  key.position.set(-1.6, 3.6, 3.2)
  scene.add(key)
  const fill = new DirectionalLight('#a0baff', 1.14)
  fill.position.set(2.3, 2.1, -1.3)
  scene.add(fill)
  const glow = new PointLight('#ffc36c', 1, 0.82, 2)
  scene.add(glow)
  scenery(scene)

  const loader = new GLTFLoader()
  const models = ['keeper', 'star'].map((id) =>
    loader.loadAsync(import.meta.env.BASE_URL + 'models/' + id + '.glb'),
  )
  const [{ scene: blank }, { scene: star }] = await Promise.all(models)
  const giver = createKeeper(blank, false)
  const receiver = createKeeper(blank, true)
  scene.add(giver.actor, receiver.actor, star)

  function poseScene(pose: Pose) {
    const { t, meet, release, lift, bow } = pose
    const { x, y } = pose.star
    const contactY = y - 0.055
    const z = 0.22 + lift * 0.03
    giver.head.rotation.set(0.13 - meet * 0.1 + bow * 0.38, 0.17 + meet * 0.16, -meet * 0.08)
    receiver.head.rotation.set(
      0.13 + meet * 0.11 - lift * 0.36 + bow * 0.38,
      0.19 + meet * 0.22,
      -lift * 0.12,
    )
    reach(giver, x - 0.068 + release * (-0.154 - x + 0.068), contactY * (1 - release) + 0.595 * release, z)
    reach(receiver, 0.239 + (x + 0.068 - 0.239) * meet, 0.6 + (contactY - 0.6) * meet, z)
    star.position.set(x, y, z + 0.041)
    star.rotation.set(0, 0.22 * (1 - meet) - 0.27 * lift, 0.09 * (1 - meet) - 0.13 * lift)
    glow.position.set(x, y + 0.06, z + 0.15)
    glow.intensity = 0.65 + lift * 1.55
    fill.intensity = 0.9 + lift * 0.46
    const drift = Math.sin((t * Math.PI) / 8)
    camera.position.set(0.015 - drift * 0.055 + lift * 0.067, 0.971 + lift * 0.028, 2.81 - drift * 0.11)
    camera.lookAt(0.005, 0.932 + lift * 0.02, 0)
  }

  let width = 0
  let height = 0
  const pixelRatio = Math.min(devicePixelRatio, 2)

  function size(w: number, h: number, ratio: number) {
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = Math.max(40, (2 * Math.atan(0.324 / camera.aspect) * 180) / Math.PI)
    camera.updateProjectionMatrix()
  }

  function draw(pose: Pose) {
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) {
      width = canvas.clientWidth
      height = canvas.clientHeight
      size(width, height, pixelRatio)
    }
    poseScene(pose)
    renderer.render(scene, camera)
  }

  const bounds = new Box3()
  const corner = new Vector3()
  function target(id: string, object: Object3D) {
    const canvasRect = canvas.getBoundingClientRect()
    bounds.setFromObject(object)
    let left = Infinity
    let top = Infinity
    let right = -Infinity
    let bottom = -Infinity
    for (const x of [bounds.min.x, bounds.max.x]) {
      for (const y of [bounds.min.y, bounds.max.y]) {
        for (const z of [bounds.min.z, bounds.max.z]) {
          corner.set(x, y, z).project(camera)
          const cssX = ((corner.x + 1) * canvasRect.width) / 2
          const cssY = ((1 - corner.y) * canvasRect.height) / 2
          left = Math.min(left, cssX)
          right = Math.max(right, cssX)
          top = Math.min(top, cssY)
          bottom = Math.max(bottom, cssY)
        }
      }
    }
    return {
      id,
      x: left + canvasRect.left,
      y: top + canvasRect.top,
      width: right - left,
      height: bottom - top,
    }
  }

  return {
    draw,
    targets() {
      return [
        target('giver-face', giver.head),
        target('receiver-face', receiver.head),
        target('star', star),
        target('giver-hand', giver.palm),
        target('receiver-hand', receiver.palm),
      ]
    },
    capture(pose: Pose, previous: Pose) {
      size(1080, 1920, 1)
      try {
        poseScene(pose)
        renderer.render(scene, camera)
        return canvas.toDataURL('image/png')
      } finally {
        size(width, height, pixelRatio)
        draw(previous)
      }
    },
  }
}
