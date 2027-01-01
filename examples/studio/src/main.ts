import {
  Color,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadBiped, extras, readRecipe, sizes, slots, wardrobe, type Action } from './character'
import { bindKen } from './motion'
import { createEnvironment } from './environment'

const get = (id: string) => document.getElementById(id)!
const input = (id: string) => get(id) as HTMLInputElement
const actorName = (id: string) => id[0].toUpperCase() + id.slice(1)
const canvas = document.querySelector('canvas')!
const query = new URLSearchParams(location.search)
const selectedActor = query.get('actor')
const recipe = readRecipe(selectedActor)
const tools = query.has('wgl')
const watch = query.has('watch') || tools
document.body.classList.toggle('watch', watch)
const kenCues = { Rest: 0, Glance: 1100, Feint: 2200, Release: 3000, Sneeze: 3900, Recovery: 5450 }
const duration = 6000
const grain = { value: 1 }

function finish(model: Object3D) {
  const materials = new Set<MeshStandardMaterial>()
  model.traverse((node) => {
    if (!(node instanceof Mesh)) return
    node.castShadow = true
    node.receiveShadow = true
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (!(material instanceof MeshStandardMaterial) || materials.has(material)) continue
      materials.add(material)
      material.onBeforeCompile = (shader) => {
        shader.uniforms.woodStrength = grain
        shader.vertexShader =
          'varying vec3 timber;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n timber=position;')
        shader.fragmentShader =
          'varying vec3 timber; uniform float woodStrength;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
          float vein=timber.x * 450.0 + 2.4*sin(timber.y*17.0 + timber.z*32.0) + sin(timber.x*105.0);
          float ripple = sin(vein) + .55*sin(vein*2.12 + timber.y*34.0);
          float pores = fract(sin(dot(floor(timber*310.0), vec3(13.,71.,19.))) * 2017.0);
          diffuseColor.rgb *= 1.0 + woodStrength * (0.046*ripple + 0.065*(pores-.5));`,
          )
      }
    }
  })
}

async function mount() {
  if (query.has('sheet') || query.has('compare')) {
    const { sheet } = await import('./sheet')
    await sheet(query.has('compare'), recipe)
    return
  }
  const actor = get('actor') as HTMLSelectElement
  const local = readRecipe(null)
  actor.options[1].textContent = actorName(local.id) + (local.id === 'attendant' ? ' (recipe)' : '')
  actor.value = [...actor.options].some((option) => option.value === selectedActor)
    ? selectedActor!
    : local.defaultActor
  const modular = actor.value !== 'ken'
  const cues = modular ? { Rest: 0, Walk: 750, Glance: 2100, Bow: 3220, Offer: 4950 } : kenCues
  for (const slot of slots) {
    const menu = get(slot) as HTMLSelectElement
    for (const [value, label] of Object.entries(wardrobe[slot])) {
      menu.add(new Option(label, value, value === recipe[slot], value === recipe[slot]))
    }
  }
  if (modular) {
    document.body.classList.add('biped')
    document.querySelector('h1')!.textContent = actorName(recipe.id)
    document.title = recipe.id + ' · WGL Studio'
    document.querySelector('.byline')!.textContent =
      recipe.id === 'attendant'
        ? 'The night attendant takes the platform.'
        : 'A delivery, a bow and a handoff.'
    get('hint').textContent =
      recipe.id === 'attendant'
        ? 'Watch the glance that leads the bow.'
        : 'Watch the hands as the parcel moves forward.'
    canvas.setAttribute('aria-label', recipe.id + ' character preview')
    for (const id of sizes) input(id).defaultValue = String(Math.round(recipe[id] * 100))
    for (const id of extras) input(id).defaultChecked = recipe[id]
  }
  actor.addEventListener('change', () => {
    location.search = '?actor=' + actor.value
  })

  const scene = new Scene()
  scene.background = new Color('#d8b687')
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const camera = new PerspectiveCamera(36, 9 / 16, 0.04, 65)
  const { setLight, contact } = createEnvironment(scene, renderer)
  const biped = modular ? await loadBiped() : null
  const model =
    biped?.model ?? (await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/ken.glb')).scene
  scene.add(model)
  if (!biped) finish(model)
  const ken = biped ? null : bindKen(model)
  const pelvis = biped ? model.getObjectByName('pelvis') : undefined
  const timeline = input('time')
  const play = get('play') as HTMLButtonElement
  const still = get('still') as HTMLButtonElement
  const elevation = input('elevation')
  const preset = get('preset') as HTMLSelectElement
  const shot = get('shot') as HTMLSelectElement
  let clock = 0
  let frame = 0
  let started = 0
  let lastLight = ''
  let pixels = 0
  const presets: Record<string, number> = {
    morning: 28,
    noon: 74,
    sunset: 9,
    moonlight: 36,
    interior: 42,
    theatre: 54,
    lantern: 15,
  }
  if (Object.hasOwn(presets, query.get('light') ?? '')) {
    preset.value = query.get('light')!
    elevation.value = String(presets[preset.value])
  }
  const settings = [
    'actor',
    ...slots,
    ...sizes,
    ...extras,
    'action',
    'elevation',
    'angle',
    'gaze',
    'shot',
    'preset',
    'grain',
  ]
  if (watch) {
    for (const id of settings) {
      const value = query.get(id)
      if (value === null) continue
      const field = input(id)
      if (field instanceof HTMLSelectElement) {
        if (Array.from(field.options).some((o) => o.value === value)) field.value = value
      } else if (field.type === 'checkbox') field.checked = value === 'true'
      else field.value = value
    }
  }
  function currentRecipe() {
    const values = { ...recipe, defaultActor: 'biped' }
    for (const id of slots) values[id] = input(id).value
    for (const id of sizes) values[id] = Number(input(id).value) / 100
    for (const id of extras) values[id] = input(id).checked
    return values
  }
  function draw(ms: number, film = false) {
    const width = film ? 1080 : Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)))
    if (pixels !== width) {
      pixels = width
      renderer.setSize(width, Math.round((width * 16) / 9), false)
    }
    const lightKey = preset.value + elevation.value
    if (lastLight !== lightKey) {
      setLight(preset.value, Number(elevation.value))
      lastLight = lightKey
    }
    grain.value = input('grain').checked ? 1 : 0
    if (biped) {
      biped.pose(
        ms,
        input('action').value as Action,
        currentRecipe(),
        Number(input('gaze').value) / 100,
        !film && input('joints').checked,
        input('grain').checked,
      )
    }
    ken?.pose(ms, {
      headScale: Number(input('headScale').value) / 100,
      shoulderScale: Number(input('shoulderScale').value) / 100,
      skeleton: !film && input('joints').checked,
      gaze: Number(input('gaze').value) / 100,
    })
    if (pelvis) contact.position.z = pelvis.position.z + 0.04
    const close = shot.value === 'close' || (shot.value === 'auto' && !modular && ms >= 930 && ms < 3450)
    const angle = (Number(input('angle').value) * Math.PI) / 180
    const distance = close ? 2.13 : 3.6
    const target = close ? (biped ? 1.03 : 1.245) : biped ? 0.75 : 0.84
    camera.position.set(Math.sin(angle) * distance, target + (close ? 0.1 : 0.28), Math.cos(angle) * distance)
    camera.lookAt(0, target, 0)
    renderer.render(scene, camera)
  }
  function capture(ms: number) {
    draw(ms, true)
    return canvas.toDataURL('image/png')
  }
  function marker(id: string, obj: Object3D) {
    const p = obj.getWorldPosition(new Vector3()).project(camera)
    const rect = canvas.getBoundingClientRect()
    return {
      id,
      x: rect.x + ((p.x + 1) * rect.width) / 2 - 5,
      y: rect.y + ((1 - p.y) * rect.height) / 2 - 5,
      width: 10,
      height: 10,
    }
  }
  function seek(ms: number) {
    clock = ms
    timeline.value = String(ms)
    document.querySelector('time')!.textContent = (ms / 1000).toFixed(2) + ' / 6.00'
    const action = get('action') as HTMLSelectElement
    get('moment').textContent =
      modular && action.value !== 'performance'
        ? action.selectedOptions[0].textContent
        : Object.entries(cues)
            .filter(([, at]) => at <= ms)
            .at(-1)![0]
    draw(ms)
  }
  function pause() {
    cancelAnimationFrame(frame)
    frame = 0
    play.textContent = clock >= duration ? 'Replay' : 'Play'
  }
  function tick(now: number) {
    seek(Math.min(duration, Math.max(0, now - started)))
    if (clock >= duration) pause()
    else frame = requestAnimationFrame(tick)
  }
  function toggle() {
    if (frame) {
      pause()
      return
    }
    if (clock >= duration) seek(0)
    started = performance.now() - clock
    play.textContent = 'Pause'
    frame = requestAnimationFrame(tick)
  }
  get('loading').hidden = true
  play.disabled = false
  still.disabled = false
  seek(0)
  if (tools) {
    const beats = Object.keys(cues).map((name) => name.toLowerCase())
    Object.assign(window, {
      wglStory: {
        beats,
        takes: [{ id: 'performance', durationMs: duration }],
        inspect(name: string) {
          const ms = Object.values(cues)[beats.indexOf(name)]
          if (ms === undefined) throw Error('Unknown beat: ' + name)
          seek(ms)
          return {
            targets: [
              marker('left-eye', model.getObjectByName('pupilL')!),
              marker('right-eye', model.getObjectByName('pupilR')!),
              ...(ms >= 3450 ? [marker('hand', biped?.hand ?? ken!.hand)] : []),
            ],
            masks: [],
          }
        },
        render(take: string, ms: number) {
          if (take !== 'performance') throw Error('Unknown take')
          return capture(ms)
        },
      },
    })
    return
  }
  new ResizeObserver(() => draw(clock)).observe(canvas)
  if (watch) {
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'button')
    canvas.setAttribute('aria-label', 'Play, pause or replay the story')
    canvas.addEventListener('click', toggle)
    canvas.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        toggle()
      }
    })
    toggle()
    return
  }
  function update() {
    for (const control of document.querySelectorAll<HTMLInputElement>('label input[type=range]')) {
      control.parentElement!.querySelector('output')!.textContent =
        control.value + (['angle', 'elevation'].includes(control.id) ? '°' : '%')
    }
    const params = new URLSearchParams({ watch: '1' })
    for (const id of settings) {
      const field = input(id)
      params.set(id, field.type === 'checkbox' ? String(field.checked) : field.value)
    }
    get('watch').setAttribute('href', '?' + params)
    draw(clock)
  }
  for (const [name, ms] of Object.entries(cues)) {
    const button = document.createElement('button')
    button.textContent = name
    button.addEventListener('click', () => {
      if (modular) input('action').value = 'performance'
      seek(ms)
      pause()
      update()
    })
    get('beats').append(button)
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('nav button')) {
    button.addEventListener('click', () => {
      const controls = document.querySelector('aside')!
      const scrolled = controls.scrollTop > 0
      for (const tab of document.querySelectorAll<HTMLButtonElement>('nav button')) {
        get(tab.dataset.panel!).hidden = button !== tab
        tab.setAttribute('aria-pressed', String(button === tab))
      }
      if (scrolled) controls.scrollTop = 0
    })
  }
  document.querySelector<HTMLButtonElement>('nav button')!.click()
  document.querySelector('aside')!.addEventListener('input', (event) => {
    if (event.target === timeline) {
      seek(Number(timeline.value))
      pause()
      return
    }
    if (event.target === get('action')) {
      seek(0)
      pause()
    }
    if (event.target === preset) elevation.value = String(presets[preset.value])
    update()
  })
  get('save-recipe').addEventListener('click', () => {
    const link = document.createElement('a')
    link.href =
      'data:application/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(currentRecipe(), null, 2) + '\n')
    link.download = 'recipe.json'
    link.click()
  })
  play.addEventListener('click', toggle)
  still.addEventListener('click', () => {
    const link = document.createElement('a')
    link.download = (modular ? recipe.id : 'ken') + '-' + preset.value + '-' + Math.round(clock) + '.png'
    link.href = capture(clock)
    draw(clock)
    link.click()
  })
  get('reset').addEventListener('click', () => {
    for (const field of document.querySelectorAll('input')) {
      field.value = field.defaultValue
      field.checked = field.defaultChecked
    }
    for (const menu of document.querySelectorAll('select')) if (menu !== actor) menu.selectedIndex = 0
    for (const id of slots) input(id).value = recipe[id]
    seek(0)
    pause()
    update()
  })
  update()
}
mount().catch((error) => {
  get('loading').hidden = false
  get('loading').textContent = String(error)
  document.body.dataset.error = String(error)
  console.error(error)
})
