import type { Lane } from './music/songpack'

// Captured per physical press, so a later tap on the same side cannot
// inherit an earlier hold during the two-thumb chord delay.
export type Button = { lane: Lane; held: boolean }

// Keep keys behind an unresolved touch too. A chord belongs to the first thumb.
const pointer = (id: number) => 'pointer:' + id
export function inputs(press: (lane: Lane, ms: number, button?: Button) => void) {
  const queue: { lane: Lane; ms: number; thumb: boolean; button?: Button }[] = []
  function flush(now: number) {
    while (queue.length) {
      const first = queue[0]
      if (first.thumb && now <= first.ms + 60) return first.ms
      queue.shift()
      press(first.lane, first.ms, first.button)
    }
    return now
  }
  function down(lane: Lane, ms: number, thumb = false, button?: Button) {
    flush(ms)
    const other = thumb && queue.find((item) => item.thumb && item.lane !== lane && item.ms <= ms)
    if (other) {
      other.lane = 'horn'
      other.thumb = false
    } else queue.push({ lane, ms, thumb, button })
    flush(ms)
  }
  return { down, flush }
}

export function listen(
  root: HTMLElement,
  down: (lane: Lane, stamp: number, thumb: boolean, button: Button) => void,
  beforeRelease: (stamp: number) => void,
) {
  const keys: Record<string, Lane> = {
    KeyF: 'left',
    ArrowLeft: 'left',
    KeyJ: 'right',
    ArrowRight: 'right',
    Space: 'horn',
  }

  const pressed = new Map<string, Button>()
  function clear() {
    for (const button of pressed.values()) button.held = false
    pressed.clear()
  }
  function press(id: string, lane: Lane, stamp: number, thumb: boolean) {
    const button = { lane, held: true }
    pressed.set(id, button)
    down(lane, stamp, thumb, button)
  }
  function release(id: string, stamp: number) {
    const button = pressed.get(id)
    if (!button) return
    // Credit a tick crossed between the last frame and the release event.
    beforeRelease(stamp)
    button.held = false
    pressed.delete(id)
  }
  function held() {
    const lanes = new Set(Array.from(pressed.values(), (button) => button.lane))
    if (lanes.has('horn') || (lanes.has('left') && lanes.has('right'))) return 'horn'
    return lanes.has('left') ? 'left' : lanes.has('right') ? 'right' : undefined
  }
  window.addEventListener('keydown', (event) => {
    const lane = keys[event.code]
    if (!lane || root.dataset.phase !== 'playing' || event.metaKey || event.ctrlKey || event.altKey) return
    event.preventDefault()
    if (event.repeat || pressed.has(event.code)) return
    press(event.code, lane, event.timeStamp, false)
  })
  window.addEventListener('keyup', (e) => release(e.code, e.timeStamp))
  root.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || root.dataset.phase !== 'playing' || (event.target as Element).closest('button'))
      return
    event.preventDefault()
    const horn = (event.target as Element).closest('#horn')
    const lane = horn ? 'horn' : event.clientX < innerWidth / 2 ? 'left' : 'right'
    if (root.hasPointerCapture(event.pointerId) === false && event.isTrusted)
      root.setPointerCapture(event.pointerId)
    press(pointer(event.pointerId), lane, event.timeStamp, !horn)
  })
  const up = (event: PointerEvent) => release(pointer(event.pointerId), event.timeStamp)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  root.addEventListener('lostpointercapture', up)
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', clear)
  root.addEventListener('contextmenu', (event) => event.preventDefault())
  return { held, clear }
}
