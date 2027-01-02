import './style.css'
import { createStage } from './stage'
import { soundtrackUrl, type FoleyCue } from './foley'
import { beatsFor, finish, landing, launch, pass, takesFor } from './script'
import { decodeRecipe, defaultRecipe, encodeRecipe, type Recipe } from './recipe'

const root = document.querySelector('main')!
const notice = document.querySelector<HTMLElement>('#notice')!
const remix = document.querySelector<HTMLButtonElement>('#remix')!
const save = document.querySelector<HTMLButtonElement>('#save')!

const canvas = document.querySelector('canvas')!
const button = document.querySelector<HTMLButtonElement>('#action')!
const status = document.querySelector<HTMLElement>('footer p')!
const header = document.querySelector('header')!
const editor = document.querySelector<HTMLDialogElement>('#editor')!

function setupEditor(start: (recipe: Recipe) => void) {
  const vest = editor.querySelector<HTMLSelectElement>('#vest')!
  const cue = editor.querySelector<HTMLSelectElement>('#cue')!
  const garnish = editor.querySelector<HTMLSelectElement>('#garnish')!
  const manual = editor.querySelector<HTMLInputElement>('#manual')!
  const feedback = editor.querySelector<HTMLElement>('#feedback')!
  const copyLink = editor.querySelector<HTMLButtonElement>('#copy-link')!
  const copyRecipe = editor.querySelector<HTMLButtonElement>('#copy-recipe')!
  const draft = () => decodeRecipe('#v1.' + vest.value + '.' + garnish.value + '.' + cue.value)!
  let revision = 0

  function update() {
    revision++
    feedback.textContent = ''
    manual.hidden = true
  }

  async function copy(text: string, message: string) {
    update()
    const request = revision
    copyLink.disabled = copyRecipe.disabled = true
    let timer = 0
    try {
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise<never>((_, reject) => {
          timer = window.setTimeout(reject, 3000)
        }),
      ])
      if (request === revision) feedback.textContent = message
    } catch {
      if (request !== revision) return
      feedback.textContent = 'Select and copy the text below.'
      manual.value = text
      manual.hidden = false
      manual.select()
    } finally {
      clearTimeout(timer)
      copyLink.disabled = copyRecipe.disabled = false
    }
  }

  editor.addEventListener('change', update)
  editor.addEventListener('close', update)
  editor.querySelector<HTMLButtonElement>('#close')!.addEventListener('click', () => editor.close())
  editor.querySelector<HTMLButtonElement>('#apply')!.addEventListener('click', () => {
    const recipe = draft()
    history.replaceState(null, '', encodeRecipe(recipe))
    editor.close()
    start(recipe)
    button.focus()
  })
  copyLink.addEventListener('click', () =>
    copy(location.origin + location.pathname + encodeRecipe(draft()), 'Link copied.'),
  )
  copyRecipe.addEventListener('click', () => copy(JSON.stringify(draft()), 'Recipe copied.'))
  return (recipe: Recipe) => {
    vest.value = recipe.vest
    garnish.value = recipe.garnish
    cue.value = recipe.cue
    update()
    editor.showModal()
  }
}

function challenge() {
  const recipe = decodeRecipe(location.hash)
  notice.hidden = recipe !== null
  return recipe ?? defaultRecipe
}

const stage = await createStage(canvas)
const messages = {
  ready: 'Serve after his shoulder drops.',
  playing: 'Watch his shoulder…',
  cue: 'Now! Serve the drink.',
  serve: 'A perfect serve.',
  mishap: 'Too soon. Nice hat, though.',
}
let round = challenge()
let beats = beatsFor(round)
let takes = takesFor(round)

function setRound(recipe: Recipe) {
  round = recipe
  beats = beatsFor(round)
  takes = takesFor(round)
}

let start = 0,
  elapsed = 0,
  input = Infinity,
  frame = 0
