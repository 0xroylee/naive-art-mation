import shake from '../examples/flair/src/shake.ts?raw'
import hop from '../examples/meadow/src/hop.js?raw'
import { bindCatch, pokeCaption } from './catch'
import { bindLight } from './light'
import { mountScenery } from './scenery'

const canvas = document.querySelector('canvas')!
const cast = document.querySelector<HTMLElement>('#cast')!
const poke = document.querySelector<HTMLButtonElement>('.poke')!
const hint = document.querySelector<HTMLElement>('#play-hint')!
const day = hint.textContent
const announcement = document.querySelector<HTMLElement>('[role="status"]')!
const sky = bindLight({
  scenery: mountScenery(document.querySelector<HTMLElement>('.scenery')!),
  buttons: document.querySelectorAll<HTMLButtonElement>('[data-time]'),
  touch: () => {},
})
function updateCaption() {
  if (canvas.dataset.sheep && canvas.dataset.sheep !== 'home') return
  const caption = document.body.classList.contains('night') ? 'Night shift. Everyone is lying down.' : day
  if (hint.textContent !== caption) hint.textContent = caption
}
document.addEventListener('light', updateCaption)

function showStill() {
  cast.hidden = false
  canvas.hidden = poke.hidden = hint.hidden = true
  document.querySelector<HTMLElement>('#stage-error')!.hidden = false
}

canvas.addEventListener('webglcontextlost', showStill)
import('./flock')
  .then(async ({ mountFlock }) => {
    const flock = await mountFlock(canvas, () => {
      if (canvas.dataset.sheep === 'walking') hint.textContent = 'Walking back. Still asleep.'
      else updateCaption()
    })
    if (canvas.hidden) return flock.dispose()
    canvas.addEventListener('webglcontextlost', flock.dispose, { once: true })
    sky.connect(flock.light)
    cast.hidden = true
    poke.hidden = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!poke.hidden) bindCatch(canvas, flock, hint)
    poke.addEventListener(
      'click',
      () => {
        if (flock.jump()) hint.textContent = pokeCaption
      },
      { signal: flock.signal },
    )
  })
  .catch(showStill)

const promptButtons = document.querySelectorAll<HTMLButtonElement>('.switcher button')
const copyButton = document.querySelector<HTMLButtonElement>('#copy-prompt')!
const copyLabel = copyButton.querySelector('span')!
const copyAction = () => (document.getElementById('terminal')!.hidden ? 'Copy prompt' : 'Copy command')
for (const button of promptButtons) {
  button.addEventListener('click', () => {
    for (const option of promptButtons) {
      option.setAttribute('aria-pressed', String(option === button))
      document.getElementById(option.getAttribute('aria-controls')!)!.hidden = option !== button
    }
    window.clearTimeout(timers.get(copyLabel))
    copyLabel.textContent = copyAction()
  })
}

const timers = new Map<HTMLElement, number>()
async function copySource(source: HTMLElement, label: HTMLElement, initialText: string) {
  window.clearTimeout(timers.get(label))
  try {
    await navigator.clipboard.writeText(source.textContent!.trim())
  } catch {
    label.textContent = initialText
    window.getSelection()?.selectAllChildren(source)
    announcement.textContent = 'Copy unavailable. Copy the selected text manually.'
    return
  }
  announcement.textContent = 'Copied to clipboard'
  label.textContent = 'Copied!'
  timers.set(
    label,
    window.setTimeout(() => {
      label.textContent = initialText
    }, 1800),
  )
}

copyButton.addEventListener('click', () => {
  void copySource(
    document.querySelector<HTMLElement>('#make .ticket p:not([hidden])')!,
    copyLabel,
    copyAction(),
  )
})

// Each film keeps its own prompt, source and playback state.
for (const [id, source] of [
  ['meadow', hop],
  ['bartender', shake],
] as const) {
  const example = document.getElementById(id)!
  const code = example.querySelector('code')!
  code.textContent = source.trim()
  for (const [selector, target] of [
    ['.listing button', code],
    ['.stub button', example.querySelector('p')!],
  ] as const) {
    const button = example.querySelector<HTMLButtonElement>(selector)!
    const label = button.querySelector('span')!
    const original = label.textContent!
    button.addEventListener('click', () => void copySource(target, label, original))
  }
  const film = example.querySelector('video')!
  let resume = true
  const visibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) {
      if (film.played.length) resume = !film.paused
      if (!film.paused) film.pause()
      return
    }
    // preload="none" defers the movie but browsers still fetch a poster immediately.
    if (!film.poster) film.poster = film.dataset.poster!
    if (resume && film.muted && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      void film.play().catch(() => {
        /* Native controls remain available. */
      })
    }
  })
  visibility.observe(film)
}
