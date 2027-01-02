// One number drives the painted sky and the lights on the wood. Everything above
// bindLight is pure, so the keyframes can be checked without a browser.
import type { Scenery } from './scenery'

export type Look = {
  t: number
  night: boolean
  sky: string
  back: string
  mid: string
  ground: string
  sun: string
  key: string
  power: number
  from: [number, number, number]
  fillSky: string
  fillGround: string
  ambient: number
  shadow: string
  shadowOpacity: number
}

type Palette = Omit<Look, 't' | 'night' | 'from'>

const morning: Palette = {
  sky: '#ffdfa6',
  back: '#a9d98c',
  mid: '#63b56e',
  ground: '#93d273',
  sun: '#ffb52e',
  key: '#ffd59a',
  power: 2.6,
  fillSky: '#fff1e6',
  fillGround: '#ecd2a2',
  ambient: 1.6,
  shadow: '#39180c',
  shadowOpacity: 0.32,
}
const noon: Palette = {
  ...morning,
  sky: '#8fd0ee',
  back: '#9ad98a',
  mid: '#58b368',
  ground: '#86d06a',
  sun: '#ffc62e',
  key: '#ffe6bf',
  power: 3.1,
  fillSky: '#fff5eb',
  fillGround: '#efc594',
  ambient: 1.7,
}
const sunset: Palette = {
  ...morning,
  sky: '#ff9e6b',
  back: '#c9a45e',
  mid: '#7e9a55',
  ground: '#b5c766',
  sun: '#ff5a36',
  key: '#ff9e50',
  power: 3.1,
  fillSky: '#ffd4cc',
  fillGround: '#d9a07a',
  ambient: 1.5,
}
const moonlight: Palette = {
  sky: '#1b2a63',
  back: '#2c4a86',
  mid: '#22397a',
  ground: '#2f6577',
  sun: '#fff3c4',
  key: '#96daff',
  power: 2.3,
  fillSky: '#9aa6ff',
  fillGround: '#3a4a78',
  ambient: 1.25,
  shadow: '#0a1029',
  shadowOpacity: 0.4,
}

export const times = { morning: 0.13, noon: 0.5, sunset: 0.87, moon: 0.66 }
export type TimeName = keyof typeof times

const onArc = (t: number) => Math.max(0.03, Math.min(0.97, t))

/** The sun's place in the painting, in the 1200 by 800 units of the scenery. */
export function sunPosition(t: number) {
  const angle = Math.PI * onArc(t)
  return { x: 600 - 540 * Math.cos(angle), y: 520 - 420 * Math.sin(angle) ** 0.6 }
}

const channel = (hex: string, i: number) => Number.parseInt(hex.slice(i, i + 2), 16)

function mix(a: Palette, b: Palette, k: number) {
  const blend = (from: number, to: number) => from * (1 - k) + to * k
  return Object.fromEntries(
    Object.entries(a).map(([name, from]) => {
      const to = b[name as keyof Palette]
      if (typeof from === 'number') return [name, blend(from, to as number)]
      const parts = [1, 3, 5].map((i) =>
        Math.round(blend(channel(from, i), channel(to as string, i)))
          .toString(16)
          .padStart(2, '0'),
      )
      return [name, '#' + parts.join('')]
    }),
  ) as Palette
}

export function lookAt(t: number, night: boolean): Look {
  const at = onArc(t)
  const offset = at - times.noon
  if (night) {
    const side = Math.max(-1, Math.min(1, offset / (times.moon - times.noon)))
    return { t: at, night, ...moonlight, from: [2.2 * side, 4.2, 2.6] }
  }
  const [earlier, later] = at < times.noon ? (['morning', 'noon'] as const) : (['noon', 'sunset'] as const)
  const progress = (at - times[earlier]) / (times[later] - times[earlier])
  const palettes = { morning, noon, sunset }
  // Ease out the original left-hand face light soon after noon.
  const fade = Math.max(0, Math.min(1, offset / 0.12))
  const left = 2.4 * Math.sin(Math.PI * at) * (1 - fade * fade * (3 - 2 * fade))
  return {
    t: at,
    night,
    ...mix(palettes[earlier], palettes[later], Math.max(0, Math.min(1, progress))),
    from: [3.4 * Math.sin(Math.PI * offset) - left, 1.6 + 3.4 * Math.sin(Math.PI * at), 3],
  }
}

const nameOf = (look: Look): TimeName =>
  look.night ? 'moon' : look.t < 0.3 ? 'morning' : look.t > 0.7 ? 'sunset' : 'noon'

/** Ties the four time buttons and the painted sun to the scenery, and to the stage once it exists. */
export function bindLight({
  scenery,
  buttons,
  touch,
}: {
  scenery: Scenery
  buttons: NodeListOf<HTMLButtonElement>
  touch: () => void
}) {
  const { sun, svg } = scenery
  let look = lookAt(times.noon, false)
  let stage: ((look: Look) => void) | undefined
  let dragging = false

  function apply(next: Look) {
    look = next
    const name = nameOf(look)
    document.body.classList.toggle('night', look.night)
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.time === name))
    sun.setAttribute('aria-valuetext', name)
    scenery.paint(look)
    stage?.(look)
  }
  function change(t: number, night: boolean) {
    apply(lookAt(t, night))
    document.dispatchEvent(new CustomEvent('light', { detail: look }))
  }

  for (const button of buttons)
    button.addEventListener('click', () => {
      const name = button.dataset.time as TimeName
      change(times[name], name === 'moon')
    })
  sun.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    // The stage must not read this as the start of a turn.
    event.stopPropagation()
    dragging = true
    sun.setPointerCapture(event.pointerId)
    touch()
  })
  sun.addEventListener('pointermove', (event) => {
    if (!dragging) return
    const box = svg.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width) * 1200
    const y = ((event.clientY - box.top) / box.height) * 800
    // Below the grass line the sun has set.
    change(Math.acos(Math.max(-1, Math.min(1, (600 - x) / 540))) / Math.PI, y > 600)
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    sun.addEventListener(type, () => {
      dragging = false
    })
  // A finger on the sun drags it instead of scrolling the page.
  sun.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false })
  const steps: Record<string, number> = {
    ArrowLeft: -0.04,
    ArrowDown: -0.04,
    ArrowRight: 0.04,
    ArrowUp: 0.04,
  }
  sun.addEventListener('keydown', (event) => {
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    touch()
    change(look.t + step, false)
  })
  apply(look)

  return {
    connect(light: (look: Look) => void) {
      stage = light
      light(look)
    },
  }
}
