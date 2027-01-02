import {
  CanvasTexture,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createPlay } from './play'
import { bindActing } from './acting'
import { bindGestures } from './gestures'
import { type Look, lookAt } from './light'
import { type Action, extras, loadBiped, readRecipe, wardrobe } from '../examples/studio/src/character'
import { bindKen } from '../examples/studio/src/motion'
import { paintCast } from '../examples/studio/src/paint'

// loadBiped() carves only these parts for the theatre. The Studio's wardrobe
// lists more, and posing with a part that is not loaded throws.
const loaded = new Set([
  'courier-face',
  'attendant-face',
  'side-part',
  'swept-back',
  'courier-coat',
  'station-uniform',
])
const carved = (options: Record<string, string>) =>
  Object.fromEntries(Object.entries(options).filter(([id]) => loaded.has(id)))

// Ground the soles independently of the longer shadows from the stage lights.
function footlights(scene: Scene, cast: Object3D[]) {
  const mask = document.createElement('canvas')
  mask.width = mask.height = 64
  const ctx = mask.getContext('2d')!
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  fade.addColorStop(0, '#200e02e0')
  fade.addColorStop(0.45, '#200e0299')
  fade.addColorStop(1, '#200e0200')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 64, 64)
  const map = new CanvasTexture(mask)
  const plane = new PlaneGeometry(0.4, 0.56)
  const feet = cast.flatMap((model) =>
    ['L', 'R'].map((side) => {
      const foot = model.getObjectByName('foot' + side)!
      const patch = new Mesh(plane, new MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
      patch.rotation.x = -Math.PI / 2
      scene.add(patch)
      return { model, foot, patch, height: foot.getWorldPosition(patch.position).y }
    }),
  )
  return () => {
    for (const { model, foot, patch, height } of feet) {
      patch.visible = Math.abs(model.position.x) < 1.95 && model.position.y > -0.12
      if (!patch.visible) continue
      foot.getWorldPosition(patch.position)
      patch.material.opacity = Math.exp(-Math.max(0, patch.position.y - height) * 32)
      patch.position.y = 0.001
    }
  }
}

