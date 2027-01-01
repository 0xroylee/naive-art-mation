import './style.css'
import { createStage } from './stage'
import { beats, finish, result, takes, tell } from './script'

const canvas = document.querySelector('canvas')!
const button = document.querySelector('button')!
const status = document.querySelector('p')!
const header = document.querySelector('header')!
const stage = await createStage(canvas)
const messages = {
  ready: 'Serve after his shoulder drops.',
  playing: 'Watch his shoulder…',
  cue: 'Now! Serve the drink.',
  serve: 'A perfect serve.',
  mishap: 'Too soon. Nice hat, though.',
}
let start = 0,
  elapsed = 0,
  input = Infinity,
  frame = 0
function show(state: keyof typeof messages) {
  const locked = Number.isFinite(input) && (state === 'playing' || state === 'cue')
  if (document.body.dataset.state !== state || button.disabled !== locked) {
    document.body.dataset.state = state
    status.textContent = locked ? 'Here it comes…' : messages[state]
    button.textContent =
      state === 'ready' ? 'Start' : state === 'playing' || state === 'cue' ? 'Serve' : 'Replay'
    header.hidden = state !== 'ready' && state !== 'serve' && state !== 'mishap'
    button.disabled = locked
  }
}
function draw() {
  stage.draw(elapsed, input)
  show(elapsed >= Math.max(input, tell) + finish ? result(input) : elapsed >= tell ? 'cue' : 'playing')
}
function play() {
  elapsed = performance.now() - start
  draw()
  if (elapsed < (input === Infinity ? tell : Math.max(input, tell) + finish))
    frame = requestAnimationFrame(play)
}
button.addEventListener('click', () => {
  const state = document.body.dataset.state
  if (state === 'playing' || state === 'cue') {
    input = performance.now() - start
  } else {
    start = performance.now()
    input = Infinity
  }
  cancelAnimationFrame(frame)
  play()
})
window.addEventListener('resize', () => stage.draw(elapsed, input))
stage.draw(0, input)
show('ready')
Object.assign(window, {
  naivemationStory: {
    beats: Object.keys(beats),
    takes: takes.map(({ id, durationMs }) => ({ id, durationMs })),
    inspect(id: keyof typeof beats) {
      if (!Object.hasOwn(beats, id)) throw Error('Unknown beat ' + id)
      cancelAnimationFrame(frame)
      elapsed = beats[id]
      input = id === 'mishap' || id === 'flinch' || id === 'spill' ? takes[1].input : takes[0].input
      if (elapsed < input) input = Infinity
      draw()
      if (id === 'setup') show('ready')
      const masks = [header, status, button]
        .filter((element) => !element.hidden)
        .map((element) => {
          const { x, y, width, height } = element.getBoundingClientRect()
          return { id: element.tagName, kind: 'ui', x, y, width, height }
        })
      masks.push({
        id: 'thumb',
        kind: 'thumb',
        x: innerWidth * 0.74,
        y: innerHeight * 0.8,
        width: innerWidth * 0.26,
        height: innerHeight * 0.2,
      })
      return { targets: stage.inspect(), masks }
    },
    render(id: string, time: number) {
      const take = takes.find((t) => t.id === id)
      if (!take) throw Error('Unknown take ' + id)
      stage.draw(time, take.input, true)
      return canvas.toDataURL('image/png')
    },
  },
})
