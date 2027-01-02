import localRecipe from './recipe.json'
import { isQuadruped } from './dimensions'
import { Color, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadBiped, extras, readRecipe, sizes, slots, wardrobe, type Action } from './character'
import { paintCast, type PaintFinish } from './paint'
import { effect } from './effect'
import { capImpactMs } from './biped'
import { bindKen } from './motion'
import { createEnvironment, bindFootContacts } from './environment'

const get = (id: string) => document.getElementById(id)!
const input = (id: string) => get(id) as HTMLInputElement
const actorName = (id: string) => id[0].toUpperCase() + id.slice(1)
const canvas = document.querySelector('canvas')!
const query = new URLSearchParams(location.search)
const selectedActor = query.get('actor')
const tools = query.has('naiveit')
const watch = query.has('watch') || tools
document.body.classList.toggle('watch', watch)
const kenCues = { Rest: 0, Glance: 1100, Feint: 2200, Release: 3000, Sneeze: 3900, Recovery: 5450 }
const tricks = {
  toss: { Glance: 250, Launch: 900, Apex: 1300, Catch: 1700, Present: 2500 },
  mishap: { Glance: 250, Fumble: 560, Bump: 870, Blink: 920, Crooked: 2200 },
}
const action = get('action') as HTMLSelectElement
function trick() {
  return action.value === 'toss' || action.value === 'mishap' ? action.value : null
}

