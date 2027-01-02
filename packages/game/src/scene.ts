import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { performancePose } from './art'
import type { Player } from './main'
import type { Round } from './rules'

const dark = 0x311b3c
const white = 0xfffceb
const coral = 0xff483d
const sphere = new T.SphereGeometry(1, 24, 16)
const cone = new T.ConeGeometry(1, 2, 16)

class Part extends T.Object3D {
  constructor(
    readonly tint: T.Color,
    readonly pointed: boolean,
  ) {
    super()
  }
}

// Keep articulated joints on the CPU. Submit just two batches, excluding imported assets.
function batchParts(rig: T.Group, scene: T.Scene) {
  const material = new T.MeshStandardMaterial()
  function batch(geometry: T.BufferGeometry, pointed: boolean) {
    let count = 0
    rig.traverse((node) => {
      if (node instanceof Part && node.pointed === pointed) count++
    })
    const mesh = new T.InstancedMesh(geometry, material, count)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    const colors: T.Color[] = []
    return { mesh, colors }
  }
  const round = batch(sphere, false)
  const tips = batch(cone, true)
  function submit(node: T.Object3D) {
    if (!(node instanceof Part)) return
    const { mesh, colors } = node.pointed ? tips : round
    // Tints are fixed. Only a visibility change can put a different part in a slot.
    if (colors[mesh.count] !== node.tint) {
      colors[mesh.count] = node.tint
      mesh.setColorAt(mesh.count, node.tint)
      mesh.instanceColor!.needsUpdate = true
    }
    mesh.setMatrixAt(mesh.count++, node.matrixWorld)
  }
  return () => {
    round.mesh.count = tips.mesh.count = 0
    rig.updateMatrixWorld()
    rig.traverseVisible(submit)
    round.mesh.instanceMatrix.needsUpdate = true
    tips.mesh.instanceMatrix.needsUpdate = true
  }
}

function shape(
  group: T.Group,
  color: number,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  angle = 0,
  pointed = false,
) {
  const mesh = new Part(new T.Color(color), pointed)
  mesh.position.set(x, y, z)
  mesh.scale.set(width, height, depth)
  mesh.rotation.z = angle
  group.add(mesh)
  return mesh
}

type Pose = ReturnType<typeof performancePose>

function pivot(parent: T.Group, x: number, y: number, z: number) {
  const joint = new T.Group()
  joint.position.set(x, y, z)
  parent.add(joint)
  return joint
}

function monster(head: T.Group) {
  shape(head, coral, 0, 0, 0, 150, 120, 86)
  const jaw = pivot(head, 0, 9, 88)
  shape(jaw, dark, 0, -55, 0, 117, 60, 17)
  shape(jaw, 0xff356a, 0, -90, 14, 66, 17, 7)
  const sides = [-1, 1].map((s) => {
    shape(head, 0xffbf29, s * 110, 96, -12, 36, 59, 38, -s * 0.51, true)
    shape(head, 0xdd2432, s * 124, -13, -4, 45, 58, 46)
    shape(head, 0xff8890, s * 110, 17, 66, 20, 10, 7, s * 0.19)
    shape(head, 0x932135, s * 11, 18, 92, 5, 7, 4, s * 0.34)
    const paw = pivot(head, s * 143, -72, 68)
    shape(paw, 0xde2333, 0, 10, -18, 36, 37, 25)
    for (let i = 0; i < 3; i++) {
      const x = s * (19 + i * 35)
      shape(jaw, white, x, -9 - i * i * 5, 18, 16, i === 2 ? 24 : 17, 9, Math.PI + s * 0.08, true)
      shape(jaw, white, x, -100 + i * i * 5, 18, 14, 13, 8, 0, true)
      shape(paw, coral, s * (i - 1) * 21, i === 1 ? -5 : 0, 0, 14, 24, 18)
    }
    const eye = pivot(head, s * 51, 58, 74)
    shape(eye, white, 0, 0, 0, 43, 43, 30)
    const pupil = pivot(eye, 0, -8, 30)
    shape(pupil, dark, 0, 0, 0, 19, 23, 9)
    shape(pupil, white, -5, 8, 9, 6, 6, 3)
    shape(pupil, white, 6, -7, 9, 3, 3, 2)
    const brow = shape(eye, dark, 0, 36, 27, 36, 8, 7)
    const cross = pivot(eye, 0, 0, 32)
    for (const sign of [-1, 1]) shape(cross, dark, 0, 0, 0, 26, 6, 5, sign * 0.8)
    return (t: number, p: Pose) => {
      const { beat, windup, recoil, extension, gaze } = p
      const locked = beat === 'lock',
        caught = beat === 'caught',
        safe = beat === 'safe'
      eye.scale.y = caught ? 0.72 : 1 - 0.15 * windup + 0.13 * recoil
      pupil.position.x = (gaze - 0.5) * 39 - s * 4
      pupil.position.y = caught ? -5 : -11
      pupil.scale.setScalar(caught ? 1.12 : 1 - 0.3 * recoil - 0.15 * windup)
      pupil.visible = !safe
      cross.visible = safe
      brow.rotation.z = s * (locked ? 0.44 : caught ? 0.12 : -0.27)
      brow.position.y = locked ? 26 : safe ? 40 : 43 + recoil * 5
      paw.rotation.z = s * (0.18 + 0.5 * recoil - 0.38 * windup)
      paw.position.y = -67 + Math.sin(t * 6 + s) * 6 + windup * 20 + recoil * 35 - extension * 12
    }
  })
  return (h: number, t: number, p: Pose) => {
    const { gaze, windup, recoil, extension, beat } = p
    const safe = beat === 'safe'
    const idle = beat === 'chase' ? 1 : 0
    const reach = (gaze - 0.5) * 2
    const stretch = 1 + 0.08 * windup - 0.14 * extension - 0.09 * recoil
    head.scale.set(1 - 0.06 * windup + 0.055 * extension, (h / 800) * stretch, 1)
    head.position.set(
      8 * idle * Math.sin(t * 2) + reach * 12,
      (h / 800) * (100 + idle * 4 * Math.cos(t * 4) + windup * 18 - extension * 26 + recoil * 27),
      0,
    )
    head.rotation.y = reach * 0.14
    head.rotation.z = safe ? -0.15 : idle * 0.035 * Math.cos(t * 3) + 0.13 * recoil
    jaw.scale.y = safe ? 0.32 : 1 + 0.045 * idle * Math.sin(t * 7) - 0.25 * windup - 0.33 * recoil
    jaw.scale.x = safe ? 0.47 : 1 - 0.2 * windup - 0.24 * recoil
    for (const side of sides) side(t, p)
  }
}

