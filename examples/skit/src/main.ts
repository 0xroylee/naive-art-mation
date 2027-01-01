import './style.css'
import { createStage } from './stage'
import { pass, sample } from './script'
import { storyTools } from './story'

const root = document.querySelector<HTMLElement>('#skit')!
const canvas = root.querySelector('canvas')!
const play = root.querySelector<HTMLButtonElement>('#play')!
const save = root.querySelector<HTMLButtonElement>('#save')!
const status = root.querySelector<HTMLElement>('[role="status"]')!

async function run() {
  const stage = await createStage(canvas)
  let startedAt = 0
  let take: ReturnType<typeof pass> | null = null

  function present(phase: string, text: string, label: string) {
    root.dataset.phase = phase
    status.textContent = text
    play.textContent = label
    play.disabled = phase === 'reacting'
    save.hidden = phase !== 'spill' && phase !== 'handoff'
  }

  const mode = new URLSearchParams(location.search).get('wgl')
  if (mode === 'critique' || mode === 'film') {
    storyTools(
      stage,
      [
        ['title', root.querySelector('h1')!],
        ['status', status],
        ['pass', play],
        ['save', save],
      ],
      (beat) => {
        if (beat === 'tell') present('playing', 'Wait for his shoulder to drop.', 'Pass the cup')
        else if (beat === 'spill') present('spill', 'He’ll wear that all day.', 'Try again')
        else present('handoff', 'He takes his cup without a word.', 'Play again')
      },
    )
    return
  }
  present('idle', 'Wait for his shoulder to drop.', 'Start')
  play.addEventListener('click', () => {
    if (root.dataset.phase === 'playing') {
      take = pass(performance.now() - startedAt)
      present('reacting', ' ', 'Passing…')
      return
    }
    startedAt = performance.now()
    take = null
    present('playing', 'Wait for his shoulder to drop.', 'Pass the cup')
  })
  save.addEventListener('click', () => {
    const time = performance.now() - startedAt
    const url = stage.capture(sample(time, take))
    const link = document.createElement('a')
    link.href = url
    link.download = 'the-handoff.png'
    link.click()
  })

  function frame(now: number) {
    const pose = sample(startedAt ? now - startedAt : 0, take)
    stage.draw(pose)
    if (root.dataset.phase === 'reacting' && pose.finished) {
      if (take?.kind === 'spill') present('spill', 'He’ll wear that all day.', 'Try again')
      else present('handoff', 'He takes his cup without a word.', 'Play again')
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

run().catch((error) => {
  root.dataset.phase = 'error'
  status.textContent = 'The scene could not load.'
  console.error(error)
})