async function mount() {
  if (query.getAll('engine').some((value) => value !== 'browser')) {
    throw Error('Studio uses the browser. Remove the engine parameter from the URL.')
  }
  if (query.has('sculpt')) {
    const { openSculpt } = await import('./sculpt')
    return openSculpt(selectedActor)
  }
  get('open-proof').addEventListener('click', () => {
    const target = selectedActor === 'attendant' ? '?sculpt&actor=attendant' : '?sculpt'
    window.open(target, '_blank', 'noopener')
  })
  if (isQuadruped(localRecipe)) {
    get('open-proof').classList.remove('modular')
    if (query.has('sheet')) {
      const { terrierSheet } = await import('./sheet')
      return terrierSheet(localRecipe)
    }
    const { openQuadruped } = await import('./quadruped-view')
    return openQuadruped(canvas, localRecipe)
  }
  const recipe = readRecipe(selectedActor)
  if (query.has('workshop')) {
    const { openWorkshop } = await import('./workshop-view')
    return openWorkshop(canvas)
  }
  if (query.has('sheet') || query.has('compare')) {
    const { sheet } = await import('./sheet')
    await sheet(query.has('compare'), recipe)
    return
  }
  get('open-workshop').addEventListener('click', () => {
    location.search = '?workshop'
  })
  const actor = get('actor') as HTMLSelectElement
  const local = readRecipe(null)
  actor.options[1].textContent = actorName(local.id) + (local.id === 'attendant' ? ' (recipe)' : '')
  actor.value = [...actor.options].some((option) => option.value === selectedActor)
    ? selectedActor!
    : local.defaultActor
  const modular = actor.value !== 'ken'
  const performanceCues = modular ? { Rest: 0, Walk: 750, Glance: 2100, Bow: 3220, Offer: 4950 } : kenCues
  for (const slot of slots) {
    const menu = get(slot) as HTMLSelectElement
    for (const [value, label] of Object.entries(wardrobe[slot])) {
      menu.add(new Option(label, value, value === recipe[slot], value === recipe[slot]))
    }
  }
  if (modular) {
    document.body.classList.add('biped')
    document.querySelector('h1')!.textContent = actorName(recipe.id)
    document.title = recipe.id + ' · Naiveit Studio'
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
    input('build').defaultValue = String(Math.round((recipe.build ?? 0) * 100))
    for (const id of extras) input(id).defaultChecked = recipe[id]
    input('finish').value = recipe.finish ?? 'classic'
    input('impact').defaultChecked = recipe.impact ?? false
  }
  actor.addEventListener('change', () => {
    location.search = '?actor=' + actor.value
  })

  const scene = new Scene()
  scene.background = new Color('#d8b687')
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const camera = new PerspectiveCamera(36, 9 / 16, 0.04, 65)
  const { setLight, setGround } = createEnvironment(scene, renderer)
  const biped = modular || tools ? await loadBiped({ propActions: true }) : null
  let impact: ReturnType<typeof effect> | undefined
  const guest = { ...readRecipe('attendant'), head: 'bartender-face', cap: true }
  // Foot patches are siblings of their model. Hide the guest's patches with the guest.
  const guestStage = biped && !modular ? new Scene() : null
  if (guestStage) {
    guestStage.add(biped!.model)
    scene.add(guestStage)
  }
  const model = modular
    ? biped!.model
    : (await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/ken.glb')).scene
  const primaryStage = guestStage ? new Scene() : scene
  if (guestStage) scene.add(primaryStage)
  primaryStage.add(model)
  const kenGrain = modular ? null : paintCast(model)
  const ken = modular ? null : bindKen(model)
  const syncFeet = bindFootContacts(primaryStage, model)
  const syncGuestFeet = guestStage ? bindFootContacts(guestStage, biped!.model) : null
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
    'build',
    ...extras,
    'action',
    'elevation',
    'bearing',
    'angle',
    'gaze',
    'shot',
    'preset',
    'grain',
    'finish',
    'impact',
    'ground',
  ]
  input('ground').value = recipe.ground ?? 'boards'
  if (watch) {
    for (const id of settings) {
      if (id === 'action' && !modular) continue
      const value = query.get(id)
      if (value === null) continue
      const field = input(id)
      if (field instanceof HTMLSelectElement) {
        if (Array.from(field.options).some((o) => o.value === value)) field.value = value
      } else if (field.type === 'checkbox') field.checked = value === 'true'
      else field.value = value
    }
  }
  let duration = 6000
  function currentCues() {
    const id = trick()
    return id ? tricks[id] : performanceCues
  }
  function currentRecipe() {
    const values = { ...recipe, defaultActor: 'biped' }
    for (const id of slots) values[id] = input(id).value
    for (const id of sizes) values[id] = Number(input(id).value) / 100
    values.build = Number(input('build').value) / 100
    for (const id of extras) values[id] = input(id).checked
    values.finish = input('finish').value as PaintFinish
    values.impact = input('impact').checked
    values.ground = input('ground').value as typeof recipe.ground
    return values
  }
  const carving = get('carve')
  const capMount = model.getObjectByName('capMount')
  const focus = new Vector3()
  let editor: ReturnType<typeof import('./cap-editor').capEditor> | undefined
  function draw(ms: number, film = false) {
    const width = film ? 1080 : Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)))
    if (pixels !== width) {
      pixels = width
      renderer.setSize(width, Math.round((width * 16) / 9), false)
    }
    const bearing = Number(input('bearing').value)
    const lightKey = [preset.value, elevation.value, bearing].join('/')
    if (lastLight !== lightKey) {
      setLight(preset.value, Number(elevation.value), bearing)
      get('sun-direction').hidden = ['interior', 'theatre', 'lantern'].includes(preset.value)
      lastLight = lightKey
    }
    kenGrain?.(input('grain').checked)
    const useBiped = modular || !!trick()
    if (guestStage) {
      primaryStage.visible = !useBiped
      guestStage.visible = useBiped
    }
    if (biped && useBiped) {
      const appearance = modular ? currentRecipe() : guest
      biped.pose(
        ms,
        input('action').value as Action,
        appearance,
        Number(input('gaze').value) / 100,
        !film && input('joints').checked,
        input('grain').checked,
      )
      if (appearance.impact && trick() === 'mishap') {
        impact ??= effect(biped.cap, 'impact')
        impact.sample(ms - capImpactMs)
      } else impact?.sample(-1)
    }
    if (!useBiped)
      ken?.pose(ms, {
        headScale: Number(input('headScale').value) / 100,
        shoulderScale: Number(input('shoulderScale').value) / 100,
        skeleton: !film && input('joints').checked,
        gaze: Number(input('gaze').value) / 100,
      })
    const spots = setGround(input('ground').value, ms)
    if (useBiped && syncGuestFeet) syncGuestFeet(spots)
    else syncFeet(spots)
    const close = shot.value === 'close' || (shot.value === 'auto' && !useBiped && ms >= 930 && ms < 3450)
    const angle = (Number(input('angle').value) * Math.PI) / 180
    const detail = !carving.hidden && capMount
    const distance = detail ? 1.42 : close ? 2.13 : 3.6
    const view = detail ? angle + Math.PI / 6 : angle
    if (detail) {
      // Track the socket through the courier's stride and bow. No camera changes on Watch.
      detail.getWorldPosition(focus)
      focus.y -= 0.14
    } else {
      focus.set(0, close ? (useBiped ? 1.03 : 1.245) : useBiped ? 0.75 : 0.84, 0)
    }
    camera.position
      .set(Math.sin(view) * distance, detail ? 0.18 : close ? 0.1 : 0.28, Math.cos(view) * distance)
      .add(focus)
    camera.lookAt(focus)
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
    if (!watch) {
      timeline.value = String(ms)
      document.querySelector('time')!.textContent =
        (ms / 1000).toFixed(2) + ' / ' + (duration / 1000).toFixed(2)
      get('moment').textContent =
        modular && action.value !== 'performance' && !trick()
          ? action.selectedOptions[0].textContent
          : (Object.entries(currentCues())
              .filter(([, at]) => at <= ms)
              .at(-1)?.[0] ?? 'Ready')
    }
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
  function setDuration() {
    duration = trick() ? 3600 : 6000
    timeline.max = String(duration)
  }
  setDuration()
  seek(0)
  if (tools) {
    const takes = { performance: performanceCues, ...tricks }
    const beats = Object.entries(takes).flatMap(([take, cues]) =>
      Object.entries(cues).map(([name, ms]) => ({
        id: (take === 'performance' ? '' : take + '-') + name.toLowerCase(),
        take,
        ms,
      })),
    )
    Object.assign(window, {
      naiveitStory: {
        beats: beats.map((beat) => beat.id),
        takes: Object.keys(takes).map((id) => ({ id, durationMs: id === 'performance' ? 6000 : 3600 })),
        inspect(name: string) {
          const beat = beats.find((entry) => entry.id === name)
          if (!beat) throw Error('Unknown beat: ' + name)
          action.value = beat.take
          setDuration()
          seek(beat.ms)
          const subject = trick() ? biped!.model : model
          return {
            targets: [
              marker('left-eye', subject.getObjectByName('pupilL')!),
              marker('right-eye', subject.getObjectByName('pupilR')!),
              ...(trick()
                ? [marker('parcel', subject.getObjectByName('contactR')!), marker('hand', biped!.hand)]
                : beat.ms >= 3450
                  ? [marker('hand', modular ? biped!.hand : ken!.hand)]
                  : []),
            ],
            masks: [],
          }
        },
        render(take: string, ms: number) {
          if (!Object.hasOwn(takes, take)) throw Error('Unknown take')
          action.value = take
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
        control.value + (['angle', 'elevation', 'bearing'].includes(control.id) ? '°' : '%')
    }
    const params = new URLSearchParams({ watch: '1' })
    for (const id of settings) {
      const field = input(id)
      params.set(id, field.type === 'checkbox' ? String(field.checked) : field.value)
    }
    get('watch').setAttribute('href', '?' + params)
    draw(clock)
  }
  function setBeats() {
    setDuration()
    get('beats').replaceChildren()
    for (const [name, ms] of Object.entries(currentCues())) {
      const button = document.createElement('button')
      button.textContent = name
      button.addEventListener('click', () => {
        if (!trick()) action.value = 'performance'
        seek(ms)
        pause()
        update()
      })
      get('beats').append(button)
    }
  }
  setBeats()
  for (const button of document.querySelectorAll<HTMLButtonElement>('nav button')) {
    button.addEventListener('click', () => {
      const controls = document.querySelector('aside')!
      const scrolled = controls.scrollTop > 0
      for (const tab of document.querySelectorAll<HTMLButtonElement>('nav button')) {
        get(tab.dataset.panel!).hidden = button !== tab
        tab.setAttribute('aria-pressed', String(button === tab))
      }
      if (scrolled) controls.scrollTop = 0
      if (biped && !carving.hidden) {
        input('cap').checked = true
        update()
        get('carve-status').textContent = 'Loading the carving tools…'
        import('./cap-editor')
          .then(({ capEditor }) => {
            if (carving.hidden) return
            editor ??= capEditor(biped.setCap, () => draw(clock))
            editor.open()
          })
          .catch(() => {
            get('carve-status').textContent = 'Could not load the carving tools. Select Carve to retry.'
          })
      } else {
        editor?.close()
        draw(clock)
      }
    })
  }
  document.querySelector<HTMLButtonElement>('nav button')!.click()
  document.querySelector('aside')!.addEventListener('input', (event) => {
    if (event.target === timeline) {
      seek(Number(timeline.value))
      pause()
      return
    }
    if (event.target === action) {
      setBeats()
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
  window.addEventListener('pagehide', () => editor?.close())
  get('reset').addEventListener('click', () => {
    for (const field of document.querySelectorAll('input')) {
      field.value = field.defaultValue
      field.checked = field.defaultChecked
    }
    if (!carving.hidden) document.querySelector<HTMLButtonElement>('button[data-panel="cast"]')!.click()
    editor?.reset()
    for (const menu of document.querySelectorAll('select')) if (menu !== actor) menu.selectedIndex = 0
    for (const id of slots) input(id).value = recipe[id]
    input('finish').value = recipe.finish ?? 'classic'
    input('ground').value = recipe.ground ?? 'boards'
    setBeats()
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
