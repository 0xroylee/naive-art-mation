import { bindScript } from './script'
import { bindCommentary } from './commentary'
const canvas = document.querySelector('canvas')!
const cast = document.querySelector<HTMLElement>('#cast')!
const controls = document.querySelector('fieldset')!
const announcement = document.querySelector<HTMLElement>('[role="status"]')!

const tools = document.querySelector<HTMLElement>('#play-tools')!
function showStill() {
  document.querySelector<HTMLButtonElement>('#whiskers')!.disabled = true
  tools.hidden = true
  document.body.classList.add('no-stage')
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
    bindCommentary(canvas, controls)
    tools.hidden = false
    void import('./record')
      .then(({ bindRecording }) =>
        bindRecording(canvas, document.getElementById('record')!, stage.castBounds),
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
async function copy(source: HTMLElement, label: HTMLElement, initialText: string) {
  const text = source.textContent!.trim()
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const selection = window.getSelection()
    selection?.selectAllChildren(source)
    announcement.textContent = 'Copy unavailable. Copy the selected text manually.'
    return
  }
  announcement.textContent = 'Copied to clipboard'
  window.clearTimeout(timers.get(label))
  label.textContent = 'Copied!'
  timers.set(
    label,
    window.setTimeout(() => {
      label.textContent = initialText
    }, 1800),
  )
}

copyButton.addEventListener('click', () => {
  void copy(document.querySelector<HTMLElement>('.ticket p:not([hidden])')!, copyLabel, 'Copy prompt')
})

bindScript(canvas, controls, copy)
