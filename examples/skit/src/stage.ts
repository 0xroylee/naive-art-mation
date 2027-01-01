import {
  Box3,
  Group,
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
import { dressCounter } from './counter'
import { paintClassic } from './paint'
import { alignSockets, bindRig, socket } from './rig'
import type { sample } from './script'

type Pose = ReturnType<typeof sample>

export async function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const camera = new PerspectiveCamera(42, 1, 0.1, 25)
  camera.position.set(0.095, 1.34, 2.55)
  camera.lookAt(0.095, 1.175, 0)
  const scene = new Scene()
  dressCounter(scene, renderer)

  const loader = new GLTFLoader()
  const [clerk, cup] = await Promise.all(
    ['clerk', 'cup'].map(
      async (id) => (await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + id + '.glb')).scene,
    ),
  )
  for (const model of [clerk, cup]) {
    paintClassic(model)
    scene.add(model)
  }
  const rig = bindRig(clerk, {
    Head: { at: [0, 1.286, 0], parts: ['head'] },
    EyeL: { parent: 'Head', at: [-0.043, 0.174, 0.119], parts: ['pupil_l', 'spark_l'] },
    EyeR: { parent: 'Head', at: [0.061, 0.174, 0.119], parts: ['pupil_r', 'spark_r'] },
    EyeWhites: { parent: 'Head', at: [0, 0, 0], parts: ['eye_l', 'eye_r'] },
    ClosedLids: { parent: 'Head', at: [0, 0, 0], parts: ['lid_l', 'lid_r'] },
    Shoulder: { at: [0.155, 1.16, 0], parts: ['near_shoulder'] },
    Elbow: { parent: 'Shoulder', at: [0.094, -0.197, 0.097], parts: ['near_forearm'] },
    Wrist: { parent: 'Elbow', at: [-0.004, -0.051, 0.178], parts: ['near_hand'] },
    Tie: { at: [0, 0, 0], parts: ['tie_clean', 'tie_wet'] },
  })
  // Preserve the original paint, roughness and tea stain. Only the five cloth surfaces change.
  const ties = Object.entries({
    tie_face: '#44559c',
    tie_knot: '#5869af',
    tie_flute: '#7280bf',
    tie_damp_face: '#2a3365',
    tie_damp_knot: '#394583',
  }).map(([name, color]) => {
    const mesh = rig.joint('Tie').getObjectByName(name)
    if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial)) {
      throw Error('Expected painted tie mesh: ' + name)
    }
    const indigo = mesh.material.clone()
    indigo.color.set(color)
    return { mesh, vermilion: mesh.material, indigo }
  })
  const grip = socket(rig.joint('Wrist'), [0.02, -0.003, 0.044])
  const contact = socket(cup, [0.132, 0.102, 0], [0, Math.PI, 0])
  const approach = new Quaternion()
  const rest = new Vector3(0.39, 0.791, 0.36)
  const aligned = new Vector3()
  const drops = new Group()
  drops.position.set(0.39, 0.96, 0.36)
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
    camera.fov = Math.max(34, (2 * Math.atan(0.19 / camera.aspect) * 180) / Math.PI)
    camera.updateProjectionMatrix()
  }

  function poseScene(pose: Pose) {
    rig.joint('Head').rotation.set(pose.flinch * -0.14, pose.head * 0.23, pose.flinch * 0.09)
    // Carry the tiny lacquer glints with the pupils along the curved whites.
    for (const side of [-1, 1]) {
      const eye = rig.joint(side < 0 ? 'EyeL' : 'EyeR')
      eye.position.set(
        side * 0.053 - 0.003 + pose.gaze * 0.019,
        0.178 - pose.gaze * 0.004,
        0.12 - pose.gaze * 0.003,
      )
      eye.visible = !pose.blink
    }
    rig.joint('EyeWhites').visible = !pose.blink
    rig.joint('ClosedLids').visible = pose.blink
    const shoulder = rig.joint('Shoulder')
    shoulder.position.y = 1.16 + 0.043 * (1 - pose.shoulder)
    shoulder.rotation.z = pose.shoulder * -0.14 + pose.flinch * 0.24
    shoulder.rotation.y = -pose.spill * 0.38
    rig.joint('Elbow').rotation.x = pose.grip * -0.42 - pose.spill * 0.76
    for (const part of ties) part.mesh.material = part[pose.tie]
    rig.part('tie_clean').visible = !pose.wet
    rig.part('tie_wet').visible = pose.wet

    cup.position.copy(rest)
    const tilt = pose.spill * 1.27 - 0.48 * Math.sin(Math.PI * Math.min(1, pose.spill * 2.5))
    cup.rotation.set(0, Math.PI, -tilt)
    cup.position.x -= pose.spill * 0.085
    // The tilted cup can rest on its foot or on the outside of the handle.
    // The handle is an elliptical arc with a round cross-section in cup.sculta.
    const sin = Math.sin(tilt)
    const cos = Math.cos(tilt)
    const handle = 0.069 * sin - 0.101 * cos + Math.hypot(0.052 * sin, 0.048 * cos) + 0.012
    cup.position.y += Math.max(0.05 * Math.abs(sin), handle)
    if (pose.grip > 0) {
      approach.copy(cup.quaternion)
      alignSockets(cup, contact, grip)
      aligned.copy(cup.position)
      cup.position.copy(rest).lerp(aligned, pose.grip)
      cup.quaternion.copy(approach.slerp(cup.quaternion, pose.grip))
    }

    drops.visible = pose.spill > 0 && pose.spill < 1
    for (const [i, drop] of dropsAt.entries()) {
      const progress = pose.spill
      drop.position.set(
        -progress * (0.36 + i * 0.009),
        0.135 * progress + 4 * progress * (1 - progress) * (0.113 + i * 0.015),
        -progress * (0.16 + i * 0.01),
      )
    }
  }

  let width = 0
  let height = 0
  const pixelRatio = Math.min(devicePixelRatio, 2)
  let previous: Pose | undefined
  function draw(pose: Pose) {
    // A held pose needs no new shadow pass. A resize always redraws the stage.
    const resized = canvas.clientWidth !== width || canvas.clientHeight !== height
    if (
      !resized &&
      previous &&
      (Object.keys(pose) as (keyof Pose)[]).every((key) => previous?.[key] === pose[key])
    )
      return
    previous = pose
    if (resized) {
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
      previous = undefined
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