export async function mountStage(canvas: HTMLCanvasElement) {
  const [attendant, courier, { scene: ken }] = await Promise.all([
    loadBiped(),
    loadBiped(),
    new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/ken.glb'),
  ])
  paintCast(ken)
  ken.traverse((node) => {
    if (node instanceof Mesh) node.castShadow = node.receiveShadow = true
  })
  const actor = bindKen(ken)
  const body = ken.getObjectByName('body')!
  const legs = ['L', 'R'].map((side) => ({
    hip: ken.getObjectByName('hip' + side)!,
    knee: ken.getObjectByName('knee' + side)!,
    foot: ken.getObjectByName('foot' + side)!,
  }))
  // Copies, so dressing a puppet never edits the Studio presets.
  const uniform = { ...readRecipe('attendant') }
  const postal = { ...readRecipe('courier') }
  const recipes = [uniform, postal] as const
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const scene = new Scene()
  const camera = new OrthographicCamera(-2.145, 2.145, 1.43, -1.43, 0.1, 20)
  camera.position.set(0, 1.68, 6)
  camera.lookAt(0, 0.8, 0)
  const key = new DirectionalLight()
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, far: 12 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.004
  key.shadow.radius = 5
  const rim = new DirectionalLight('#ffcc84', 2.5)
  rim.position.set(2, 3, -3)
  const floor = new Mesh(new PlaneGeometry(4, 2), new ShadowMaterial())
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const fill = new HemisphereLight()
  scene.add(key, rim, fill, floor)
  function shine(look: Look) {
    key.color.set(look.key)
    key.intensity = look.power
    key.position.set(...look.from)
    fill.color.set(look.fillSky)
    fill.groundColor.set(look.fillGround)
    fill.intensity = look.ambient
    rim.color.set(look.night ? '#96daff' : '#ffcc84')
    rim.intensity = look.night ? 0.8 : 2.5
    floor.material.color.set(look.shadow)
    floor.material.opacity = look.shadowOpacity
  }
  shine(lookAt(0.5, false))

  const cast = [attendant.model, courier.model, ken]
  scene.add(...cast)
  attendant.model.position.set(-0.81, 0, -0.12)
  attendant.model.scale.setScalar(1.04)
  courier.model.position.z = 0.16
  courier.model.scale.setScalar(1.08)
  ken.position.set(0.83, 0, -0.12)
  ken.scale.setScalar(0.91)
  const play = createPlay()
  const acting = bindActing(cast)
  const depth = cast.map((m) => m.position.z)
  const contacts = footlights(scene, cast)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let action: Action = 'rest'
  let start = 0
  let gaze = 0
  let tilt = 0
  let lastSimulation = 0
  let expanded = false
  const surface = canvas.closest<HTMLElement>('.scene')
  const gesture = surface
    ? bindGestures(
        canvas,
        play,
        refresh,
        (amount) => {
          for (const b of play.bodies) if (!b.turning) b.facing += amount
        },
        (x, y) => {
          if (reduced.matches) return
          gaze = x
          tilt = y
          refresh()
        },
      )
    : undefined
  let bounds = gesture?.measure()
  canvas.addEventListener('pickup', () => {
    action = 'rest'
    gaze = tilt = 0
    bounds = gesture?.measure()
  })

  function draw(now: number) {
    acting.restore()
    const elapsedStep = Math.max(0, now - lastSimulation) / 1000
    lastSimulation = now
    if (bounds && play.active) play.step(elapsedStep, bounds)
    if (expanded !== play.active) sizeView()
    const full = action === 'performance'
    const elapsed = now - start
    if (!reduced.matches && elapsed >= (full ? 6900 : 3300)) action = 'rest'
    const t = action === 'rest' ? 0 : reduced.matches ? (full ? 4950 : 1500) : elapsed
    const idle = reduced.matches ? 0 : Math.sin(now / 850)
    const step = (a: number, b: number) => MathUtils.smoothstep(t, a, b)
    const envelope = step(0, 350) - step(2870, 3300)
    // Studio's standalone bows and offers begin at the apex. Start half a cycle earlier.
    const cue = (delay: number) => {
      if (full) return Math.min(Math.max(0, t - delay), 5100) - 920 * step(5620, 6900)
      return MathUtils.clamp(t - delay, 0, 3000) + (action === 'walk' ? 300 : 1500)
    }
    for (const [i, b] of play.bodies.entries()) cast[i].rotation.y = b.facing
    courier.pose(cue(0), action, postal, gaze + 0.18 * idle)
    attendant.pose(cue(250), action, uniform, gaze + 0.4)
    const kenTime = full
      ? Math.min(t, 5700) - 1390 * step(5750, 6900)
      : action === 'offer'
        ? 2250 * envelope
        : 0
    actor.pose(kenTime, { headScale: 1, shoulderScale: 1, skeleton: false, gaze: gaze - 0.2 })
    const bow = action === 'bow' ? step(470, 1470) - step(1800, 2870) : 0
    body.rotation.x += bow * 0.58
    actor.head.rotation.x += bow * 0.23
    const march = action === 'walk' ? Math.sin((t * Math.PI) / 600) * envelope : 0
    legs.forEach(({ hip, knee, foot }, i) => {
      const lift = Math.max(0, i === 0 ? march : -march)
      hip.rotation.x = -0.45 * lift
      knee.rotation.x = 0.85 * lift
      foot.rotation.x = -0.4 * lift
    })
    body.rotation.y += 0.13 * march
    for (const [i, head] of [attendant.head, courier.head, actor.head].entries()) {
      head.rotation.y += gaze * 0.24 + idle * (i - 1) * 0.04
      head.rotation.x += tilt + 0.025 * idle
    }
    for (const [i, b] of play.bodies.entries()) {
      const model = cast[i]
      const foreground = b.held || b.airborne || b.perched
      const z = foreground ? 0.45 : b.walk ? -0.38 : depth[i]
      model.position.set(b.x, b.y + (z - depth[i]) * 0.1467, z)
      model.rotation.order = 'ZXY'
      model.rotation.z = b.angle
    }
    if (play.active) acting.pose(play.bodies, now / 1000)
    if (play.active || moved) gesture?.placeTargets()
    moved = play.active
    contacts()
    renderer.render(scene, camera)
  }

  let visible = true
  let moved = true
  let frame = 0
  let last = 0
  function tick(now: number) {
    frame = 0
    if (!visible || (reduced.matches && !play.active)) return
    if (now - last >= (action === 'rest' && !play.active ? 100 : 16)) {
      draw(now)
      last = now
    }
    frame = requestAnimationFrame(tick)
  }
  function refresh() {
    draw(performance.now())
    if (visible && (!reduced.matches || play.active) && !frame) frame = requestAnimationFrame(tick)
  }
  // Enlarge the transparent viewport while a puppet is loose. Keep the same
  // world-to-page scale, so the theatre and the other actors never jump.
  function sizeView() {
    expanded = play.active
    let w = canvas.clientWidth,
      h = canvas.clientHeight
    if (surface && bounds) {
      const r = surface.getBoundingClientRect()
      const scale = r.width / 4.29
      const view = expanded
        ? {
            ...bounds,
            left: Math.max(bounds.left - 0.55, -2.145 - r.left / scale),
            right: Math.min(
              bounds.right + 0.55,
              2.145 + (document.documentElement.clientWidth - r.right) / scale,
            ),
          }
        : { left: -2.145, right: 2.145, top: 2.225, bottom: -0.635 }
      w = (view.right - view.left) * scale
      h = (view.top - view.bottom) * scale
      canvas.style.cssText = expanded
        ? 'left:' +
          (view.left + 2.145) * scale +
          'px;top:' +
          (2.225 - view.top) * scale +
          'px;width:' +
          w +
          'px;height:' +
          h +
          'px;right:auto;bottom:auto'
        : ''
      camera.left = view.left
      camera.right = view.right
      camera.top = view.top - 0.795
      camera.bottom = view.bottom - 0.795
      camera.updateProjectionMatrix()
    }
    const ratio = Math.min(devicePixelRatio, 2, 2000 / Math.max(1, w, h))
    renderer.setSize(Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)), false)
  }
  function resize() {
    bounds = gesture?.measure()
    sizeView()
    moved = true
    refresh()
  }
  const observer = new ResizeObserver(() => requestAnimationFrame(resize))
  observer.observe(surface?.closest('.hero') ?? canvas)
  if (surface) observer.observe(surface)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) refresh()
  }).observe(canvas)
  reduced.addEventListener('change', refresh)
  function settle() {
    gesture?.cancel()
    play.reset()
    moved = true
  }
  resize()
  return {
    castBounds: gesture?.castBounds,
    perform(next: Exclude<Action, 'rest'>) {
      settle()
      action = next
      start = performance.now()
      refresh()
    },
    reset() {
      settle()
      action = 'rest'
      gaze = tilt = 0
      refresh()
    },
    wardrobe: {
      extras,
      slots: { head: carved(wardrobe.head), hair: carved(wardrobe.hair), outfit: carved(wardrobe.outfit) },
    },
    recipe(index: 0 | 1): Readonly<ReturnType<typeof readRecipe>> {
      return recipes[index]
    },
    dress(index: 0 | 1, patch: Partial<ReturnType<typeof readRecipe>>) {
      Object.assign(recipes[index], patch)
      refresh()
    },
    light(look: Look) {
      shine(look)
      refresh()
    },
  }
}
export type Stage = Awaited<ReturnType<typeof mountStage>>
