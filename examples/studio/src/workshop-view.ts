import {
  Color,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  WebGLRenderer,
} from 'three'
import { loadBiped } from './character'
import { createEnvironment } from './environment'
import { rigView } from './rig-view'
import { stages, workshop, type WorkshopStage } from './workshop'
import library from './manifest.json'
import courier from '../art/courier.sculta?raw'
import cap from '../art/cap.sculta?raw'
import satchel from '../art/satchel.sculta?raw'
import parcel from '../art/parcel.sculta?raw'

const hints = {
  skeleton: 'The gold dots are pivots. Each limb rotates around its parent joint.',
  blockout: 'Boxes and rounded blanks show the space each carved piece will fill.',
  carve: 'The wireframe reveals the triangles of the finished carving.',
  paint: 'Pigment and brush grain follow each rigid piece as it moves.',
  dress: 'The cap, satchel and parcel meet their attachment points.',
  animation: 'Watch the torso lead the bow. The hands keep their grip on the parcel.',
  effects: 'A short glint marks the end of the bow.',
}

const field = (id: string) => document.getElementById(id) as HTMLInputElement
const title = (name: string) => name[0].toUpperCase() + name.slice(1)
export async function openWorkshop(canvas: HTMLCanvasElement) {
  document.title = 'Courier workshop · Naiveit'
  document.body.classList.add('workshop')
  const buildLabel = 'Courier assembly. Select a visible piece to inspect its source.'
  canvas.setAttribute('aria-label', buildLabel)
  const panel = document.querySelector('aside')!
  panel.innerHTML = `
    <header><a href="?actor=biped">← Studio</a>Naiveit Workshop</header>
    <h1>Making the courier</h1>
    <p class="byline">A reconstruction from the finished puppet.</p>
    <nav aria-label="Workshop mode">
      <button id="build-mode" aria-pressed="true">Build</button>
      <button id="rig-mode" aria-pressed="false">Pose rig</button>
    </nav>
    <div id="build">
    <section class="transport">
      <div class="row"><button id="play" disabled>Play</button><strong id="moment"></strong><time></time></div>
      <input id="time" type="range" min="0" step="1" aria-label="Construction time">
      <div id="chapters"></div>
      <p id="hint"></p>
    </section>
    <label>Explode <input id="explode" type="range" min="0" max="100" value="0"></label>
    <label>Inspect part <select id="piece"></select></label>
    <div class="row"><small></small><button id="locate">Show part</button></div>
    <pre tabindex="0"></pre>
    </div>
    <div id="rig" hidden></div>
    <label>Turn <input id="turn" type="range" min="-180" max="180" value="0"></label>`
  const actor = await loadBiped()
  // The wardrobe loader renames the original coat to make room for its mount.
  actor.model.getObjectByName('courierCoat')!.name = 'coat'
  const pose = (age: number) => actor.pose(1500 + Math.min(age, 3000), 'bow', library.presets.courier)
  pose(0)
  const scene = new Scene()
  scene.background = new Color('#d8b687')
  scene.add(actor.model)
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const camera = new PerspectiveCamera(36, 9 / 16, 0.04, 65)
  createEnvironment(scene, renderer).setLight('theatre', 28, -17)
  const code = new Map<string, { file: string; line: string }>()
  const props: string[] = []
  for (const [file, text] of Object.entries({ courier, cap, satchel, parcel })) {
    for (const line of text.split('\n')) {
      const name = line.match(/^(\w+)\s*=/)?.[1]
      if (!name || name.startsWith('marker')) continue
      code.set(name, { file, line })
      if (file !== 'courier') props.push(name)
    }
  }
  const piece = panel.querySelector('select')!
  const timeline = field('time')
  const play = field('play')
  const buttons = panel.querySelector('#chapters')!
  const names = Object.keys(stages) as WorkshopStage[]
  let playing = false
  let elapsed = 0
  let selected: Mesh | undefined
  const highlight = new MeshBasicMaterial({ color: 0xffc62e })
  let last = ''
  const { skeleton } = actor
  const draw = () => {
    const angle = (Number(field('turn').value) * Math.PI) / 180
    const spread = Number(field('explode').value)
    const distance = 3.15 + spread * 0.012
    camera.position.set(distance * Math.sin(angle), 1.04, distance * Math.cos(angle))
    camera.lookAt(0, 0.76 + spread * 0.0016, 0)
    renderer.render(scene, camera)
  }
  const rig = rigView(canvas, skeleton, camera, draw, (action) => {
    actor.pose(0, action, { ...library.presets.courier, parcel: false })
  })
  const replay = workshop(actor.model, {
    skeleton,
    accessories: props,
    pose,
    render(ms, stage) {
      timeline.value = String(ms)
      elapsed = ms
      if (ms >= replay.duration) playing = false
      play.textContent = playing ? 'Pause' : ms >= replay.duration ? 'Replay' : 'Play'
      panel.querySelector('time')!.textContent = (ms / 1000).toFixed(1) + ' / 14.5 s'
      if (last !== stage) {
        last = stage
        field('moment').textContent = title(stage)
        field('hint').textContent = hints[stage]
        for (const button of buttons.children)
          button.setAttribute('aria-pressed', String(button.textContent === title(stage)))
      }
      if (selected) selected.material = highlight
      draw()
    },
  })
  timeline.max = String(replay.duration)
  function stop() {
    playing = false
    replay.pause()
    selected = undefined
  }
  let resume = 0
  let resumeSpread = '0'
  function mode(editing: boolean) {
    if (editing !== field('rig').hidden) return
    playing = false
    replay.pause()
    if (editing) {
      resume = elapsed
      resumeSpread = field('explode').value
      field('explode').value = '0'
      replay.explode(0)
      replay.seek(stages.animation)
    } else {
      pose(0)
      field('explode').value = resumeSpread
      replay.seek(resume)
      replay.explode(Number(resumeSpread) / 100)
    }
    canvas.setAttribute(
      'aria-label',
      editing ? 'Courier rig. Move the targets and bend guides with arrow keys.' : buildLabel,
    )
    field('build').hidden = editing
    field('build-mode').setAttribute('aria-pressed', String(!editing))
    field('rig-mode').setAttribute('aria-pressed', String(editing))
    rig.show(editing)
  }
  field('rig-mode').addEventListener('click', () => mode(true))
  field('build-mode').addEventListener('click', () => mode(false))
  function choose(name: string) {
    const record = code.get(name)
    if (!record) return
    if (selected) {
      selected = replay.inspect(name)
      replay.sample(elapsed)
    }
    piece.value = name
    panel.querySelector('small')!.textContent = 'art/' + record.file + '.sculta'
    panel.querySelector('pre')!.textContent = record.line
  }
  for (const name of code.keys()) {
    if (replay.inspect(name)) piece.add(new Option(name, name))
  }
  choose('crown')
  piece.addEventListener('change', () => choose(piece.value))
  field('locate').addEventListener('click', () => {
    stop()
    field('explode').value = '58'
    replay.explode(0.58)
    replay.seek('dress')
    selected = replay.inspect(piece.value)
    replay.sample(elapsed)
  })
  canvas.addEventListener('click', (event) => {
    if (!field('rig').hidden) return
    const rect = canvas.getBoundingClientRect()
    const ray = new Raycaster()
    ray.setFromCamera(
      new Vector2(
        ((event.clientX - rect.left) * 2) / rect.width - 1,
        1 - ((event.clientY - rect.top) * 2) / rect.height,
      ),
      camera,
    )
    const visible: Mesh[] = []
    actor.model.traverseVisible((node) => {
      if (node instanceof Mesh && code.has(node.name)) visible.push(node)
    })
    const hit = ray.intersectObjects(visible, false)[0]
    if (hit) choose(hit.object.name)
  })
  for (const name of names) {
    const button = document.createElement('button')
    button.textContent = title(name)
    button.addEventListener('click', () => {
      stop()
      field('explode').value = '0'
      replay.explode(0)
      replay.seek(name)
    })
    buttons.append(button)
  }
  timeline.addEventListener('input', () => {
    stop()
    field('explode').value = '0'
    const next = Number(timeline.value)
    replay.explode(0)
    replay.seek(next)
  })
  const refresh = () => (field('rig').hidden ? replay.sample(elapsed) : rig.update())
  field('turn').addEventListener('input', refresh)
  field('explode').addEventListener('input', () => {
    stop()
    if (elapsed < stages.carve || elapsed >= stages.animation) replay.seek('dress')
    replay.explode(Number(field('explode').value) / 100)
  })
  play.addEventListener('click', () => {
    if (playing) {
      stop()
      replay.sample(elapsed)
      return
    }
    stop()
    field('explode').value = '0'
    replay.explode(0)
    playing = true
    replay.play()
  })
  new ResizeObserver(() => {
    if (!canvas.isConnected) return
    const width = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)))
    renderer.setSize(width, Math.round((width * 16) / 9), false)
    refresh()
  }).observe(canvas)
  field('loading').hidden = true
  play.disabled = false
  replay.seek('skeleton')
  if (new URLSearchParams(location.search).has('rig')) mode(true)
  else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    replay.seek(0)
    playing = true
    replay.play()
  }
}
