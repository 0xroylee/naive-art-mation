import shake from '../examples/flair/src/shake.ts?raw'
import hop from '../examples/meadow/src/hop.js?raw'
import { bindCommentary } from './commentary'
import { bindLight } from './light'
import { decodeLook } from './look'
import { mountScenery } from './scenery'
import { bindScript } from './script'
import { bindVerbs } from './verbs'
import { bindWardrobe, shareLabel } from './wardrobe'
const canvas = document.querySelector('canvas')!
const cast = document.querySelector<HTMLElement>('#cast')!
const controls = document.querySelector('fieldset')!
const announcement = document.querySelector<HTMLElement>('[role="status"]')!

const tools = document.querySelector<HTMLElement>('#play-tools')!
const scenery = mountScenery(document.querySelector<HTMLElement>('.scenery')!)
bindScript(canvas, controls, copySource)
const choose = bindVerbs()
const sky = bindLight({
  scenery,
  buttons: document.querySelectorAll<HTMLButtonElement>('[data-time]'),
  touch: () => choose('light'),
})

function showStill() {
  document.querySelector<HTMLButtonElement>('#toss')!.disabled = true
  tools.hidden = true
  // Without a stage only the Make panel has something to offer.
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-verb]'))
    button.disabled = button.dataset.verb !== 'make'
  choose('make')
  canvas.closest('.scene')?.classList.remove('live')
  cast.hidden = false
  canvas.hidden = controls.hidden = true
  document.querySelector<HTMLElement>('#stage-error')!.hidden = false
}

canvas.addEventListener('webglcontextlost', showStill)
import('./stage')
  .then(async ({ mountStage }) => {
    const stage = await mountStage(canvas)
    if (canvas.hidden) return
    cast.hidden = true
    controls.disabled = false
    sky.connect(stage.light)
    const look = decodeLook(new URL(location.href).searchParams.get('look'))
    if (look) {
      stage.dress(0, look[0])
      stage.dress(1, look[1])
    }
    bindWardrobe(document.getElementById('wardrobe')!, stage, share)
    bindCommentary(canvas, controls)
    tools.hidden = false
    void import('./record')
      .then(({ bindRecording }) =>
        bindRecording(canvas, document.getElementById('record')!, scenery.image, stage.castBounds),
      )
      .catch(() => {
        announcement.textContent = 'Clip recording is unavailable.'
      })
    canvas.addEventListener('pickup', () => {
      controls.querySelector('.playing')?.classList.remove('playing')
      window.clearTimeout(timer)
    })
    let timer: number
    for (const button of controls.querySelectorAll('button')) {
      button.addEventListener('click', () => {
        const action = button.dataset.action
        if (action === 'reset') stage.reset()
        else if (action === 'walk' || action === 'bow' || action === 'offer' || action === 'performance') {
          stage.perform(action)
        }
        controls.querySelector('.playing')?.classList.remove('playing')
        window.clearTimeout(timer)
        announcement.textContent = 'Puppets: ' + button.textContent!.trim()
        if (action === 'reset') return
        button.classList.add('playing')
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
        timer = window.setTimeout(
          () => button.classList.remove('playing'),
          action === 'performance' ? 6900 : 3300,
        )
      })
    }
  })
  .catch(showStill)

const promptButtons = document.querySelectorAll<HTMLButtonElement>('.switcher button')
const copyButton = document.querySelector<HTMLButtonElement>('#copy-prompt')!
const copyLabel = copyButton.querySelector('span')!
for (const button of promptButtons) {
  button.addEventListener('click', () => {
    for (const option of promptButtons) {
      option.setAttribute('aria-pressed', String(option === button))
      document.getElementById(option.getAttribute('aria-controls')!)!.hidden = option !== button
    }
    copyLabel.textContent = 'Copy prompt'
  })
}

const timers = new Map<HTMLElement, number>()
async function copy(
  text: string,
  label: HTMLElement,
  initialText: string,
  fallback: () => string,
  success = 'Copied to clipboard',
) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    window.clearTimeout(timers.get(label))
    label.textContent = initialText
    announcement.textContent = fallback()
    return
  }
  announcement.textContent = success
  window.clearTimeout(timers.get(label))
  label.textContent = 'Copied!'
  timers.set(
    label,
    window.setTimeout(() => {
      label.textContent = initialText
    }, 1800),
  )
}

function copySource(source: HTMLElement, label: HTMLElement, initialText: string) {
  return copy(source.textContent!.trim(), label, initialText, () => {
    window.getSelection()?.selectAllChildren(source)
    return 'Copy unavailable. Copy the selected text manually.'
  })
}

function share(url: URL, label: HTMLElement) {
  void copy(
    url.href,
    label,
    shareLabel,
    () => {
      history.replaceState(history.state, '', url)
      return 'Copy unavailable. The link is in the address bar.'
    },
    'Link copied',
  )
}

copyButton.addEventListener('click', () => {
  void copySource(
    document.querySelector<HTMLElement>('#make .ticket p:not([hidden])')!,
    copyLabel,
    'Copy prompt',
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
    } else if (resume && film.muted && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      void film.play().catch(() => {
        /* Native controls remain available. */
      })
    }
  })
  visibility.observe(film)
}
