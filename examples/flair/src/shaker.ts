import { Box3, MathUtils, OrthographicCamera, Scene, Vector3, WebGLRenderer, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { paintCast } from './paint'
import { dressCounter } from './counter'
import { bind } from './stage'
import { soundtrackUrl, type FoleyCue } from './foley'
import { shake } from './shake'

const canvas = document.querySelector('canvas')!
const renderer = new WebGLRenderer({ canvas, antialias: true })
const scene = new Scene()
dressCounter(scene, renderer)
const camera = new OrthographicCamera(-0.47, 0.47, 0.83556, -0.83556, 0.1, 12)
camera.position.set(0, 1.72, 4)
camera.lookAt(0, 1.25, 0)
const loader = new GLTFLoader()
const [body, props] = await Promise.all(
  ['bartender', 'props'].map(async (name) => (await loader.loadAsync('./models/' + name + '.glb')).scene),
)
paintCast(body)
paintCast(props)
const rig = bind(scene, body, props)
rig.pose(1650)
rig.bottle.position.x = -0.373
const { head, tin, lid, left, right, eyes } = rig
const rests = eyes.map(({ pupil, spark }) => [pupil.position.clone(), spark.position.clone()])
const hair = head.getObjectByName('lock')!
const tie = body.getObjectByName('tie_clean')!
const durationMs = 6000
const strokes = [0.8, 3.53]
const { sin, cos, PI } = Math
const smooth = MathUtils.smoothstep
const axis = new Vector3()
function draw(ms: number) {
  const t = (ms % durationMs) / 1000
  const first = smooth(t, 0.26, 0.84) - smooth(t, 2.38, 2.99)
  const second = smooth(t, 2.99, 3.57) - smooth(t, 5.11, 5.69)
  const side = first - second
  const lift = first + second
  const stroke = shake(t - strokes[0]) + shake(t - strokes[1])
  const attention = smooth(t, 0.06, 0.6) - 2 * smooth(t, 2.28, 3.25) + smooth(t, 5.06, 5.68)
  const lean = 0.088 * side + 0.022 * stroke
  body.rotation.z = -lean
  body.position.set(-1.34 * sin(lean), 0.018 * lift + 0.009 * stroke, 0)
  head.rotation.set(0.12 - 0.15 * lift + 0.027 * stroke, 0.24 * attention, 0.17 * side - 0.036 * stroke)
  hair.rotation.z = 0.05 * side + 0.145 * stroke
  tie.rotation.z = -lean - 0.096 * stroke
  const blink = (t > 2.74 && t < 2.87) || (t > 5.63 && t < 5.75)
  eyes.forEach(({ pupil, spark, lid: eyelid, white }, i) => {
    white.visible = pupil.visible = spark.visible = !blink
    eyelid.visible = blink
    const delta = axis.set(0.01 * attention, 0.004 * lift, 0)
    pupil.position.copy(rests[i][0]).add(delta)
    spark.position.copy(rests[i][1]).add(delta)
  })
  // Solve both hands from one rigid tin. The lid stays seated through every reversal.
  const roll = 0.23 + 0.74 * lift - 0.11 * stroke
  axis.set(-sin(roll), cos(roll), 0)
  tin.rotation.z = roll
  tin.position
    .set(0.215 * side, 1.069 + 0.24 * lift + 0.009 * sin((PI * t) / 3), 0.305)
    .addScaledVector(axis, 0.066 * stroke - 0.034)
  lid.quaternion.copy(tin.quaternion)
  lid.position.copy(tin.position).addScaledVector(axis, 0.1)
  left.contact.copy(tin.position).addScaledVector(axis, 0.132)
  right.contact.copy(tin.position).addScaledVector(axis, -0.041)
  for (const arm of [left, right]) {
    arm.shoulder.set(arm === left ? -0.147 : 0.147, 1.177, 0)
    body.localToWorld(arm.shoulder)
    arm.place('CloseHand', arm.contact, roll)
  }
  renderer.render(scene, camera)
}
function bounds(id: string, node: Object3D) {
  const box = new Box3().setFromObject(node, true)
  const rect = canvas.getBoundingClientRect()
  box.applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
  const { min, max } = box
  const height = (rect.height * (max.y - min.y)) / 2
  return {
    id,
    x: rect.x + (rect.width * (min.x + 1)) / 2,
    y: rect.y + (rect.height * (1 - max.y)) / 2,
    width: (rect.width * (max.x - min.x)) / 2,
    height,
  }
}
const beats = { rest: 0, right: 1520, change: 2990, left: 4250, finish: 5800 }
let elapsed = 0
function resize() {
  const width = Math.min(1080, Math.round(canvas.clientWidth * devicePixelRatio))
  renderer.setSize(width, Math.round((width * 16) / 9), false)
  draw(elapsed)
}
resize()
window.addEventListener('resize', resize)
Object.assign(window, {
  naiveitStory: {
    beats: Object.keys(beats),
    takes: [{ id: 'shake', durationMs }],
    inspect(beat: keyof typeof beats) {
      draw(beats[beat])
      return {
        targets: [
          bounds('tin', tin),
          bounds('lid', lid),
          bounds('head', head),
          bounds('left', left.hand),
          bounds('right', right.hand),
        ],
        masks: [],
      }
    },
    soundtrack(id: string) {
      if (id !== 'shake') throw Error('Unknown take ' + id)
      const cues: FoleyCue[] = []
      for (const start of strokes) {
        cues.push({ atMs: start * 1000 - 420, kind: 'whoosh', gain: 0.35 })
        // Five cycles in 1.6 seconds. The ice hits at each reversal.
        for (let i = 0; i < 10; i++) {
          const offset = 80 + 160 * i
          cues.push({
            atMs: start * 1000 + offset,
            kind: i % 2 ? 'clack' : 'clink',
            gain: 0.42 * Math.abs(shake(offset / 1000)),
          })
        }
      }
      return soundtrackUrl(cues, durationMs)
    },
    render(_id: string, ms: number) {
      draw(ms)
      return canvas.toDataURL()
    },
  },
})
if (!new URLSearchParams(location.search).has('naiveit')) {
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  let last = performance.now()
  function tick(now: number) {
    if (playing) {
      elapsed += now - last
      draw(elapsed)
    }
    last = now
    requestAnimationFrame(tick)
  }
  canvas.addEventListener('click', () => {
    playing = !playing
  })
  canvas.addEventListener('keydown', (event) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      canvas.click()
    }
  })
  requestAnimationFrame(tick)
}
