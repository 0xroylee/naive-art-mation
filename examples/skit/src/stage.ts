import {
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { alignSockets, bindRig, socket } from './rig'
import type { sample } from './script'

type Pose = ReturnType<typeof sample>

export async function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const camera = new PerspectiveCamera(42, 1, 0.1, 25)
  camera.position.set(0.14, 1.25, 2.05)
  camera.lookAt(0.14, 1.21, 0)
  const scene = new Scene()
  scene.background = new Color('#cfb78e')
  scene.add(new HemisphereLight(0xffebca, 0x4a2e25, 2.2))
  const key = new DirectionalLight(0xffe5bb, 2.6)
  key.position.set(-2, 4, 3)
  scene.add(key)

  function slab(dimensions: [number, number, number], center: [number, number, number], color: string) {
    const mesh = new Mesh(new BoxGeometry(...dimensions), new MeshStandardMaterial({ color, roughness: 0.8 }))
    mesh.position.set(...center)
    scene.add(mesh)
  }
  slab([8, 2, 0.12], [0, 0.48, -0.76], '#657968')
  slab([2.25, 0.07, 0.57], [0, 0.756, 0.51], '#9a694c')
  slab([2.25, 0.8, 0.1], [0, 0.34, 0.75], '#503d33')
  slab([2.25, 0.025, 0.05], [0, 0.71, 0.815], '#bb8e60')

  const loader = new GLTFLoader()
  const [clerk, cup] = await Promise.all(
    ['clerk', 'cup'].map(
      async (id) => (await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + id + '.glb')).scene,
    ),
  )
  scene.add(clerk, cup)
  const rig = bindRig(clerk, {
    Head: { at: [0, 1.25, 0.002], parts: ['head'] },
    EyeL: { parent: 'Head', at: [-0.062, 0.191, 0.137], parts: ['pupil_l'] },
    EyeR: { parent: 'Head', at: [0.064, 0.191, 0.137], parts: ['pupil_r'] },
    EyeWhites: { parent: 'Head', at: [0, 0, 0], parts: ['eye_l', 'eye_r'] },
    ClosedLids: { parent: 'Head', at: [0, 0, 0], parts: ['lid_l', 'lid_r'] },
    Whisker: { parent: 'Head', at: [0, 0.11, 0.127], parts: ['moustache_l', 'moustache_r'] },
    Shoulder: { at: [0.245, 1.2, 0.03], parts: ['near_shoulder'] },
    Elbow: { parent: 'Shoulder', at: [0.12, -0.25, 0.11], parts: ['near_forearm'] },
    Wrist: { parent: 'Elbow', at: [-0.058, -0.056, 0.118], parts: ['near_hand'] },
    Tie: { at: [0, 0, 0], parts: ['tie_clean', 'tie_wet'] },
  })
  const grip = socket(rig.joint('Wrist'), [-0.017, 0.001, 0.042])
  const contact = socket(cup, [0.132, 0.102, 0], [0, Math.PI, 0])
  const approach = new Quaternion()
  const rest = new Vector3(0.45, 0.791, 0.39)
  const aligned = new Vector3()
  const drops = new Group()
  drops.position.set(0.45, 0.96, 0.39)
  const tea = new MeshStandardMaterial({ color: '#7e3c1d', roughness: 0.4 })
  const dropsAt = Array.from({ length: 7 }, (_, i) => {
    const drop = new Mesh(new SphereGeometry(0.015 + (i % 3) * 0.004, 8, 6), tea)
    drops.add(drop)
    return drop
  })
  scene.add(drops)

  let renderWidth = 0
  let renderHeight = 0
  let renderRatio = 1
  function size(width: number, height: number, ratio: number) {
    if (width === renderWidth && height === renderHeight && ratio === renderRatio) return
    renderWidth = width
    renderHeight = height
    renderRatio = ratio
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.fov = Math.max(40, (2 * Math.atan(0.275 / camera.aspect) * 180) / Math.PI)
    camera.updateProjectionMatrix()
  }

  function poseScene(pose: Pose) {
    rig.joint('Head').rotation.set(pose.flinch * -0.14, pose.head * 0.23, pose.flinch * 0.09)
    rig.joint('EyeL').position.x = -0.062 + pose.gaze * 0.017
    rig.joint('EyeR').position.x = 0.064 + pose.gaze * 0.017
    rig.joint('EyeL').visible = !pose.blink
    rig.joint('EyeR').visible = !pose.blink
    rig.joint('EyeWhites').visible = !pose.blink
    rig.joint('ClosedLids').visible = pose.blink
    rig.joint('Whisker').position.y = 0.11 + pose.flinch * 0.026
    rig.joint('Shoulder').rotation.z = pose.shoulder * -0.16 + pose.flinch * 0.21
    rig.joint('Elbow').rotation.x = pose.grip * -0.32
    rig.part('tie_clean').visible = !pose.wet
    rig.part('tie_wet').visible = pose.wet

    cup.position.copy(rest)
    const tilt = pose.spill * 1.27
    cup.rotation.set(0, Math.PI, -tilt)
    cup.position.x -= pose.spill * 0.085
    // The tilted cup can rest on its foot or on the outside of the handle.
    // The handle is an elliptical arc with a round cross-section in cup.sculta.
    const sin = Math.sin(tilt)
    const cos = Math.cos(tilt)
    const handle = 0.069 * sin - 0.101 * cos + Math.hypot(0.052 * sin, 0.048 * cos) + 0.012
    cup.position.y += Math.max(0.05 * sin, handle)
    if (pose.grip > 0) {
      approach.copy(cup.quaternion)
      alignSockets(cup, contact, grip)
      aligned.copy(cup.position)
      cup.position.copy(rest).lerp(aligned, pose.grip)
      cup.quaternion.copy(approach.slerp(cup.quaternion, pose.grip))
    }

    drops.visible = pose.spill > 0 && pose.spill < 1
    for (const [i, drop] of dropsAt.entries()) {
      const progress = pose.spill * (0.7 + i * 0.05)
      drop.position.set(
        -progress * (0.28 + i * 0.016),
        Math.sin(progress * Math.PI) * (0.16 + i * 0.014),
        -progress * (0.12 + i * 0.024),
      )
    }
  }

  let width = 0
  let height = 0
  const pixelRatio = Math.min(devicePixelRatio, 2)
  function draw(pose: Pose) {
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) {
      width = canvas.clientWidth
      height = canvas.clientHeight
      size(width, height, pixelRatio)
    }
    poseScene(pose)
    renderer.render(scene, camera)
  }

  function bounds(id: string, target: Object3D) {
    const box = new Box3().setFromObject(target, true)
    const rect = canvas.getBoundingClientRect()
    let left = Infinity
    let top = Infinity
    let right = -Infinity
    let bottom = -Infinity
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          const point = new Vector3(x, y, z).project(camera)
          const px = rect.left + ((point.x + 1) * rect.width) / 2
          const py = rect.top + ((1 - point.y) * rect.height) / 2
          left = Math.min(left, px)
          top = Math.min(top, py)
          right = Math.max(right, px)
          bottom = Math.max(bottom, py)
        }
      }
    }
    return { id, x: left, y: top, width: right - left, height: bottom - top }
  }

  return {
    draw,
    inspect(pose: Pose) {
      draw(pose)
      return [
        bounds('pupil-l', rig.part('pupil_l')),
        bounds('pupil-r', rig.part('pupil_r')),
        bounds('grip', rig.part('near_hand')),
        bounds('cup', cup),
        ...(pose.wet ? [bounds('wet-tie', rig.part('tie_wet'))] : []),
      ]
    },
    capture(pose: Pose, restore = true) {
      size(1080, 1920, 1)
      try {
        poseScene(pose)
        renderer.render(scene, camera)
        return canvas.toDataURL('image/png')
      } finally {
        if (restore) {
          size(width, height, pixelRatio)
          renderer.render(scene, camera)
        }
      }
    },
  }
}
