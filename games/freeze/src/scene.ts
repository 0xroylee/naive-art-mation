import * as T from 'three'
import {
  bindBones,
  canvasTexture,
  eyeBoxes,
  loadActor,
  loadModel,
  microLife,
  offAxis,
  overlay,
  pictureInPicture,
  sampleCue,
} from '@naive-art-mation/stage'
import plan from './plan.json'
import { duration } from './rules.ts'

// A glass partition with illuminated slats and a painted bay number.
function corridor(scene: T.Scene, h: number) {
  const wall = canvasTexture(1024, 1024, (c) => {
    const gradient = c.createLinearGradient(0, 0, 1024, 256)
    gradient.addColorStop(0, '#1cd4d0')
    gradient.addColorStop(0.42, '#135063')
    gradient.addColorStop(0.7, '#131833')
    gradient.addColorStop(1, '#702838')
    c.fillStyle = gradient
    c.fillRect(0, 0, 1024, 1024)
    for (let y = 0; y < 1024; y += 46) {
      c.fillStyle = '#04091fb0'
      c.fillRect(0, y, 405, 31)
      c.fillStyle = '#95ffff77'
      c.fillRect(0, y + 42, 405, 3)
    }
    c.fillStyle = '#060d1c'
    c.fillRect(357, 0, 48, 1024)
    c.fillStyle = '#de8293'
    c.font = 'bold 114px Arial'
    c.fillText('07', 595, 493)
    c.shadowBlur = 32
    c.shadowColor = '#ff2040'
    c.fillStyle = '#ff7176'
    c.fillRect(752, 0, 14, 1024)
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(1.45, 1.45), new T.MeshBasicMaterial({ map: wall }))
  mesh.position.set(0, h, -1)
  mesh.rotation.z = -0.032
  scene.add(mesh)
}

function light(scene: T.Scene, color: number, power: number, x: number, y: number, z: number) {
  const lamp = new T.DirectionalLight(color, power)
  lamp.position.set(x, y, z)
  scene.add(lamp)
}

async function terminal() {
  const hand = await loadModel('./hand.glb')
  const { bone, aim } = bindBones(hand)
  const at = (key: string) => bone(key + '_r').getWorldPosition(new T.Vector3())
  function basis(forward: T.Vector3, across: T.Vector3) {
    const z = forward.normalize()
    const x = across.cross(z).normalize()
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x), z))
  }
  const base = basis(at('middle_01').sub(at('hand')), at('index_01').sub(at('pinky_01')))
  const pose = basis(new T.Vector3(-0.83, 0.5, -0.23), new T.Vector3(0.48, 0.85, 0.32))
  hand.quaternion.copy(pose.multiply(base.invert()))
  hand.scale.setScalar(0.76)
  hand.position.copy(new T.Vector3(0.009, 0.044, -0.025).sub(at('index_01')))
  hand.traverse((o) => {
    if (o instanceof T.SkinnedMesh) {
      o.frustumCulled = false
      o.material.side = T.DoubleSide
    }
  })
  for (const [i, name] of ['index', 'middle', 'ring', 'pinky'].entries()) {
    aim(name + '_01_r', -1, 0.21 - i * 0.06, 0.13)
    aim(name + '_02_r', -1, 0.07, 0.38)
    aim(name + '_03_r', i === 1 || i === 2 ? 0.38 : -0.8, -0.08, 1)
  }
  const panel = overlay(0.076, 0.126)
  const feed = pictureInPicture(384, 144)
  const caseTexture = canvasTexture(380, 630, (c) => {
    c.fillStyle = '#192533'
    c.fillRect(0, 0, 380, 630)
    c.strokeStyle = '#596470'
    c.lineWidth = 4
    c.strokeRect(2, 2, 376, 626)
    c.fillStyle = '#090f15'
    c.fillRect(12, 23, 356, 144)
    for (let x = 21; x <= 350; x += 12) {
      c.fillStyle = x % 36 === 21 ? '#43626b' : '#31434e'
      c.fillRect(x, 181, 5, 50)
    }
    c.strokeStyle = '#81ffdc'
    c.lineWidth = 3
    c.beginPath()
    for (let x = 21; x < 350; x++) {
      const d = ((x - 11) % 100) - 46
      const y = 206 + 18 * Math.sin(d * 0.38) * Math.exp((-d * d) / 115)
      c.lineTo(x, y)
    }
    c.stroke()
  })
  const glass = new T.Mesh(new T.PlaneGeometry(0.076, 0.126), new T.MeshBasicMaterial({ map: caseTexture }))
  const screen = new T.Mesh(
    new T.PlaneGeometry(0.069, 0.026),
    new T.MeshBasicMaterial({ map: feed.target.texture }),
  )
  glass.position.z = 0.0003
  screen.position.set(0, 0.044, 0.0006)
  panel.scene.add(glass, screen, hand)
  light(panel.scene, 0xffe2bc, 2.05, -1, 1, 0.9)
  light(panel.scene, 0xff5368, 2.4, 1, 0, -0.5)
  panel.scene.add(new T.HemisphereLight(0xffe9e1, 0x384058, 0.55))
  function thumb(press: number) {
    aim('thumb_01_r', 0.78 - 0.83 * press, 0.36, 1)
    aim('thumb_02_r', -0.78, -0.3 + 0.18 * press, 0.58 - 0.39 * press)
    aim('thumb_03_r', -1, -0.03, -0.22)
    bone('thumb_03_r').rotateY(-0.7)
  }
  return { panel, thumb, feed }
}

