import {
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { paintCast } from './paint'
import { createRoom } from './room'
import { bindRider } from './rider'
import { bindKen } from './ken'
import { bindDog } from './dog'
import { sample, type Route } from './director'

const world = (node: Object3D) => node.getWorldPosition(new Vector3())

function biscuit() {
  const treat = new Group()
  const dough = new MeshStandardMaterial({ color: '#d59340', roughness: 0.8 })
  const sphere = new SphereGeometry(1, 14, 10)
  for (const x of [-1, 0, 1]) {
    for (const y of x === 0 ? [0] : [-1, 1]) {
      const bit = new Mesh(sphere, dough)
      bit.position.set(x * 0.043, y * 0.013, 0)
      bit.scale.set(x === 0 ? 0.055 : 0.02, 0.02, 0.012)
      bit.castShadow = true
      treat.add(bit)
    }
  }
  return treat
}

export async function stage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const scene = new Scene()
  const camera = new PerspectiveCamera(36, 9 / 16, 0.05, 30)
  const loader = new GLTFLoader()
  const [rider, ken, dog, guard, clerk] = await Promise.all(
    ['rider', 'ken', 'dog', 'guard', 'clerk'].map(async (name) => {
      const { scene: model } = await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + name + '.glb')
      paintCast(model)
      model.traverse((node) => {
        if (node instanceof Mesh) {
          node.castShadow = true
          node.receiveShadow = true
        }
      })
      return model
    }),
  )
  const params = new URLSearchParams(location.search)
  const lineup = params.has('lineup') && !params.has('wgl')
  const lady = bindRider(rider)
  const man = bindKen(ken)
  const pup = bindDog(dog, {
    head: Number(params.get('dogHead') || 1),
    body: Number(params.get('dogBody') || 1),
    legs: Number(params.get('dogLegs') || 1),
  })
  if (lineup) {
    const rest = sample(0, {})
    lady.pose(rest.rider, true)
    man.pose(0, rest.ken)
    pup.pose(rest.dog)
    const { drawLineup } = await import('./lineup')
    drawLineup(renderer, scene, [clerk, rider, ken, dog, guard])
    return null
  }
  const room = createRoom(scene, renderer, guard, clerk)
  const snack = biscuit()
  scene.add(rider, ken, dog, snack)

  const shots = {
    wide: [0, 1.04, 4.35, 0, 0.66, 0],
    pair: [0, 1.22, 4.02, 0, 0.745, 0],
    sniff: [0.24, 0.83, 2.54, 0.04, 0.51, 0.32],
    nap: [-0.27, 1.42, 2.36, -0.26, 1.16, 0],
    reward: [0.18, 0.65, 2.45, 0.065, 0.36, 0.44],
    ken: [0.25, 1.47, 2.58, 0.26, 1.26, 0],
  }
  function draw(ms: number, route: Route, film = false) {
    const pose = sample(ms, route)
    const width = film ? 1080 : Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)))
    if (canvas.width !== width) renderer.setSize(width, Math.round((width * 16) / 9), false)
    room(pose.room)
    rider.position.set(-0.27, -0.002, -0.72 + pose.walk * 0.72)
    rider.rotation.y = 0.15 * pose.walk
    ken.position.set(0.323, 0, -0.05)
    ken.rotation.y = -0.18
    dog.position.set(
      0.285 - 0.095 * pose.investigate - 0.05 * pose.dog.beg,
      0,
      0.47 - 0.032 * pose.investigate,
    )
    dog.rotation.y = -1.18 - 0.48 * pose.investigate + 0.98 * pose.dog.sit
    lady.pose(pose.rider)
    man.pose(ms, pose.ken)
    pup.pose(pose.dog)
    scene.updateMatrixWorld(true)
    snack.visible = route.ending === 'treat' && ms > 21500
    if (snack.visible) {
      snack.position.copy(world(lady.grip)).lerp(world(pup.mouth), pose.pass)
      snack.position.y += 0.025 * Math.sin(pose.pass * Math.PI) - 0.012 * pose.pass
      snack.position.z += 0.042 * (1 - pose.pass) + 0.018 * pose.pass
      snack.scale.setScalar(1.25 * Math.min(1, (ms - 21500) / 550))
      snack.rotation.set(0.1, -0.25 * pose.pass, 0.3 * (1 - pose.pass))
    }
    const finalShot = route.ending === 'treat' ? 'reward' : route.ending === 'nap' ? 'nap' : 'ken'
    const shot = pose.t >= 34.5 ? finalShot : pose.shot
    const [x, y, z, tx, ty, tz] = shots[shot]
    camera.position.set(x, y, z)
    camera.lookAt(tx, ty, tz)
    renderer.render(scene, camera)
    return shot
  }
  function marker(id: string, node: Object3D) {
    const p = world(node).project(camera)
    const rect = canvas.getBoundingClientRect()
    return {
      id,
      x: rect.x + (p.x + 1) * rect.width * 0.5 - 6,
      y: rect.y + (1 - p.y) * rect.height * 0.5 - 6,
      width: 12,
      height: 12,
    }
  }
  return {
    draw,
    inspect(ms: number, route: Route) {
      const shot = draw(ms, route)
      if (shot === 'ken')
        return [
          marker('eye', ken.getObjectByName('pupilL')!),
          marker('shoulder', ken.getObjectByName('shoulderL')!),
        ]
      if (shot === 'sniff')
        return [
          marker('muzzle', pup.mouth),
          marker('grip', lady.grip),
          ...(snack.visible ? [marker('biscuit', snack)] : []),
        ]
      return [marker('rider', lady.head), marker('ken', man.head)]
    },
    capture(ms: number, route: Route) {
      draw(ms, route, true)
      return canvas.toDataURL('image/png')
    },
  }
}
