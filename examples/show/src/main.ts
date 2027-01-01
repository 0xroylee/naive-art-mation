import './style.css'
import { at, beats, durationMs, sample, type Beat } from './score'
import { createStage } from './stage'

const root = document.querySelector<HTMLElement>('#show')!
const canvas = root.querySelector('canvas')!
const play = root.querySelector<HTMLButtonElement>('#play')!
const status = root.querySelector<HTMLElement>('[role="status"]')!
const title = root.querySelector<HTMLElement>('#title')!
const controls = root.querySelector<HTMLElement>('#controls')!

const captions: Record<Beat, string> = {
  waiting: 'Two keepers, one star.',
  offer: 'The star is offered.',
  handoff: 'The star changes hands.',
  raise: 'The star lights the stage.',
  bow: 'The keepers take a bow.',
}

function mask(element: HTMLElement, kind: 'ui' | 'thumb') {
  const { x, y, width, height } = element.getBoundingClientRect()
  return { id: element.id, kind, x, y, width, height }
}

async function run() {
  const mode = new URLSearchParams(location.search).get('naivemation')
  const stage = await createStage(canvas)
  let pose = sample(0)

  function present(next: typeof pose) {
    pose = next
    stage.draw(pose)
    if (root.dataset.beat === pose.beat) return
    root.dataset.beat = pose.beat
    status.textContent = captions[pose.beat]
  }

  root.dataset.phase = 'idle'
  status.textContent = captions.waiting
  play.disabled = false
  present(pose)

  if (mode === 'critique' || mode === 'film') {
    root.dataset.mode = mode
    Object.assign(window, {
      naivemationStory: {
        beats,
        takes: [{ id: 'performance', durationMs }],
        inspect(beat: Beat) {
          if (!beats.includes(beat)) throw Error('Unknown beat ' + beat)
          present(sample(at(beat)))
          return {
            targets: stage.targets(),
            masks: mode === 'film' ? [] : [mask(title, 'ui'), mask(controls, 'ui'), mask(play, 'thumb')],
          }
        },
        render(take: string, timeMs: number) {
          if (take !== 'performance') throw Error('Unknown take ' + take)
          if (!Number.isFinite(timeMs)) throw Error('Expected a finite time in milliseconds')
          return stage.capture(sample(timeMs), pose)
        },
      },
    })
    return
  }

  const soundtrack = new Audio(import.meta.env.BASE_URL + 'audio/borrowed-light.mp3')
  soundtrack.id = 'soundtrack'
  soundtrack.preload = 'auto'
  root.append(soundtrack)

  window.addEventListener('resize', () => stage.draw(pose))
  function audioFailed() {
    root.dataset.phase = 'error'
    play.textContent = 'Try again'
    play.disabled = false
    status.textContent = 'The soundtrack could not play.'
  }

  function finish() {
    if (root.dataset.phase !== 'playing') return
    soundtrack.pause()
    present(sample(durationMs))
    root.dataset.phase = 'complete'
    play.textContent = 'Replay'
    play.disabled = false
  }

  function frame() {
    if (root.dataset.phase !== 'playing') return
    const timeMs = soundtrack.currentTime * 1000
    if (soundtrack.ended || timeMs >= durationMs) {
      finish()
      return
    }
    present(sample(timeMs))
    requestAnimationFrame(frame)
  }

  play.addEventListener('click', async () => {
    soundtrack.currentTime = 0
    root.dataset.phase = 'starting'
    play.textContent = 'Playing…'
    play.disabled = true
    present(sample(0))
    try {
      await soundtrack.play()
      root.dataset.phase = 'playing'
      if (document.hidden) soundtrack.pause()
      requestAnimationFrame(frame)
    } catch {
      audioFailed()
    }
  })

  soundtrack.addEventListener('ended', finish)
  soundtrack.addEventListener('error', audioFailed)
  document.addEventListener('visibilitychange', () => {
    if (root.dataset.phase !== 'playing') return
    if (document.hidden) soundtrack.pause()
    else void soundtrack.play().catch(audioFailed)
  })
}

run().catch((error) => {
  root.dataset.phase = 'error'
  status.textContent = 'The stage could not load.'
  console.error(error)
})
