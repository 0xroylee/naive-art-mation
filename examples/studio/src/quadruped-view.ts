import { Color, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { quadrupedMeasurements, quadrupedSizes, type QuadrupedRecipe } from './dimensions'
import { createEnvironment } from './environment'
import { paintCast, isPaintFinish } from './paint'
import { bindQuadruped, type QuadrupedPose } from './quadruped'

const actions = ['Rest', 'Walk', 'Sit', 'Beg', 'Sniff']

export function terrierPose(action: string, ms: number): QuadrupedPose {
  const t = ms / 1000
  const cycle = Math.sin(2 * Math.PI * t)
  return {
    walk: action === 'walk' ? t : 0,
    sit: action === 'sit' ? 0.96 + 0.04 * Math.cos(Math.PI * t) : 0,
    beg: action === 'beg' ? 0.95 + 0.05 * cycle : 0,
    sniff: action === 'sniff' ? 0.7 + 0.3 * cycle : 0,
    wag: t * (action === 'rest' ? 0.5 : 2),
    tilt: Math.sin(Math.PI * t) * (action === 'beg' ? 0.45 : 0.12),
  }
}

export async function loadTerrier(recipe: QuadrupedRecipe) {
  quadrupedMeasurements(recipe)
  const finish = recipe.finish ?? 'classic'
  if (!isPaintFinish(finish)) throw Error('Unknown paint finish: ' + finish)
  const { scene } = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/dog.glb')
  const grain = paintCast(scene, { finish })
  // Rebind clean pivots on resize. Clones share the painted geometry and materials.
  function bind({ headScale: head, bodyScale: body, legScale: legs }: QuadrupedRecipe) {
    const model = scene.clone()
    return { model, ...bindQuadruped(model, { head, body, legs }) }
  }
  return { bind, grain }
}

const get = (id: string) => document.getElementById(id)!
const input = (id: string) => get(id) as HTMLInputElement
const menu = (id: string) => get(id) as HTMLSelectElement

function download(name: string, href: string) {
  const link = document.createElement('a')
  link.download = name
  link.href = href
  link.click()
}

export async function openQuadruped(canvas: HTMLCanvasElement, recipe: QuadrupedRecipe): Promise<void> {
  const query = new URLSearchParams(location.search)
  document.title = recipe.id + ' · Naiveit Studio'
  const title = document.querySelector('h1')!
  title.textContent = recipe.id
  title.style.overflowWrap = 'anywhere'
  canvas.setAttribute('aria-label', recipe.id + ' character preview')
  document.querySelector('.byline')!.textContent = 'A wire fox terrier follows a scent.'
  document.querySelector('.actor')!.remove()
  get('open-workshop').remove()
  document.querySelector('[data-panel="skeleton"]')!.remove()
  get('gaze').closest('label')!.remove()
  get('ground').closest('label')!.remove()
  get('hint').textContent = 'Scrub through Walk to see the paws move in diagonal pairs.'
  const action = menu('action')
  action.closest('label')!.classList.remove('modular')
  action.replaceChildren()
  menu('finish').closest('label')!.classList.remove('modular')
  get('save-recipe').classList.remove('modular')
  get('watch').textContent = 'Watch ↗'
  const body = get('terrier-body') as HTMLTemplateElement
  get('shoulderScale').closest('label')!.replaceWith(body.content, get('legScale').closest('label')!)
  for (const id of quadrupedSizes) {
    input(id).min = '80'
    input(id).max = '120'
    input(id).defaultValue = String(Math.round(recipe[id] * 100))
  }
  input('angle').defaultValue = '-34'
  menu('shot').options[0].textContent = 'Follow action'
  menu('finish').value = recipe.finish ?? 'classic'
  const settings = [
    ...quadrupedSizes,
    'finish',
    'grain',
    'action',
    'preset',
    'elevation',
    'bearing',
    'shot',
    'angle',
  ]
  const presets: Record<string, number> = {
    morning: 28,
    noon: 74,
    sunset: 9,
    moonlight: 36,
    interior: 42,
    theatre: 54,
    lantern: 15,
  }
  const preset = menu('preset')
  const timeline = input('time')
  const play = get('play') as HTMLButtonElement
  const still = get('still') as HTMLButtonElement
  const scene = new Scene()
  scene.background = new Color('#d8b687')
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const camera = new PerspectiveCamera(36, 9 / 16, 0.04, 65)
  const { setLight } = createEnvironment(scene, renderer)
  const { bind, grain } = await loadTerrier(recipe)
  const current = { ...recipe }
  let actor = bind(current)
  scene.add(actor.model)
  const focus = new Vector3()
  let frame = 0
  let started = 0
  let clock = 0
  function draw(ms: number, capture = false) {
    clock = ms
    timeline.value = String(ms)
    document.querySelector('time')!.textContent = (ms / 1000).toFixed(2) + ' / 6.00'
    const width = capture ? 1080 : Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)))
    if (canvas.width !== width) renderer.setSize(width, Math.round((width * 16) / 9), false)
    actor.pose(terrierPose(action.value, ms))
    const angle = (Number(input('angle').value) * Math.PI) / 180
    const close = input('shot').value === 'close'
    const upright = action.value === 'beg'
    const follow = input('shot').value === 'auto'
    const side = Math.abs(Math.sin(angle))
    // Allow for the muzzle at oblique angles and the raised forepaws in Beg.
    const scale = Math.max(1, current.bodyScale, current.headScale, current.legScale)
    const framing = follow ? (upright ? 1.67 : 1.22 + side * 0.98) : 1.67 + side * 0.6
    const distance = close ? 1.05 * current.headScale : framing * scale
    if (close) actor.head.getWorldPosition(focus).y += 0.04
    else focus.set(0, upright ? 0.34 : 0.22, upright ? -0.085 : 0.055)
    camera.position
      .set(Math.sin(angle) * distance, close ? 0.06 : 0.21, Math.cos(angle) * distance)
      .add(focus)
    camera.lookAt(focus)
    renderer.render(scene, camera)
  }
  function pause() {
    cancelAnimationFrame(frame)
    frame = 0
    play.textContent = clock >= 6000 ? 'Replay' : 'Play'
  }
  function tick(now: number) {
    draw(Math.min(6000, Math.max(0, now - started)))
    if (clock >= 6000) pause()
    else frame = requestAnimationFrame(tick)
  }
  function toggle() {
    if (frame) return pause()
    if (clock >= 6000) draw(0)
    started = performance.now() - clock
    play.textContent = 'Pause'
    frame = requestAnimationFrame(tick)
  }
  function update() {
    const finish = input('finish').value
    if (!isPaintFinish(finish)) throw Error('Unknown paint finish: ' + finish)
    current.finish = finish
    grain.setFinish(finish)
    grain(input('grain').checked)
    if (quadrupedSizes.some((id) => current[id] !== Number(input(id).value) / 100)) {
      for (const id of quadrupedSizes) current[id] = Number(input(id).value) / 100
      scene.remove(actor.model)
      actor = bind(current)
      scene.add(actor.model)
    }
    setLight(preset.value, Number(input('elevation').value), Number(input('bearing').value))
    get('sun-direction').hidden = ['interior', 'theatre', 'lantern'].includes(preset.value)
    get('moment').textContent = action.selectedOptions[0].textContent
    const params = new URLSearchParams({ watch: '1' })
    for (const id of settings) {
      const field = input(id)
      params.set(id, field.type === 'checkbox' ? String(field.checked) : field.value)
      if (field.type === 'range')
        field.parentElement!.querySelector('output')!.textContent =
          field.value + (id.endsWith('Scale') ? '%' : '°')
    }
    get('watch').setAttribute('href', '?' + params)
    draw(clock)
  }
  function selectAction(value: string) {
    action.value = value
    clock = 0
    pause()
    update()
  }
  for (const name of actions) {
    const value = name.toLowerCase()
    action.add(new Option(name, value))
    const button = document.createElement('button')
    button.textContent = name
    button.addEventListener('click', () => selectAction(value))
    get('beats').append(button)
  }
  const tabs = document.querySelectorAll<HTMLButtonElement>('nav button')
  for (const tab of tabs)
    tab.addEventListener('click', () => {
      for (const other of tabs) {
        get(other.dataset.panel!).hidden = other !== tab
        other.setAttribute('aria-pressed', String(other === tab))
      }
    })
  tabs[0].click()
  document.querySelector('aside')!.addEventListener('input', (event) => {
    if (event.target === timeline) {
      draw(Number(timeline.value))
      pause()
      return
    }
    if (event.target === action) return selectAction(action.value)
    if (event.target === preset) input('elevation').value = String(presets[preset.value])
    update()
  })
  get('reset').addEventListener('click', () => {
    for (const id of settings) {
      const field = input(id)
      if (field instanceof HTMLSelectElement) field.selectedIndex = 0
      else if (field.type === 'checkbox') field.checked = field.defaultChecked
      else field.value = field.defaultValue
    }
    menu('finish').value = recipe.finish ?? 'classic'
    selectAction('rest')
  })
  get('save-recipe').addEventListener('click', () =>
    download(
      'recipe.json',
      'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(current, null, 2) + '\n'),
    ),
  )
  still.addEventListener('click', () => {
    draw(clock, true)
    download(recipe.id + '-' + action.value + '.png', canvas.toDataURL('image/png'))
    draw(clock)
  })
  play.addEventListener('click', toggle)
  if (query.has('watch')) {
    for (const id of settings) {
      const value = query.get(id)
      if (value === null) continue
      const field = input(id)
      if (field instanceof HTMLSelectElement) {
        if ([...field.options].some((option) => option.value === value)) field.value = value
      } else if (field.type === 'checkbox') field.checked = value === 'true'
      else field.value = value
    }
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'button')
    canvas.addEventListener('click', toggle)
    canvas.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        toggle()
      }
    })
    toggle()
  }
  update()
  new ResizeObserver(() => draw(clock)).observe(canvas)
  get('loading').hidden = true
  play.disabled = still.disabled = false
}
