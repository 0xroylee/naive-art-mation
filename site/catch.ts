import type { Flock } from './flock'

export const pokeCaption = 'They jumped. Press and hold one to pick it up.'

export function bindCatch(canvas: HTMLCanvasElement, flock: Flock, hint: HTMLElement) {
  const scene = canvas.closest<HTMLElement>('.scene')!
  const { signal } = flock
  scene.classList.add('live')
  let drag: { id: number; index: number; x: number; y: number; held: boolean } | undefined
  let timer = 0
  let lastX = 0
  let lastY = 0

  function point(x: number, y: number) {
    const box = canvas.getBoundingClientRect()
    return { x: (x - box.left) / box.width, y: (y - box.top) / box.height }
  }

  function lift() {
    if (!drag || drag.held) return
    const caught = flock.away(drag.index)
    if (!flock.lift(drag.index, point(drag.x, drag.y))) return
    drag.held = true
    scene.style.cursor = 'grabbing'
    hint.textContent = caught ? 'Caught it. Still asleep.' : 'Got one. Still asleep.'
  }

  function finish(cancel: boolean) {
    const press = drag
    if (!press) return
    drag = undefined
    clearTimeout(timer)
    scene.style.cursor = !cancel && flock.hit(point(lastX, lastY)) >= 0 ? 'grab' : ''
    if (scene.hasPointerCapture(press.id)) scene.releasePointerCapture(press.id)
    if (press.held) {
      flock.release(cancel)
      hint.textContent = 'It flies. Still asleep.'
    } else if (!cancel && flock.jump(press.index)) {
      hint.textContent = pokeCaption
    }
  }

  scene.addEventListener(
    'pointerdown',
    (event) => {
      if (drag) {
        event.stopPropagation()
        return
      }
      if (!event.isPrimary || event.button !== 0) return
      const { clientX: x, clientY: y, pointerId: id } = event
      const index = flock.hit(point(x, y))
      if (index < 0) return
      event.stopPropagation()
      lastX = x
      lastY = y
      drag = { id, index, x, y, held: false }
      scene.setPointerCapture(id)
      if (flock.away(drag.index)) lift()
      else timer = window.setTimeout(lift, 140)
    },
    { capture: true, signal },
  )

  scene.addEventListener(
    'pointermove',
    (event) => {
      const { clientX: x, clientY: y } = event
      if (!drag) {
        if (event.pointerType === 'mouse') scene.style.cursor = flock.hit(point(x, y)) >= 0 ? 'grab' : ''
        return
      }
      if (event.pointerId !== drag.id) return
      lastX = x
      lastY = y
      if (!drag.held) {
        const dx = Math.abs(x - drag.x)
        const dy = Math.abs(y - drag.y)
        if (event.pointerType === 'touch') {
          if (dy >= 7 && dy > dx) return finish(true)
          if (dx < 7) return
        } else if (Math.hypot(dx, dy) < 7) return
        lift()
      }
      if (drag?.held) flock.move(point(x, y))
    },
    { signal },
  )

  scene.addEventListener(
    'touchstart',
    (event) => {
      if (drag) event.stopPropagation()
    },
    { capture: true, signal },
  )
  scene.addEventListener(
    'touchmove',
    (event) => {
      if (drag?.held && event.cancelable) event.preventDefault()
    },
    { passive: false, signal },
  )
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    scene.addEventListener(
      type,
      (event) => {
        if (drag?.id === event.pointerId) finish(type !== 'pointerup')
      },
      { signal },
    )
  }
  window.addEventListener(
    'resize',
    () => {
      if (drag?.held) flock.move(point(lastX, lastY))
    },
    { signal },
  )
  window.addEventListener('blur', () => finish(true), { signal })
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') finish(true)
    },
    { signal },
  )
  signal.addEventListener('abort', () => {
    finish(true)
    scene.classList.remove('live')
    scene.style.cursor = ''
  })
}
