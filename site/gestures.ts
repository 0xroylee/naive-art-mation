import type { Bounds, createPlay } from './play'

type Play = ReturnType<typeof createPlay>
const names = ['attendant', 'courier', 'boss']

// The orthographic camera shows 4.29 world units across the toy theatre.
export function bindGestures(
  canvas: HTMLCanvasElement,
  play: Play,
  refresh: () => void,
  rotate: (amount: number) => void,
  look: (x: number, y: number) => void,
) {
  const stage = canvas.closest<HTMLElement>('.scene')!
  const hero = stage.closest<HTMLElement>('.hero')!
  stage.classList.add('live')
  function release(cancel: boolean) {
    const index = play.bodies.findIndex((body) => body.held)
    if (index < 0) return
    play.release(cancel, performance.now())
    const body = play.bodies[index]
    if (!cancel)
      canvas.dispatchEvent(
        new CustomEvent('cue', {
          detail: { index, state: 'released', tossed: body.y > 0.36 || Math.hypot(body.vx, body.vy) > 0.95 },
        }),
      )
  }
  const caught = (index: number) =>
    canvas.dispatchEvent(new CustomEvent('cue', { detail: { index, state: 'caught' } }))
  const targets = names.map((name, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'puppet'
    button.setAttribute('aria-label', 'Lift and toss the ' + name)
    button.title = 'Drag up to lift the ' + name
    button.addEventListener('click', (event) => {
      if (event.detail !== 0 || drag || play.bodies.some((b) => b.held)) return
      const body = play.bodies[index]
      // Enter or Space on a puppet in the air is a catch. The toss button's scripted click is not.
      if (body.airborne && event.isTrusted) caught(index)
      canvas.dispatchEvent(new Event('pickup'))
      play.grab(index, body.x, body.y + 1, performance.now())
      play.move(body.x, body.y + 1.45, performance.now())
      refresh()
      const token = ++generation
      window.setTimeout(() => {
        if (token !== generation || !body.held) return
        const now = performance.now()
        play.move(body.x, body.y + 1, now - 65)
        play.move(body.x + (index === 2 ? -0.54 : 0.54), body.y + 1.43, now)
        release(false)
        refresh()
      }, 320)
    })
    stage.append(button)
    return button
  })
  let generation = 0
  let drag:
    | {
        id: number
        index: number
        x: number
        y: number
        offset: number
        mode: 'pending' | 'hold' | 'turn'
        head: boolean
      }
    | undefined
  let holdTimer = 0
  let lastTap = -Infinity
  let tapped = -1
  function world(x: number, y: number) {
    const r = stage.getBoundingClientRect()
    const u = 4.29 / r.width
    return { x: (x - r.left) * u - 2.145, y: (r.top - y) * u + 2.225 }
  }
  function beginHold() {
    if (!drag || drag.mode !== 'pending') return
    const at = world(drag.x, drag.y)
    drag.mode = 'hold'
    if (play.bodies[drag.index].airborne) caught(drag.index)
    canvas.dispatchEvent(new Event('pickup'))
    play.grab(drag.index, at.x, at.y, performance.now())
    if (drag.offset) play.move(at.x, at.y + drag.offset, performance.now())
    refresh()
  }
  stage.addEventListener('pointerdown', (event) => {
    if (drag || !event.isPrimary || event.button !== 0) return
    if (play.bodies.some((b) => b.held)) return
    generation++
    const index = targets.indexOf(event.target as HTMLButtonElement)
    const rect = index >= 0 ? targets[index].getBoundingClientRect() : null
    drag = {
      id: event.pointerId,
      index,
      x: event.clientX,
      y: event.clientY,
      mode: index < 0 ? 'turn' : 'pending',
      offset: event.pointerType === 'touch' ? Math.min(0.31, (24 * 4.29) / stage.clientWidth) : 0,
      head: !!rect && event.clientY < rect.top + 0.32 * rect.height,
    }
    stage.setPointerCapture(event.pointerId)
    if (!rect) return
    // A thrown puppet is down again in under a second, so a press in midair holds at once.
    if (play.bodies[index].airborne) beginHold()
    else holdTimer = window.setTimeout(beginHold, 140)
  })
  stage.addEventListener('pointermove', (event) => {
    if (!drag) {
      if (event.pointerType === 'mouse') {
        const at = world(event.clientX, event.clientY)
        look(at.x / 2.145, (1.14 - at.y) * 0.11)
      }
      return
    }
    if (event.pointerId !== drag.id) return
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y
    if (drag.mode === 'pending') {
      if (Math.hypot(dx, dy) < 7) return
      if (Math.abs(dx) > Math.abs(dy) * 1.4) drag.mode = 'turn'
      else beginHold()
    }
    if (drag.mode === 'turn') {
      rotate((dx * 2 * Math.PI) / stage.clientWidth)
      drag.x = event.clientX
    } else {
      const at = world(event.clientX, event.clientY)
      play.move(at.x, at.y + drag.offset, performance.now())
    }
    refresh()
  })
  function finish(cancel: boolean) {
    clearTimeout(holdTimer)
    generation++
    const d = drag
    drag = undefined
    if (d && stage.hasPointerCapture(d.id)) stage.releasePointerCapture(d.id)
    if (d?.mode === 'pending' && !cancel) {
      canvas.dispatchEvent(new Event('pickup'))
      const now = performance.now()
      if (tapped === d.index && now - lastTap < 340) {
        // Each puppet has a different landing reaction. A second tap cues it in place.
        play.bodies[d.index].recover = 1
        tapped = -1
      } else {
        play.tap(d.index, d.head)
        tapped = d.index
        lastTap = now
      }
    } else release(cancel)
    refresh()
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    stage.addEventListener(type, (event) => {
      if (drag?.id === event.pointerId) finish(type !== 'pointerup')
    })
  }
  stage.addEventListener('pointerleave', () => {
    if (!drag) look(0, 0)
  })
  window.addEventListener('blur', () => finish(true))
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drag) finish(true)
  })

  function placeTargets() {
    const scale = stage.clientWidth / 4.29
    play.bodies.forEach((body, index) => {
      const h = index === 1 ? 1.59 : 1.52
      const width = Math.max(44, (index === 2 ? 0.75 : 0.62) * scale)
      const height = (body.seated && index === 2 ? 1.23 : h) * scale
      const x = (body.x + 2.145) * scale - width / 2
      const y = (2.225 - body.y + (body.seated && index === 2 ? 0.36 : 0)) * scale - height
      const t = targets[index]
      t.style.width = width + 'px'
      t.style.height = height + 'px'
      t.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + -body.angle + 'rad)'
      t.style.zIndex = body.held ? '7' : body.airborne ? '6' : '4'
      const state = body.held
        ? 'held'
        : body.airborne
          ? 'flying'
          : body.perched
            ? 'perched'
            : body.turning && !body.walk
              ? 'turning'
              : body.walk
                ? 'returning'
                : body.hit
                  ? 'hit'
                  : body.tap
                    ? 'tapped'
                    : 'standing'
      if (t.dataset.state !== state) {
        const previous = t.dataset.state
        t.dataset.state = state
        if (previous)
          canvas.dispatchEvent(
            new CustomEvent('cue', { detail: { index, state, hanging: body.hanging, seated: body.seated } }),
          )
      }
    })
  }
  function castBounds() {
    const rects = targets.map((button) => button.getBoundingClientRect())
    const left = Math.min(...rects.map((r) => r.left)),
      top = Math.min(...rects.map((r) => r.top))
    return new DOMRect(
      left,
      top,
      Math.max(...rects.map((r) => r.right)) - left,
      Math.max(...rects.map((r) => r.bottom)) - top,
    )
  }
  function measure(): Bounds {
    const h = hero.getBoundingClientRect()
    const header = document.querySelector('header')!.getBoundingClientRect()
    const upper = world(h.left, header.top)
    const lower = world(h.right, h.bottom)
    const platforms = ['.intro .cta', '.intro h1', '.wordmark img'].map((selector) => {
      const rect = document.querySelector(selector)!.getBoundingClientRect()
      const hang = selector === '.wordmark img'
      const edge = world(
        rect.left,
        hang
          ? rect.bottom - rect.height * 0.25
          : selector === '.intro h1'
            ? rect.top + rect.height * 0.52
            : rect.top,
      )
      return {
        left: edge.x - (hang ? 0.25 : 0),
        right: world(rect.right, 0).x + (hang ? 0.25 : 0),
        y: edge.y,
        kind: hang ? ('hang' as const) : selector === '.intro .cta' ? ('seat' as const) : undefined,
      }
    })
    return { left: upper.x, right: lower.x, top: upper.y, bottom: lower.y, platforms }
  }
  return { measure, placeTargets, castBounds, cancel: () => finish(true) }
}
