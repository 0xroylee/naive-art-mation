import { stage } from './stage'
import { limit, decide, beats, takes, atBeat, duration, type Route, type Ending } from './director'
import { labels, caption, type Line } from './lines'

const root = document.querySelector('main')!
const canvas = document.querySelector('canvas')!
const pause = document.querySelector<HTMLButtonElement>('#pause')!
const actions = document.querySelector('#actions')!
const heading = document.querySelector('h1')!
const status = document.querySelector('[role=status]')!
const language = document.querySelector('select')!
const line = (text: Line) => text[Number(language.value)]
const tools = new URLSearchParams(location.search).get('naivemation')
type Phase = 'idle' | 'playing' | 'paused' | 'choice' | 'ending'

async function start() {
  const loaded = await stage(canvas)
  if (!loaded) return
  const scene = loaded
  let route: Route = {}
  let ms = 0
  let origin = 0
  let frame = 0
  let phase: Phase = 'idle'
  function paint() {
    scene.draw(ms, route)
    const text = phase === 'idle' ? '' : line(caption(ms / 1000, route))
    if (status.textContent !== text) status.textContent = text
  }
  function show(next: Phase) {
    phase = next
    root.dataset.phase = phase
    root.dataset.ending = route.ending ?? ''
    heading.hidden = phase !== 'idle' && phase !== 'ending'
    heading.textContent = line(phase === 'ending' ? labels[route.ending!] : labels.intro)
    pause.hidden = phase !== 'playing' && phase !== 'paused'
    pause.textContent = line(phase === 'paused' ? labels.resume : labels.pause)
    actions.replaceChildren()
    function action(key: keyof typeof labels, handler: () => void) {
      const button = document.createElement('button')
      button.textContent = line(labels[key])
      button.dataset.action = key
      button.addEventListener('click', handler)
      actions.append(button)
    }
    if (phase === 'idle' || phase === 'ending')
      action(phase === 'idle' ? 'start' : 'retry', () => {
        route = {}
        ms = 0
        play()
      })
    if (phase === 'playing') action('skip', stopAtGate)
    if (phase === 'choice') {
      const options = route.choice ? (['share', 'wait'] as const) : (['hide', 'sleep'] as const)
      for (const key of options)
        action(key, () => {
          route = decide(route, key)
          play()
        })
    }
    paint()
  }
  function stopAtGate() {
    cancelAnimationFrame(frame)
    ms = limit(route)
    show(ms === duration ? 'ending' : 'choice')
  }
  function tick(now: number) {
    ms = Math.max(ms, now - origin)
    if (ms >= limit(route)) {
      stopAtGate()
      return
    }
    paint()
    frame = requestAnimationFrame(tick)
  }
  function play() {
    origin = performance.now() - ms
    show('playing')
    frame = requestAnimationFrame(tick)
  }
  function stop() {
    cancelAnimationFrame(frame)
    show('paused')
  }
  if (tools === 'film' || tools === 'critique') {
    Object.assign(window, {
      naivemationStory: {
        beats: Object.keys(beats),
        takes: Object.keys(takes).map((id) => ({ id, durationMs: duration })),
        inspect(name: keyof typeof beats) {
          if (!Object.hasOwn(beats, name)) throw Error('Unknown cue')
          const sample = atBeat(name)
          ms = sample.ms
          route = sample.route
          show(ms === limit(route) ? 'choice' : 'playing')
          const masks = Array.from(
            document.querySelectorAll<HTMLElement>('select,button:not([hidden]),[role=status]'),
          ).map((node) => {
            const { x, y, width, height } = node.getBoundingClientRect()
            return { id: node.id || node.dataset.action || 'caption', kind: 'ui', x, y, width, height }
          })
          return { targets: scene.inspect(ms, route), masks }
        },
        render(id: Ending, time: number) {
          if (!Object.hasOwn(takes, id)) throw Error('Unknown take')
          return scene.capture(time, takes[id])
        },
      },
    })
    return
  }
  language.addEventListener('change', () => {
    document.documentElement.lang = ['zh-Hant', 'ja', 'en'][Number(language.value)]
    show(phase)
  })
  pause.addEventListener('click', () => (phase === 'paused' ? play() : stop()))
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase === 'playing') stop()
  })
  window.addEventListener('resize', paint)
  show('idle')
}
start().catch((error) => {
  status.textContent = 'The lift could not open.'
  root.dataset.phase = 'error'
  console.error(error)
})
