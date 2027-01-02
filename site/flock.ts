import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { actor, leap, populate, pose } from '../examples/zero-to-sheep/src/flock.js'
import {
  centre,
  fieldRadius,
  ground,
  place,
  radius,
  scenery,
  turf,
} from '../examples/zero-to-sheep/src/globe.js'
import { disposePuppet } from '../packages/puppet/src/dispose'
import { meadow } from '../packages/puppet/src/meadow'
import { liftSheep, type Point } from './flight'
import { type Look, times } from './light'
import type { Sheep, Walk } from './walk'

const up = new T.Vector3(0, 1, 0)

export type Flock = {
  light(look: Look): void
  jump(at?: Point | number): boolean
  hit(point: Point): number
  away(index: number): boolean
  lift(index: number, point: Point): boolean
  move(point: Point): void
  release(cancel: boolean): void
  signal: AbortSignal
  dispose(): void
}

export async function mountFlock(canvas: HTMLCanvasElement, onReturn?: () => void): Promise<Flock> {
  const loader = new GLTFLoader()
  const [flock, landscape] = await Promise.all(
    ['flock', 'meadow'].map(
      async (name) => (await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + name + '.glb')).scene,
    ),
  )
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const wide = innerWidth > 860
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(36, 1.5, 0.1, 200)
  camera.position.set(0, 1.25, 8.2)
  camera.lookAt(0, 0.15, 0)
  camera.updateMatrixWorld()
  const globe = new T.Group()
  const key = new T.DirectionalLight()
  const fill = new T.HemisphereLight()
  scene.add(globe, key, fill)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 0.1, far: 30 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.setScalar(wide ? 2048 : 1024)
  key.shadow.normalBias = 0.006
  key.shadow.bias = -0.00015
  key.shadow.radius = 1.5

  const earth = turf()
  globe.add(earth)
  const field = meadow(globe, {
    radius: fieldRadius,
    tufts: wide ? 60900 : 28000,
    height: 0.1,
    ground,
    spots: 4,
    loopMs: 8000,
    seed: 9717,
  })
  field.group.children[0].visible = false
  const { items, sails } = scenery(globe, landscape)
  for (const { model, scale } of items) {
    model.scale.setScalar(scale)
  }
  // The flock carving has Pip's joints. Share its geometry, with a separate pose for the lead.
  const pip = flock.clone()
  globe.add(pip)
  pip.scale.setScalar(0.35)
  const hero = actor(pip)
  const sheep = [{ ...hero, phase: 0 }, ...populate(globe, flock)].map((animal, i) => {
    const model: T.Object3D = animal.model
    const { phase } = animal
    const normal = place(model)
    const home = model.position.clone()
    const height = i ? 0.2 + (0.18 * phase) / (2 * Math.PI) : 0.59
    return {
      ...animal,
      model,
      home,
      normal,
      facing: model.quaternion.clone(),
      height,
      peak: 0,
      sleep: 0,
      fromSleep: 0,
      start: 0,
    }
  })
  const feet = hero.legs.map((leg: T.Object3D) => leg.children.find((child) => !(child instanceof T.Mesh))!)
  const point = new T.Vector3()
  const lifecycle = new AbortController()
  const ray = new T.Raycaster()
  const sphere = new T.Sphere(centre, radius)
  const pointer = new T.Vector2()
  const walks = new Map<Sheep, Walk>()
  const returning = new Set<Walk>()
  const offset = new T.Vector3()
  let flight: ReturnType<typeof liftSheep> | undefined
  let approach: Walk | undefined

  function away(index: number) {
    return flight?.animal === sheep[index] || walks.has(sheep[index])
  }
  canvas.dataset.sheep = 'home'

  function projected(position: T.Vector3) {
    position.project(camera)
    return [(1 + position.x) / 2, (1 - position.y) / 2].map((v) => T.MathUtils.clamp(v, 0, 1)).join(',')
  }
  function markPip() {
    canvas.dataset.pip = projected(point.copy(sheep[0].home).addScaledVector(up, 0.75 * pip.scale.y))
  }
  markPip()

  function hit(at: Point) {
    if (reduced || disposed) return -1
    ray.setFromCamera(pointer.set(2 * at.x - 1, 1 - 2 * at.y), camera)
    ray.far = ray.ray.intersectSphere(sphere, point) ? point.distanceTo(camera.position) : Infinity
    let nearest = -1
    for (const [i, animal] of sheep.entries()) {
      const { model } = animal
      animal.body.getWorldPosition(point)
      if (ray.ray.distanceSqToPoint(point) > (3 * model.scale.y) ** 2) continue
      const [intersection] = ray.intersectObject(model)
      if (intersection && intersection.distance < ray.far) {
        nearest = i
        ray.far = intersection.distance
      }
    }
    return nearest
  }

  function lift(index: number, at: Point) {
    const animal = sheep[index]
    if (disposed || reduced || !animal || (flight && flight.animal !== animal)) return false
    const walk = walks.get(animal) ?? approach
    if (walk) {
      walk.cancel(performance.now())
      returning.add(walk)
      walks.delete(animal)
      approach = undefined
    }
    animal.peak = -Infinity
    flight = liftSheep(animal, at, camera, centre, radius, performance.now())
    canvas.dataset.sheepAt = projected(animal.body.getWorldPosition(point))
    canvas.dataset.sheep = 'held'
    schedule()
    return true
  }

  function move(at: Point) {
    flight?.move(at, performance.now())
  }

  function release(cancel: boolean) {
    if (!flight || canvas.dataset.sheep !== 'held') return
    approach = flight.release(cancel, performance.now())
    canvas.dataset.sheep = 'flying'
  }

  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.shadowMap.type = T.PCFShadowMap
  const levels = ['full', 'no-shadows', 'low', 'still']
  let level = 0
  let frames = 0
  let total = 0
  let seconds = 0
  let clock = 0
  let waveEnd = 0
  let transition = false
  let night = false
  let visible = false
  let disposed = false
  let frame = 0
  let previous = 0

  function quality() {
    canvas.dataset.quality = levels[level]
    renderer.shadowMap.enabled = level === 0
    renderer.setPixelRatio(level < 2 ? Math.min(devicePixelRatio, 2) : 1)
  }
  const initialWidth = canvas.clientWidth || canvas.width
  const initialHeight = canvas.clientHeight || canvas.height
  quality()
  renderer.setSize(initialWidth, initialHeight, false)

  function draw() {
    if (waveEnd && seconds >= waveEnd) waveEnd = 0
    const now = performance.now()
    if (flight && flight.advance(now) === 'walking' && approach) {
      walks.set(flight.animal, approach)
      approach = flight = undefined
    }
    approach?.advance(now)
    let latest: Walk | undefined
    for (const [animal, walk] of walks) {
      if (walk.advance(now)) latest = walk
      else walks.delete(animal)
    }
    for (const walk of returning) {
      if (!walk.advance(now)) returning.delete(walk)
    }
    if (!flight) {
      const state = latest ? 'walking' : 'home'
      if (canvas.dataset.sheep !== state) {
        canvas.dataset.sheep = state
        if (!latest) delete canvas.dataset.sheepAt
        onReturn?.()
      }
    }
    transition = false
    for (const animal of sheep) {
      const { model, phase, home, normal, peak, height } = animal
      if (!waveEnd) {
        const progress = T.MathUtils.smoothstep(seconds, animal.start, animal.start + 0.57)
        animal.sleep = reduced ? Number(night) : T.MathUtils.lerp(animal.fromSleep, Number(night), progress)
        transition ||= animal.sleep !== Number(night)
      }
      const walk = walks.get(animal)
      if (walk) {
        const { gait } = walk
        pose(animal, clock, phase, gait.jump, gait.squat, animal.sleep * gait.sleep, 0, gait.step)
      } else if (flight?.animal === animal) {
        pose(animal, clock, phase, 1, 0, animal.sleep)
      } else {
        const wave = waveEnd ? leap(seconds - peak, height) : { jump: 0, lift: 0, squat: 0 }
        model.position.copy(home).addScaledVector(normal, wave.lift)
        if (walks.size || approach || returning.size) {
          offset.setScalar(0)
          approach?.sidestep(animal, offset, now)
          for (const other of walks.values()) other.sidestep(animal, offset, now)
          for (const other of returning) other.sidestep(animal, offset, now)
          model.position.add(offset)
        }
        pose(animal, clock, phase, wave.jump, wave.squat, animal.sleep)
      }
      if ((flight ?? latest)?.animal === animal) {
        canvas.dataset.sheepAt = projected(animal.body.getWorldPosition(point))
      }
    }
    feet.forEach((foot: T.Object3D, i: number) => {
      field.group.worldToLocal(foot.getWorldPosition(point))
      field.spots.set(
        [
          point.x,
          point.z,
          0.17,
          1 - T.MathUtils.smoothstep(pip.position.distanceTo(centre) - radius, 0, 0.09),
        ],
        i * 4,
      )
    })
    field.sample(seconds * 1000)
    sails.rotation.z = 0.36 - seconds
    renderer.render(scene, camera)
    const state = waveEnd ? 'jumping' : night !== transition ? 'asleep' : 'awake'
    if (canvas.dataset.flock !== state) canvas.dataset.flock = state
    schedule()
  }

  function schedule() {
    const active =
      visible &&
      !document.hidden &&
      !reduced &&
      (level < 3 || transition || waveEnd || flight || walks.size || returning.size)
    if (disposed) return
    if (active && !frame) frame = requestAnimationFrame(tick)
    if (!active) {
      cancelAnimationFrame(frame)
      frame = previous = 0
    }
  }

  function tick(now: number) {
    frame = 0
    const ms = previous ? now - previous : 0
    previous = now
    if (level < 3 && ++frames > 10) {
      total += ms
      if (frames === 40) {
        if (total / 30 > 24) {
          level++
          quality()
        }
        frames = total = 0
      }
    }
    seconds += ms / 1000
    clock += (ms / 1000) * (night && !waveEnd ? 0.35 : 1)
    draw()
  }

  function light(look: Look) {
    if (disposed) return
    key.color.set(look.key)
    key.intensity = look.power
    key.position.set(...look.from).setLength(14)
    fill.color.set(look.fillSky)
    fill.groundColor.set(look.fillGround)
    fill.intensity = look.ambient
    const tint = new T.Color(0xfff6df)
    const morning = look.t < times.noon
    const end = morning ? times.morning : times.sunset
    if (look.night) tint.set(0x809be0)
    else
      tint.lerp(
        new T.Color(morning ? 0xfff1df : 0xffb096),
        T.MathUtils.inverseLerp(times.noon, end, T.MathUtils.clamp(look.t, times.morning, times.sunset)),
      )
    earth.material.color.copy(tint)
    for (const mesh of field.group.children) {
      if (mesh instanceof T.Mesh) mesh.material.color.copy(tint)
    }
    if (night !== look.night) {
      night = look.night
      for (const animal of sheep) {
        animal.start = (waveEnd || seconds) + animal.phase * 0.2
        animal.fromSleep = animal.sleep
      }
    }
    if (!frame) draw()
  }

  function jump(at: Point | number = 0) {
    if (disposed || reduced || waveEnd || night || transition) return false
    let first = sheep[typeof at === 'number' ? at : hit(at)]
    if (!first && typeof at !== 'number') {
      let nearest = Infinity
      for (const animal of sheep) {
        animal.body.getWorldPosition(point)
        point.project(camera)
        const distance = Math.hypot((point.x + 1 - 2 * at.x) * camera.aspect, 1 - point.y - 2 * at.y)
        if (distance < nearest) {
          nearest = distance
          first = animal
        }
      }
    }
    if (!first) return false
    for (const animal of sheep) {
      if (animal === flight?.animal || walks.has(animal)) continue
      const distance = radius * animal.normal.angleTo(first.normal)
      animal.peak = seconds + 0.32 + 0.17 * distance
      waveEnd = Math.max(waveEnd, animal.peak + 2 * Math.sqrt((2 * animal.height) / 10.6))
    }
    draw()
    return true
  }

  const resize = new ResizeObserver(() => {
    if (disposed || !canvas.clientWidth || !canvas.clientHeight) return
    const size = renderer.getSize(new T.Vector2())
    if (size.x === canvas.clientWidth && size.y === canvas.clientHeight) return
    markPip()
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    draw()
  })
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    schedule()
  })
  resize.observe(canvas)
  visibility.observe(canvas)
  document.addEventListener('visibilitychange', schedule)
  function dispose() {
    disposed = true
    lifecycle.abort()
    flight = undefined
    canvas.dataset.sheep = 'home'
    delete canvas.dataset.sheepAt
    cancelAnimationFrame(frame)
    resize.disconnect()
    visibility.disconnect()
    document.removeEventListener('visibilitychange', schedule)
    disposePuppet(globe)
    key.shadow.dispose()
    renderer.dispose()
  }
  return { light, jump, hit, away, lift, move, release, signal: lifecycle.signal, dispose }
}