export async function createScene(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
  const [actor, { panel, thumb, feed }] = await Promise.all([loadActor(plan.actor), terminal()])
  const scene = new T.Scene()
  scene.add(actor.model)
  const h = actor.eyes.y
  corridor(scene, h)
  scene.background = new T.Color(0x0a1528)
  const camera = new T.PerspectiveCamera(plan.camera.fov, 1, 0.01, 6)
  const cctv = new T.PerspectiveCamera(14, 384 / 144, 0.01, 5)
  const away = new T.Vector3(-2, h, 0.8)
  light(scene, 0x99f1ff, 2.45, -1, 0.42, 0.52)
  light(scene, 0xff3146, 4.3, 0.95, 0.32, -0.7)
  light(scene, 0x87ffff, 2.5, -0.6, 0.57, -0.77)
  light(scene, 0xffceac, 0.91, 0.1, -0.18, 1)
  scene.add(new T.HemisphereLight(0x6276a2, 0x322338, 0.23))
  let bounds = canvas.getBoundingClientRect()
  function resize() {
    bounds = canvas.getBoundingClientRect()
    const { width, height } = bounds
    const dpr = Math.min(devicePixelRatio, 1.65, 1440 / height)
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr))
      renderer.setSize(Math.round(width * dpr), Math.round(height * dpr), false)
    camera.aspect = width / height
    offAxis(camera, 0.018, 0.19)
    const span = 0.076 / 0.62
    panel.resize(-span * 0.5, 0.063 + ((span * height) / width) * 0.6, span, (span * height) / width)
  }
  resize()
  const key = { ...plan.cues[0] }
  const life = microLife(0)
  const gaze = { from: away, head: 0, left: 0, right: 0, pitch: 0, roll: 0, drift: 0 }
  const face = { eyeBlinkLeft: 0, eyeBlinkRight: 0, mouthSmileLeft: 0, mouthSmileRight: 0 }
  function draw(ms: number, score: number, pressure: number, caught: boolean) {
    const t = (ms % duration) / 1000
    const { breath, saccade } = microLife(t, false, life)
    sampleCue(plan.cues, t, key)
    const turn = caught ? 1 : T.MathUtils.clamp((key.yaw + 0.44) / 0.44, 0, 1)
    actor.model.position.y = breath * 0.002
    actor.model.rotation.y = caught ? 0 : key.yaw
    camera.position.set(
      0.007 * turn - 0.036 * (1 - turn),
      h + 0.009,
      plan.camera.distance - 0.00065 * score - (caught ? 0.072 : 0),
    )
    gaze.left = gaze.right = gaze.head = turn
    gaze.pitch = key.pitch
    gaze.roll = key.roll
    gaze.drift = saccade
    actor.lookAt(camera.position, gaze)
    face.eyeBlinkLeft = face.eyeBlinkRight = key.blink
    face.mouthSmileLeft = face.mouthSmileRight = key.smile
    actor.expression('relaxed', face, turn)
    cctv.position.set(-0.185, h + 0.054, 0.345)
    cctv.lookAt(-0.062 * (1 - turn) + 0.021 * turn, h - 0.005, 0.084)
    feed.render(renderer, scene, cctv)
    renderer.render(scene, camera)
    thumb(pressure)
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(panel.scene, panel.camera)
    renderer.autoClear = true
  }
  return { draw, resize, eyes: () => eyeBoxes(actor, camera, bounds) }
}
