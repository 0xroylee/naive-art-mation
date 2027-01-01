import {
  Foley,
  type Language,
  type Line,
  preferred,
  line,
  readTarget,
  challenge,
  makeCard,
  share,
} from '@naive-art-mation/engine'
import { game, demo, duration, cueAt, type Action } from './rules.ts'
import { createScene } from './scene.ts'
import './style.css'

const byId = (id: string) => document.getElementById(id)!
const world = byId('world') as HTMLCanvasElement
const hold = byId('hold') as HTMLButtonElement
const root = byId('game')
const sound = new Foley()
const target = Math.min(100, readTarget(location.search))
const replay = new URLSearchParams(location.search).has('replay')
const languages: Language[] = ['zh-Hant', 'ja', 'en']
let saved: string | null = null
try {
  saved = localStorage.getItem('freeze-language')
} catch {
  /* Storage may be disabled. */
}
let lang = preferred(saved, navigator.languages)
const tr = (words: Line) => line(words, lang)
const signals = {
  safe: ['前進', '進め', 'MOVE'],
  warning: ['快放手', '離して', 'LET GO'],
  watch: ['別動', '動くな', 'FREEZE'],
} as const
function labels() {
  document.documentElement.lang = lang
  byId('language').textContent = tr(['繁', '日', 'EN'])
  byId('audio').ariaLabel = tr(['音效', '効果音', 'Sound'])
  byId('language').ariaLabel = tr(['語言', '言語', 'Language'])
  byId('retry').textContent = tr(['再試一次', 'もう一度', 'Try again'])
  byId('share').textContent = tr(['挑戰朋友', '友達に挑戦', 'Challenge a friend'])
  byId('target').textContent =
    target < 0
      ? tr(['目標 100', '目標 100', 'GOAL 100'])
      : tr(['挑戰目標 ', 'チャレンジ ', 'CHALLENGE ']) + Math.min(100, target + 1)
}
labels()
const stage = await createScene(world)
let session = game.start(1)
let start = 0
let pointer: number | undefined
let current = session.sample(0)
let previousCue = ''
let previousStatus = ''
let previousLang = ''
let previousScore = -1
function render(state: typeof current, ms: number) {
  current = state
  const { status, held, score, elapsed } = state
  const cue = cueAt(elapsed)
  const done = status === 'lost' || status === 'won'
  if (previousCue !== cue || previousStatus !== status || previousLang !== lang) {
    if (!replay && previousCue !== cue && status === 'playing') {
      if (cue === 'warning') sound.noise(0.42, 1800, 0.55)
      if (cue === 'safe') sound.tone(720, 0.1)
    }
    if (previousStatus !== status && done) sound.tone(status === 'won' ? 1050 : 93, 0.6, 0.22)
    previousCue = cue
    previousStatus = status
    previousLang = lang
    root.dataset.state = status
    root.dataset.cue = cue
    byId('result').hidden = !done
    byId('ending').textContent =
      status === 'lost' ? tr(['被抓了', '見つかった', 'CAUGHT']) : tr(['逃脫成功', '脱出成功', 'ESCAPED'])
    const goal = Math.min(100, target + 1)
    byId('points').textContent =
      score +
      ' / 100' +
      (target >= 0
        ? score >= goal
          ? tr([' · 挑戰成功', ' · 達成', ' · Goal met'])
          : ' · ' + tr(['目標 ', '目標 ', 'Goal ']) + goal
        : '')
    byId('signal').textContent =
      status === 'ready'
        ? tr(['趁她沒看時前進', 'よそ見の隙に進め', 'Move while she looks away'])
        : tr(signals[cue])
    byId('hint').textContent =
      cue === 'watch'
        ? tr(['等她移開視線', '目をそらすまで待つ', 'Wait until she looks away'])
        : tr(['光線變暗時立刻放手', '暗くなったらすぐ離して', 'Release when the screen dims'])
    hold.textContent = cue === 'safe' ? tr(['按住前進', '長押しで進む', 'Hold to move']) : tr(signals[cue])
  }
  if (score !== previousScore) {
    byId('score').textContent = String(score).padStart(3, '0')
    byId('bar').style.width = score + '%'
    previousScore = score
  }
  const travel = Math.min(1, Math.max(0, (elapsed - state.changedAt) / 116))
  const pressure = status === 'playing' ? (held ? travel : 1 - travel) : 0
  stage.draw(status === 'ready' ? ms % 1700 : elapsed, score, pressure, status === 'lost')
}
function seek(ms: number) {
  stage.resize()
  const state = game.seek(demo, ms)
  render(state, ms)
  return { ...state, eyes: stage.eyes() }
}
declare global {
  interface Window {
    __REPLAY__?: { marks: { watch: number; warning: number }; duration: number; seek: typeof seek }
  }
}
byId('language').addEventListener('click', () => {
  lang = languages[(languages.indexOf(lang) + 1) % languages.length]
  try {
    localStorage.setItem('freeze-language', lang)
  } catch {
    /* Session only. */
  }
  labels()
  render(current, current.elapsed)
})
byId('audio').addEventListener('click', () => {
  sound.toggle()
  byId('audio').ariaPressed = String(sound.on)
  sound.tone(660, 0.12)
})
byId('retry').addEventListener('click', () => {
  session = game.start(1)
  start = 0
  pointer = undefined
  byId('link').hidden = true
  render(session.sample(0), 0)
})
byId('share').addEventListener('click', async () => {
  const url = challenge(current.score, location.href)
  const link = byId('link') as HTMLAnchorElement
  link.href = url
  link.textContent = url
  link.hidden = false
  await share(await makeCard(world, current.score, 'FREEZE'), url, 'FREEZE')
})
function act(action: Action) {
  const now = performance.now()
  if (!start && action === 'press') {
    sound.unlock()
    start = now
  }
  if (start) session.input(action, now - start)
}
hold.addEventListener('pointerdown', (e) => {
  if (pointer !== undefined || e.button !== 0 || replay) return
  pointer = e.pointerId
  hold.setPointerCapture(pointer)
  act('press')
})
function release(e: PointerEvent) {
  if (e.pointerId !== pointer) return
  pointer = undefined
  act('release')
}
hold.addEventListener('lostpointercapture', release)
hold.addEventListener('pointerup', release)
hold.addEventListener('pointercancel', release)
hold.addEventListener('contextmenu', (e) => e.preventDefault())
hold.addEventListener('keydown', (e) => {
  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !replay) act('press')
})
hold.addEventListener('keyup', (e) => {
  if ((e.key === ' ' || e.key === 'Enter') && !replay) act('release')
})
window.addEventListener('blur', () => {
  if (!replay) act('release')
})
window.addEventListener('resize', () => {
  stage.resize()
  render(current, current.elapsed)
})
function loop() {
  const now = performance.now()
  if (!start || previousStatus === 'playing' || previousStatus === 'ready')
    render(session.sample(start ? now - start : 0), start ? now - start : now)
  requestAnimationFrame(loop)
}
if (replay) {
  seek(0)
  window.__REPLAY__ = { duration, marks: { watch: 3150, warning: 2350 }, seek }
} else loop()
hold.disabled = false