export function fitModel(hero: T.Group, model: T.Group, animations: T.AnimationClip[]) {
  const box = new T.Box3().setFromObject(model, true)
  const size = box.getSize(new T.Vector3())
  const scale = Math.min(80 / size.x, 100 / size.y, 100 / size.z)
  if (box.isEmpty() || !Number.isFinite(scale) || !scale) throw Error('No visible player geometry')
  const offset = new T.Group()
  offset.scale.setScalar(scale)
  offset.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-scale)
  offset.position.y = -box.min.y * scale
  offset.add(model)
  hero.add(offset)
  const mixer = new T.AnimationMixer(model)
  const clip = animations.find((a) => /run|walk/i.test(a.name)) ?? animations[0]
  if (clip) mixer.clipAction(clip).play()
  return (time: number) => {
    if (clip) mixer.setTime(time)
  }
}

async function character(hero: T.Group, asset: Player) {
  if (asset?.kind === 'glb') {
    const glb = await new GLTFLoader().loadAsync(asset.url)
    return fitModel(hero, glb.scene, glb.animations)
  }
  if (asset) {
    const map = await new T.TextureLoader().loadAsync(asset.url)
    map.colorSpace = T.SRGBColorSpace
    const { width, height } = map.image as HTMLImageElement
    const scale = Math.min(80 / width, 100 / height)
    const plane = new T.Mesh(
      new T.PlaneGeometry(width * scale, height * scale),
      new T.MeshBasicMaterial({ map, transparent: true }),
    )
    plane.position.y = (height * scale) / 2
    hero.add(plane)
    return () => {}
  }

  const face = pivot(hero, 0, 55, 0)
  shape(hero, 0xffbd15, 0, 24, 0, 20, 21, 16)
  const scarf = shape(hero, 0xff243a, -27, 32, -8, 22, 7, 5, -0.2)
  shape(hero, 0xff1b2b, 0, 36, 0, 23, 9, 18)
  shape(face, white, 0, 0, 0, 32, 26, 25)
  const mouth = shape(face, dark, 0, -8, 25, 4, 4, 3)
  const sides = [-1, 1].map((s) => {
    const ear = pivot(face, s * 12, 15, 0)
    shape(ear, white, 0, 11, 0, 10, 24, 8)
    shape(ear, 0xff8a92, 0, 11, 6, 6, 18, 4)
    const eye = shape(face, dark, s * 12, 1, 24, 4.5, 7, 4)
    const glint = shape(face, white, s * 12 - 1, 3, 28, 1.6, 2, 1)
    const smile = shape(face, dark, s * 9, 1, 24, 5, 2, 4, s * 0.65)
    shape(face, 0xff8386, s * 20, -6, 19, 5, 3, 3)
    const hand = shape(hero, white, s * 20, 24, 12, 9, 11, 10)
    const foot = shape(hero, white, s * 12, 10, 3, 11, 11, 14)
    return (t: number, p: Pose, lean: number) => {
      const caught = p.beat === 'caught',
        safe = p.beat === 'safe'
      const stride = caught || safe ? s : Math.sin(t * 16) * s
      ear.rotation.z = lean * 0.6 - s * (caught ? 1.37 : safe ? 0.65 : 0.23 + 0.14 * stride + 0.45 * p.recoil)
      smile.visible = safe
      eye.position.x = s * (safe ? 15 : 12)
      eye.rotation.z = s * (caught ? 0.7 : safe ? -0.65 : 0)
      eye.scale.set(safe ? 5 : caught ? 7 : 4.5, safe || caught ? 2.5 : p.beat === 'lock' ? 9 : 7, 4)
      glint.visible = !caught && !safe
      hand.position.set(
        s * (safe ? 31 : caught ? 20 : 21 + 5 * p.recoil),
        safe ? 45 : caught ? 44 : 25 - 6 * stride,
        caught ? 26 : 12,
      )
      foot.position.set(s * (safe ? 16 : 12), 10 + 6 * stride, 5 + 9 * stride)
    }
  })
  return (t: number, p: Pose, lean: number) => {
    mouth.scale.y = p.beat === 'caught' ? 8 : p.beat === 'lock' ? 6 : 3
    mouth.scale.x = p.beat === 'safe' ? 6 : 4
    if (p.beat === 'safe') mouth.scale.y = 5
    face.rotation.z = -lean * 0.14 + 0.13 * p.recoil
    scarf.rotation.z = -0.22 + 0.21 * Math.sin(t * 15)
    for (const side of sides) side(t, p, lean)
  }
}

