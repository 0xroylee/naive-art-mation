import { aimStream, arc, handoffSpace, parabolicFlight, recoil, sampleKeys } from './choreo'
import { socket } from './socket'
import {
  result,
  cueTime,
  tell,
  finish,
  launch,
  landing,
  cleanKeys,
  spillKeys,
  tinKeys,
  bottleKeys,
  lidKeys,
  gazeKeys,
} from './script'
import {
  Box3,
  Color,
  Group,
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Scene,
  OrthographicCamera,
  WebGLRenderer,
  Vector3,
  type Object3D,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { defaultRecipe, type Recipe } from './recipe'
import { paintCast } from './paint'
import { glove, localPoint, sleeve } from './hands'
import { dressCounter } from './counter'

const names = ['SoftHand', 'CloseHand', 'OfferHand'] as const
function node(parent: Object3D, name: string) {
  const part = parent.getObjectByName(name)
  if (!part) throw Error('Missing carving ' + name)
  return part
}

export function bind(scene: Scene, body: Group, props: Group) {
  scene.add(body, props)
  const head = node(body, 'head')
  node(body, 'tie_wet').visible = false
  node(head, 'lid_l').visible = node(head, 'lid_r').visible = false
  function arm(side: -1 | 1) {
    const shoulder = new Vector3(side * 0.146, 1.176, 0)
    const hand = new Group()
    function piece(name: string) {
      const source = node(body, name)
      return side === -1 ? source.clone() : source
    }
    for (const name of names) {
      const carving = piece(name)
      node(carving, name + 'Socket').visible = node(carving, name + 'Target').visible = false
      hand.add(carving)
    }
    const upper = piece('Upper'),
      elbow = piece('elbow'),
      lower = piece('forearm'),
      cuff = piece('Cuff')
    scene.add(hand, upper, elbow, lower, cuff)
    const solve = sleeve(shoulder, upper, elbow, lower, cuff, {
      length: 0.202,
      cuffHalf: 0.022,
      overlap: 0.034,
      clearance: 0.055,
    })
    return { hand, cuff, shoulder, contact: new Vector3(), place: glove(hand, names, side, solve) }
  }
  const left = arm(-1),
    right = arm(1)
  const bottle = node(props, 'Bottle'),
    tin = node(props, 'Tin'),
    lid = node(props, 'Lid'),
    cherry = node(props, 'Cherry'),
    olive = node(props, 'Olive')
  const pigments = new Map<MeshStandardMaterial, Color>()
  body.traverse((part) => {
    if (part instanceof Mesh && part.material instanceof MeshStandardMaterial) {
      const material = part.material
      if (material.name === 'coat' || material.name === 'welt')
        pigments.set(material, new Color().copy(material.color))
    }
  })
  let vest = defaultRecipe.vest
  let garnish = cherry
  const nectar = node(tin, 'nectar')
  const capRelease = new Vector3(-0.304, 1.469, 0.33),
    capRest = new Vector3(-0.273, 0.853, 0.54)
  const stream = new Mesh(
    new CylinderGeometry(0.01, 0.007, 1, 10),
    new MeshStandardMaterial({ color: '#ff9e17', emissive: '#a64000' }),
  )
  scene.add(stream)
  const hair = node(head, 'lock'),
    dry = node(body, 'tie_clean'),
    wet = node(body, 'tie_wet')
  const eyes = ['l', 'r'].map((side) => ({
    white: node(head, 'eye_' + side),
    lid: node(head, 'lid_' + side),
    pupil: node(head, 'pupil_' + side),
    spark: node(head, 'spark_' + side),
  }))
  const eyeRest = eyes.map(({ pupil, spark }) => ({
    pupil: new Vector3().copy(pupil.position),
    spark: new Vector3().copy(spark.position),
  }))
  const shoulderL = socket(body, [-0.147, 1.177, 0]),
    shoulderR = socket(body, [0.147, 1.177, 0])
  const spout = new Vector3(0, 0.142, 0),
    rim = new Vector3(0, 0.1, 0),
    spoutAt = new Vector3(),
    rimAt = new Vector3()
  const start = new Vector3(0.304, 1.369, 0.33),
    end = new Vector3(-0.304, 1.369, 0.33)
  const pos = new Vector3(),
    dest = new Vector3(),
    rot = new Quaternion()
  const axis = new Vector3(0, 0, 1)
  const headTop = new Vector3(0.049, 0.364, 0.066),
    hat = new Quaternion().setFromAxisAngle(axis, -0.32)
  const fruitStart = new Vector3(0.365, 0.883, 0.45),
    fruitRelease = new Vector3(0.233, 1.26, 0.36)
  const nose = new Vector3(0, 0.103, 0.17),
    monocle = new Vector3(0.054, 0.18, 0.15),
    upright = new Quaternion(),
    drink = new Vector3(0.019, 0.11, 0.008)
  const l = left.contact,
    r = right.contact
  const row: number[] = []
  function keys(prop: Object3D, time: number, track: number[][]) {
    sampleKeys(time, track, row)
    prop.position.set(row[0], row[1], row[2])
    prop.rotation.set(0, 0, row[3])
  }
  function pose(time: number, input = Infinity, recipe = defaultRecipe) {
    if (vest !== recipe.vest) {
      vest = recipe.vest
      for (const [material, emerald] of pigments) {
        if (vest === 'emerald') material.color.copy(emerald)
        else material.color.setHex(material.name === 'coat' ? 0x711d36 : 0xa43c4d)
      }
    }
    cherry.visible = recipe.garnish === 'cherry'
    olive.visible = !cherry.visible
    garnish = cherry.visible ? cherry : olive
    const bad = result(input, recipe) === 'mishap'
    const cue = cueTime(recipe)
    const age = Math.max(0, Math.min(finish, time - Math.max(cue, input)))
    const t = (Math.min(time, cue) * tell) / cue + age
    const drop = ease(t, 1900, 2100) - ease(age, 100, 270)
    const wind = ease(t, 1660, 1900) - ease(t, 1900, 2100)
    const impact = recoil(age - landing)
    const flinch = bad ? ease(age, 1230, 1440) - ease(age, 1520, 1900) : 0
    const kick = bad ? recoil(age - 1440) : recoil(age - 1850)
    const lean = 0.045 * arc((t - 330) / 910) - 0.05 * wind + 0.112 * drop + 0.055 * impact + 0.17 * flinch
    body.rotation.z = -lean
    body.position.set(-1.06 * Math.sin(lean), -0.046 * drop - 0.031 * impact + 0.035 * flinch, 0)
    shoulderL.getWorldPosition(left.shoulder)
    shoulderR.getWorldPosition(right.shoulder)
    right.shoulder.y += 0.066 * wind - 0.035 * drop
    sampleKeys(t, gazeKeys, row)
    head.rotation.set(
      -row[1] * 0.17 - 0.27 * flinch + 0.11 * kick,
      row[0] * 0.26,
      lean * 0.62 + 0.08 * impact - 0.09 * flinch,
    )
    hair.rotation.z = 0.14 * recoil(t - 2100) + 0.24 * recoil(age - 1090) + 0.27 * kick
    const blink = bad && age >= 1400 && age < 1550
    for (let i = 0; i < eyes.length; i++) {
      const eye = eyes[i],
        rest = eyeRest[i]
      eye.white.visible = eye.pupil.visible = eye.spark.visible = !blink
      eye.lid.visible = blink
      pos.set(row[0] * 0.014 - 0.008, 0.004 + row[1] * 0.01, 0)
      eye.pupil.position.addVectors(rest.pupil, pos)
      eye.spark.position.addVectors(rest.spark, pos)
    }
    dry.rotation.z = wet.rotation.z =
      -lean * 0.42 + 0.17 * recoil(t - 2170) + 0.32 * recoil(age - 1130) + 0.18 * kick
    wet.visible = bad && age >= 1370
    dry.visible = !wet.visible
    keys(bottle, t, bottleKeys)
    const flight = (age - launch) / (landing - launch)
    if (age < launch) keys(tin, t, tinKeys)
    else if (age < landing) {
      parabolicFlight(start, end, flight, 0.59, tin.position)
      tin.rotation.set(0, 0, flight * 2 * Math.PI)
    } else {
      keys(tin, age, bad ? spillKeys : cleanKeys)
      if (!bad) tin.position.x += 0.029 * kick
    }
    localPoint(tin, rim, rimAt)
    localPoint(bottle, spout, spoutAt)
    if (bad && age > landing) {
      pos.set(0, -0.092, 0.029)
      dry.localToWorld(pos)
      aimStream(stream, rimAt, pos, (age - 1250) / 120, (age - 1460) / 115)
    } else aimStream(stream, spoutAt, rimAt, (t - 635) / 145, (t - 950) / 140)

    nectar.visible = t >= 780 && (!bad || age < 1370)
    // Pop the cap free on a clean catch. A rushed throw sheds it at the inverted apex instead.
    if (t < 1650) keys(lid, t, lidKeys)
    else if (!bad && age >= landing) {
      const pop = (age - landing) / 620
      parabolicFlight(capRelease, capRest, pop, 0.25, lid.position)
      lid.rotation.set(0, 0, 0.51 * arc(pop))
    } else if (!bad || age < 645) {
      lid.position.copy(rimAt)
      lid.quaternion.copy(tin.quaternion)
    } else {
      const fall = (age - 645) / 795
      pos.lerpVectors(start, end, 0.5)
      pos.y += 0.49
      head.localToWorld(dest.copy(headTop))
      parabolicFlight(pos, dest, fall, 0.208, pos)
      rot.setFromAxisAngle(axis, Math.PI + (Math.PI - 0.32) * Math.min(1, fall))
      handoffSpace(lid, pos, rot, head, headTop, hat, ease(age, 1270, 1440))
    }

    // Catch the pick on his brow, or seat the fruit on the moving rim.
    const pick = ease(age, 816, 1110)
    if (age < 1110) {
      garnish.position.lerpVectors(fruitStart, fruitRelease, pick)
      garnish.quaternion.identity()
    } else {
      const target = bad ? head : tin
      const offset = bad ? (olive.visible ? monocle : nose) : drink
      target.localToWorld(dest.copy(offset))
      const toss = (age - 1110) / 520
      parabolicFlight(fruitRelease, dest, toss, 0.275, pos)
      rot.setFromAxisAngle(axis, -0.35 * arc(toss))
      handoffSpace(garnish, pos, rot, target, offset, upright, ease(age, 1510, 1630))
    }
    if (t < 1330) l.copy(bottle.position)
    else if (t < 1650) {
      l.copy(lid.position)
      l.y += 0.046
      l.lerp(bottle.position, 1 - ease(t, 1330, 1420))
    } else if (age < landing) {
      l.set(0.009, 1.172, 0.33).lerp(end, ease(t, 1650, 2000))
      l.y -= 0.25 * (ease(t, 1650, 2100) - ease(age, 540, landing))
    } else {
      l.copy(tin.position)
      if (!bad) l.lerp(dest.set(-0.22, 1.042, 0.4), ease(age, 1620, 1910))
    }
    const offer = !bad && age >= 1620
    left.place(
      t < 1650 || (age >= landing && !offer) ? 'CloseHand' : offer ? 'OfferHand' : 'SoftHand',
      l,
      t < 1330 ? bottle.rotation.z * 0.45 : age >= landing ? tin.rotation.z * 0.68 : 0.12,
    )
    if (age < launch) r.copy(tin.position)
    else if (age < 816) {
      r.lerpVectors(start, fruitStart, ease(age, launch, 816))
      r.y += 0.102 * arc((age - launch) / (816 - launch))
    } else if (age < 1110) r.copy(garnish.position)
    else r.lerpVectors(fruitRelease, dest.set(0.26, 1.056, 0.28), ease(age, 1110, 1660))
    right.place(
      age < launch ? 'CloseHand' : age < 1110 ? 'SoftHand' : 'OfferHand',
      r,
      age < launch ? tin.rotation.z : -0.21,
    )
  }
  return {
    pose,
    left,
    right,
    head,
    bottle,
    tin,
    lid,
    get garnish() {
      return garnish
    },
    stream,
    wet,
    eyes,
  }
}

function ease(t: number, a: number, b: number) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

export async function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const camera = new OrthographicCamera(-0.55, 0.55, 1, -1, 0.1, 12)
  camera.position.set(0, 1.89, 4)
  camera.lookAt(0, 1.31, 0)
  const scene = new Scene()
  dressCounter(scene, renderer)
  const loader = new GLTFLoader()
  const [body, props] = await Promise.all(
    ['bartender', 'props'].map(
      async (id) => (await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + id + '.glb')).scene,
    ),
  )
  paintCast(body)
  paintCast(props)
  const rig = bind(scene, body, props)
  function draw(time: number, input: number, recipe: Recipe, film = false) {
    const w = film ? 1080 : canvas.clientWidth,
      h = film ? 1920 : canvas.clientHeight
    const ratio = film ? 1 : Math.min(2, devicePixelRatio)
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      const height = Math.max(1.94, (1.09 * h) / w)
      camera.top = height / 2
      camera.bottom = -height / 2
      camera.left = (-height * w) / h / 2
      camera.right = -camera.left
      camera.updateProjectionMatrix()
      renderer.setSize(Math.floor(w * ratio), Math.floor(h * ratio), false)
    }
    rig.pose(time, input, recipe)
    renderer.render(scene, camera)
  }
  function bounds(id: string, target: Object3D) {
    const box = new Box3().setFromObject(target, true)
    const rect = canvas.getBoundingClientRect()
    const corner = new Vector3()
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) {
          corner.set(x, y, z).project(camera)
          const px = rect.x + (rect.width * (1 + corner.x)) / 2,
            py = rect.y + (rect.height * (1 - corner.y)) / 2
          left = Math.min(left, px)
          right = Math.max(right, px)
          top = Math.min(top, py)
          bottom = Math.max(bottom, py)
        }
    return { id, x: left, y: top, width: right - left, height: bottom - top }
  }
  function inspect() {
    const targets = [
      bounds('tin', rig.tin),
      bounds('lid', rig.lid),
      bounds('garnish', rig.garnish),
      bounds('bottle', rig.bottle),
      bounds('left', rig.left.hand),
      bounds('right', rig.right.hand),
    ]
    for (const eye of rig.eyes) targets.push(bounds(eye.pupil.name, eye.pupil.visible ? eye.pupil : eye.lid))
    if (rig.wet.visible) targets.push(bounds('wet-tie', rig.wet))
    if (rig.stream.visible) targets.push(bounds('pour', rig.stream))
    return targets
  }
  function capture(time: number, input: number, recipe: Recipe, restoreTime = time, restoreInput = input) {
    try {
      draw(time, input, recipe, true)
      return canvas.toDataURL('image/png')
    } finally {
      draw(restoreTime, restoreInput, recipe)
    }
  }
  return { draw, inspect, capture }
}
