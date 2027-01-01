import './style.css'
import { createStage } from './stage'
import { pass, sample } from './script'
import { storyTools } from './story'
import { decodeRecipe, defaultRecipe, encodeRecipe, type Recipe } from './recipe'

const root = document.querySelector<HTMLElement>('#skit')!
const canvas = root.querySelector('canvas')!
const play = root.querySelector<HTMLButtonElement>('#play')!
const save = root.querySelector<HTMLButtonElement>('#save')!
const remix = root.querySelector<HTMLButtonElement>('#remix')!
const status = root.querySelector<HTMLElement>('[role="status"]')!
const notice = root.querySelector<HTMLElement>('#notice')!
const editor = document.querySelector<HTMLDialogElement>('#editor')!

function setupEditor(start: (recipe: Recipe) => void) {
  const tie = editor.querySelector<HTMLSelectElement>('#tie')!
  const cue = editor.querySelector<HTMLSelectElement>('#cue')!
  const swatch = editor.querySelector<SVGElement>('#swatch')!
  const manual = editor.querySelector<HTMLInputElement>('#manual')!
  const feedback = editor.querySelector<HTMLElement>('#feedback')!
  const copyLink = editor.querySelector<HTMLButtonElement>('#copy-link')!
  const copyRecipe = editor.querySelector<HTMLButtonElement>('#copy-recipe')!
  const draft = () => decodeRecipe('#v1.' + tie.value + '.' + cue.value)!
  let revision = 0

  function update() {
    revision++
    swatch.dataset.tie = tie.value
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
    play.focus()
  })
  copyLink.addEventListener('click', () =>
    copy(location.origin + location.pathname + encodeRecipe(draft()), 'Link copied.'),
  )
  copyRecipe.addEventListener('click', () => copy(JSON.stringify(draft()), 'Recipe copied.'))
  return (recipe: Recipe) => {
    tie.value = recipe.tie
    cue.value = recipe.cue
    update()
    editor.showModal()
  }
}

function challenge() {
  const recipe = decodeRecipe(location.hash)
  notice.hidden = recipe !== null
  notice.textContent = recipe ? '' : 'Unknown challenge. Playing the original.'
  return recipe ?? defaultRecipe
}

async function run() {
  const stage = await createStage(canvas)
  let round = challenge()
  let startedAt: number | null = null
  let take: ReturnType<typeof pass> | null = null

  function present(phase: string, text: string, label: string) {
    root.dataset.phase = phase
    status.textContent = text
    play.textContent = label
    play.disabled = phase === 'reacting'
    save.hidden = remix.hidden = phase !== 'spill' && phase !== 'handoff'
  }

  const mode = new URLSearchParams(location.search).get('naivemation')
  if (mode === 'critique' || mode === 'film') {
    storyTools(
      stage,
      [
        ['title', root.querySelector('h1')!],
        ['status', status],
        ['notice', notice],
        ['pass', play],
        ['remix', remix],
        ['save', save],
      ],
      (beat) => {
        if (beat === 'tell') present('playing', 'Wait for his shoulder to drop.', 'Pass the cup')
        else if (beat === 'spill') present('spill', 'He’ll wear that all day.', 'Try again')
        else present('handoff', 'He takes his cup without a word.', 'Play again')
      },
      round,
    )
    return
  }

  function start(recipe: Recipe) {
    round = recipe
    take = null
    startedAt = performance.now()
    notice.hidden = true
    present('playing', 'Wait for his shoulder to drop.', 'Pass the cup')
  }

  window.addEventListener('hashchange', () => {
    if (root.dataset.phase === 'idle') round = challenge()
  })
  const openEditor = setupEditor(start)
  remix.addEventListener('click', () => openEditor(round))
  play.addEventListener('click', () => {
    if (root.dataset.phase === 'playing' && startedAt !== null) {
      take = pass(performance.now() - startedAt, round)
      present('reacting', ' ', 'Passing…')
    } else if (root.dataset.phase !== 'reacting') {
      start(challenge())
    }
  })
  save.addEventListener('click', () => {
    if (startedAt === null) return
    const link = document.createElement('a')
    link.href = stage.capture(sample(performance.now() - startedAt, take, round))
    link.download = 'the-handoff.png'
    link.click()
  })

  function frame(now: number) {
    const pose = sample(startedAt === null ? 0 : now - startedAt, take, round)
    stage.draw(pose)
    if (root.dataset.phase === 'reacting' && pose.finished) {
      if (take?.kind === 'spill') present('spill', 'He’ll wear that all day.', 'Try again')
      else present('handoff', 'He takes his cup without a word.', 'Play again')
    }
    requestAnimationFrame(frame)
  }
  frame(performance.now())
  present('idle', 'Wait for his shoulder to drop.', 'Start')
}

run().catch((error) => {
  root.dataset.phase = 'error'
  play.disabled = save.hidden = remix.hidden = true
  status.textContent = 'The scene could not load.'
  console.error(error)
})