export async function createScene(canvas: HTMLCanvasElement, asset: Player) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new T.Scene()
  if (asset?.kind === 'glb') {
    const room = new RoomEnvironment()
    const generator = new T.PMREMGenerator(renderer)
    try {
      scene.environment = generator.fromScene(room).texture
    } finally {
      room.dispose()
      generator.dispose()
    }
  }
  const camera = new T.OrthographicCamera(-200, 200, 400, -400, 0.1, 2000)
  camera.position.z = 700
  const light = new T.DirectionalLight(0xfff7de, 2.4)
  light.position.set(-3, 6, 5)
  const beast = new T.Group(),
    hero = new T.Group()
  scene.add(light, new T.HemisphereLight(0xffffff, 0xffb4c7, 1.85))
  const rig = new T.Group()
  rig.add(beast)
  if (asset) scene.add(hero)
  else rig.add(hero)
  const chase = monster(beast)
  const attack = new T.Group()
  rig.add(attack)
  const lash = shape(attack, 0xff3465, 0, 0, 135, 24, 1, 18)
  const tip = pivot(attack, 0, 0, 147)
  shape(tip, 0xff3465, 0, 0, 0, 26, 19, 16)
  shape(tip, 0xffa3b4, -8, 4, 14, 8, 4, 3, 0.4)
  const root = new T.Vector3()
  const sparks = [-1, 1].flatMap((s) =>
    [0, 1, 2].map((i) =>
      shape(tip, 0xffeb66, s * (37 + i * 4), 29 - i * 21, 142, 5, 13, 4, -s * (0.72 + i * 0.54)),
    ),
  )
  const run = await character(hero, asset)
  const submit = batchParts(rig, scene)
  function resize(width: number, height: number, h: number, ratio: number) {
    renderer.setDrawingBufferSize(width, height, ratio)
    camera.top = h / 2
    camera.bottom = -h / 2
    camera.updateProjectionMatrix()
  }
  function draw(h: number, t: number, g: Round) {
    const pose = performancePose(g)
    const { beat, extension, gaze, recoil } = pose
    const safe = beat === 'safe',
      caught = beat === 'caught'
    chase(h, t, pose)
    attack.visible = extension > 0
    if (attack.visible) {
      // Keep the tongue attached to the moving jaw, but land in the lane fixed by the rules.
      beast.localToWorld(root.set(0, -68, 107))
      const dx = ((gaze - 0.5) * 400 - root.x) * extension
      const dy = (root.y + h * 0.23) * extension
      lash.rotation.z = Math.atan2(dx, dy)
      lash.scale.y = Math.hypot(dx, dy) / 2 + 15
      lash.position.set(root.x + dx / 2, root.y - dy / 2, 135)
      tip.position.set(root.x + dx, root.y - dy, 147)
      for (const ray of sparks) ray.visible = extension > 0.94
    }
    const lean = T.MathUtils.clamp((g.goal - g.x) * 5, -1, 1)
    const hop = safe ? 44 : caught ? 10 : recoil * 17 + Math.abs(Math.sin(t * 16)) * 4
    hero.position.set(400 * g.x - 200, -h * 0.233 + hop, 220)
    hero.rotation.z = caught
      ? g.x < 0.5
        ? -0.18
        : 0.18
      : safe
        ? (g.x - 0.5) * 0.25
        : -lean * 0.16 + Math.sin(t * 16) * 0.04
    hero.rotation.y = safe || caught ? 0 : lean * 0.28
    hero.scale.y = caught ? 0.72 : 1 + 0.08 * recoil
    run(t, pose, lean)
    submit()
    renderer.render(scene, camera)
  }
  return { draw, resize }
}
