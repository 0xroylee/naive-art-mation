import { MathUtils, type Object3D, type PerspectiveCamera, Vector3 } from 'three'
import { limbIK } from './ik'
import type { Skeleton } from './skeleton'

const point = (node: Object3D) => node.getWorldPosition(new Vector3())
const field = (id: string) => document.getElementById(id) as HTMLInputElement
const vector = (p: Vector3) =>
  'new Vector3(' +
  p
    .toArray()
    .map((v) => +v.toFixed(5))
    .join(', ') +
  ')'

export function rigView(
  canvas: HTMLCanvasElement,
  skeleton: Skeleton,
  camera: PerspectiveCamera,
  draw: () => void,
  pose: (action: 'rest' | 'bow' | 'walk') => void,
) {
  const panel = field('rig')
  panel.innerHTML = `
    <div class="row">
      <label>Test pose <select id="rig-pose">
        <option value="rest">Rest</option><option value="bow">Bow</option><option value="walk">Step</option>
      </select></label>
      <button id="rig-reset">Reset rig</button>
    </div>
    <p>Drag a <b class="target">hand or foot</b> to reach. Move a <b class="hint">guide</b> to bend the elbow or knee. Arrow keys fine-tune.</p>
    <div class="row">
      <label class="check"><input id="rig-sockets" type="checkbox">Sockets</label>
      <label class="check"><input id="rig-limits" type="checkbox" checked>Limits</label>
      <label class="check"><input id="rig-controls" type="checkbox">Face</label>
    </div>
    <label>IK <output id="weight-value"></output><input id="rig-weight" type="range" min="0" max="100" value="100"></label>
    <output id="rig-status" role="status"></output>
    <code id="rig-source" tabindex="0"></code>`
  const overlay = document.createElement('div')
  overlay.id = 'rig-overlay'
  overlay.hidden = true
  overlay.innerHTML = '<svg aria-hidden="true"></svg>'
  canvas.after(overlay)
  const svg = overlay.querySelector('svg')!
  const chains = skeleton.chains.map(({ name, angles }) => {
    const [root, mid, tip] = skeleton.chain(name)
    const solver = limbIK(skeleton, name)
    return { name, angles, root, mid, tip, solver, target: new Vector3(), hint: new Vector3() }
  })
  let selected = chains[0]
  function reset() {
    const action = field('rig-pose').value
    pose(action === 'bow' || action === 'walk' ? action : 'rest')
    for (const { root, mid, tip, solver, target, hint } of chains) {
      solver.captureFK()
      target.copy(point(tip))
      // Extend the existing bend away from the chain axis without moving the hinge.
      const axis = target.clone().sub(point(root)).normalize()
      const hinge = point(mid)
      const along = hinge.clone().sub(point(root)).dot(axis)
      const base = point(root).addScaledVector(axis, along)
      hint.subVectors(hinge, base).setLength(0.21).add(base)
    }
    field('rig-weight').value = '100'
    update()
  }

  // Keep each drag on a camera-facing plane at the handle's original depth.
  const handles = chains.flatMap((chain) =>
    (['target', 'hint'] as const).map((kind) => {
      const handle = document.createElement('button')
      const name = (kind === 'target' ? chain.tip : chain.mid).name
      handle.dataset[kind] = name
      handle.title = name + (kind === 'target' ? ' target' : ' bend guide')
      handle.setAttribute('aria-label', handle.title)
      overlay.append(handle)
      const world = chain[kind]
      function move(dx: number, dy: number) {
        const p = world.clone().project(camera)
        p.x = MathUtils.clamp(p.x + (2 * dx) / canvas.clientWidth, -0.92, 0.92)
        p.y = MathUtils.clamp(p.y - (2 * dy) / canvas.clientHeight, -0.94, 0.94)
        world.copy(p.unproject(camera))
        selected = chain
        update()
      }
      let x = 0,
        y = 0
      handle.addEventListener('pointerdown', (event) => {
        handle.setPointerCapture(event.pointerId)
        x = event.clientX
        y = event.clientY
        selected = chain
        update()
      })
      handle.addEventListener('pointermove', (event) => {
        if (!handle.hasPointerCapture(event.pointerId)) return
        move(event.clientX - x, event.clientY - y)
        x = event.clientX
        y = event.clientY
      })
      handle.addEventListener('keydown', (event) => {
        const delta = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].indexOf(event.key)
        if (delta < 0) return
        event.preventDefault()
        move([-2, 0, 2, 0][delta], [0, -2, 0, 2][delta])
      })
      return { handle, world, chain, kind }
    }),
  )

  const screen = (world: Vector3) => {
    const p = world.clone().project(camera)
    return { x: ((p.x + 1) * canvas.clientWidth) / 2, y: ((1 - p.y) * canvas.clientHeight) / 2 }
  }
  const line = (a: Vector3, b: Vector3, style: string) => {
    const from = screen(a),
      to = screen(b)
    return `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" class="${style}"/>`
  }
  function update() {
    const weight = Number(field('rig-weight').value) / 100
    field('weight-value').textContent = Math.round(weight * 100) + '%'
    const results = chains.map(({ solver, target, hint }) => solver.solve(target, hint, weight))
    draw()
    let markup = skeleton.links.map(({ from, to }) => line(point(from), point(to), 'link')).join('')
    for (const { handle, world, chain, kind } of handles) {
      const { x, y } = screen(world)
      handle.style.left = x + 'px'
      handle.style.top = y + 'px'
      const missed = kind === 'target' && !results[chains.indexOf(chain)].reachable
      handle.className = missed ? 'miss' : kind
      if (kind === 'hint') markup += line(point(chain.mid), world, 'hint')
      else markup += line(point(chain.tip), world, missed ? 'miss' : 'target')
    }
    const { name, root, mid, tip, angles, target, hint } = selected
    const center = point(mid)
    const upper = point(root).sub(center).normalize()
    const lower = point(tip).sub(center).normalize()
    const degrees = Math.round(MathUtils.radToDeg(upper.angleTo(lower)))
    if (angles && field('rig-limits').checked) {
      const axis = new Vector3().crossVectors(upper, lower).normalize()
      const range = Array.from({ length: 25 }, (_, i) => {
        const angle = MathUtils.lerp(...angles, i / 24)
        const { x, y } = screen(
          upper.clone().applyAxisAngle(axis, MathUtils.degToRad(angle)).multiplyScalar(0.09).add(center),
        )
        return x + ',' + y
      })
      markup += `<polyline points="${range.join(' ')}"/>`
    }
    for (const { node } of skeleton.joints) {
      const { x, y } = screen(point(node))
      markup += `<circle cx="${x}" cy="${y}" r="4"/>`
    }
    for (const group of ['controls', 'sockets'] as const) {
      if (!field('rig-' + group).checked) continue
      for (const { node, name: marker } of skeleton[group]) {
        const { x, y } = screen(point(node))
        markup += `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" class="${group}"><title>${marker}</title></rect>`
      }
    }
    svg.innerHTML = markup
    const result = results[chains.indexOf(selected)]
    const status = field('rig-status')
    status.classList.toggle('miss', !result.reachable)
    const reach = result.reachable ? 'In reach' : 'Out of reach'
    status.textContent = `${mid.name} · ${degrees}° (${angles?.join('–')}°) · ${reach}`
    field('rig-source').textContent = `const ik = limbIK(rig, '${name}')
ik.solve(
  ${vector(target)},
  ${vector(hint)},
  ${weight}
)`
  }
  field('rig-reset').addEventListener('click', () => {
    field('rig-pose').value = 'rest'
    reset()
  })
  field('rig-pose').addEventListener('change', reset)
  panel.addEventListener('input', (event) => {
    if (event.target !== field('rig-pose')) update()
  })
  return {
    update,
    show(visible: boolean) {
      panel.hidden = overlay.hidden = !visible
      if (visible) reset()
    },
  }
}