function show(state: keyof typeof messages) {
  const locked = Number.isFinite(input) && (state === 'playing' || state === 'cue')
  if (document.body.dataset.state !== state || button.disabled !== locked) {
    document.body.dataset.state = state
    root.dataset.phase = state === 'ready' ? 'idle' : state
    save.hidden = remix.hidden = state !== 'serve' && state !== 'mishap'
    status.textContent = locked ? 'Here it comes…' : messages[state]
    button.textContent =
      state === 'ready' ? 'Start' : state === 'playing' || state === 'cue' ? 'Serve' : 'Replay'
    header.hidden = state !== 'ready' && state !== 'serve' && state !== 'mishap'
    button.disabled = locked
  }
}
function draw() {
  stage.draw(elapsed, input, round)
  show(
    elapsed >= Math.max(input, beats.tell) + finish
      ? pass(input, round).kind
      : elapsed >= beats.tell
        ? 'cue'
        : 'playing',
  )
}
function play() {
  elapsed = performance.now() - start
  draw()
  if (elapsed < (input === Infinity ? beats.tell : Math.max(input, beats.tell) + finish))
    frame = requestAnimationFrame(play)
}
function begin(recipe: Recipe) {
  setRound(recipe)
  notice.hidden = true
  start = performance.now()
  input = Infinity
  cancelAnimationFrame(frame)
  play()
}

const openEditor = setupEditor(begin)
remix.addEventListener('click', () => openEditor(round))
save.addEventListener('click', () => {
  const link = document.createElement('a')
  link.href = stage.capture(elapsed, input, round)
  link.download = 'the-flair-booth.png'
  link.click()
})
window.addEventListener('hashchange', () => {
  if (root.dataset.phase !== 'idle') return
  setRound(challenge())
  stage.draw(0, Infinity, round)
})
button.addEventListener('click', () => {
  const state = document.body.dataset.state
  if (state === 'playing' || state === 'cue') {
    input = performance.now() - start
    cancelAnimationFrame(frame)
    play()
  } else begin(challenge())
})
window.addEventListener('resize', () => stage.draw(elapsed, input, round))
stage.draw(0, input, round)
show('ready')
Object.assign(window, {
  naiveitStory: {
    beats: Object.keys(beats),
    get takes() {
      return takes.map(({ id, durationMs }) => ({ id, durationMs }))
    },
    inspect(id: keyof typeof beats) {
      if (!Object.hasOwn(beats, id)) throw Error('Unknown beat ' + id)
      cancelAnimationFrame(frame)
      elapsed = beats[id]
      input = id === 'mishap' || id === 'flinch' || id === 'spill' ? takes[1].input : takes[0].input
      if (elapsed < input) input = Infinity
      draw()
      if (id === 'setup') show('ready')
      const masks = [header, status, button, notice, remix, save]
        .filter((element) => !element.hidden)
        .map((element) => {
          const { x, y, width, height } = element.getBoundingClientRect()
          return { id: element.id || element.tagName, kind: 'ui', x, y, width, height }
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
    soundtrack(id: string) {
      const take = takes.find((t) => t.id === id)
      if (!take) throw Error('Unknown take ' + id)
      const throwAt = Math.max(take.input, beats.tell)
      const cues: FoleyCue[] = [
        { atMs: beats.pour - 250, kind: 'spill', gain: 0.55 },
        { atMs: beats.cap, kind: 'clack' },
        { atMs: throwAt + launch, kind: 'whoosh', gain: 0.65 },
        { atMs: throwAt + landing, kind: 'thud', gain: 0.7 },
      ]
      if (id === 'serve') {
        cues.push({ atMs: beats.catch + 620, kind: 'clink', gain: 0.65 })
      } else {
        cues.push(
          { atMs: beats.spill - 100, kind: 'spill' },
          { atMs: beats.spill + 90, kind: 'clack', gain: 0.7 },
        )
      }
      return soundtrackUrl(cues, take.durationMs)
    },
    render(id: string, time: number) {
      const take = takes.find((t) => t.id === id)
      if (!take) throw Error('Unknown take ' + id)
      return stage.capture(time, take.input, round, elapsed, input)
    },
  },
})
