import './style.css'
import messages from './strings.json'
import {
  albumMoments,
  checkpointKey,
  getStored,
  languageKey,
  readCheckpoint,
  sceneMoment,
  scenes,
  start,
  store,
  type Checkpoint,
  type Choice,
  type Moment,
} from './episode'
import { createStage } from './stage'

const root = document.querySelector<HTMLElement>('#episode')!
const title = root.querySelector<HTMLElement>('#title')!
const canvas = root.querySelector('canvas')!
const languageSelect = root.querySelector('select')!
const languageLabel = root.querySelector<HTMLElement>('#language-label')!
const sceneTitle = root.querySelector<HTMLElement>('#scene-title')!
const step = root.querySelector<HTMLElement>('#step')!
const caption = root.querySelector<HTMLElement>('#caption')!
const buttons = root.querySelector<HTMLElement>('#choices')!
const album = root.querySelector<HTMLElement>('#album')!
type Language = keyof typeof messages

function selectedLanguage(): Language {
  const stored = getStored(languageKey)
  if (stored === 'en' || stored === 'ja' || stored === 'zh-Hant') return stored
  const preferred = navigator.language.toLowerCase()
  if (preferred.startsWith('ja')) return 'ja'
  if (preferred.startsWith('zh')) return 'zh-Hant'
  return 'en'
}

let language = selectedLanguage()
for (const option of languageSelect.options) {
  option.textContent = messages[option.value as Language].nativeLabel
}

function showLanguage() {
  const text = messages[language]
  document.documentElement.lang = language
  document.title = text.title
  title.textContent = text.title
  languageLabel.textContent = text.language
  languageSelect.value = language
}

showLanguage()
caption.textContent = messages[language].loading

const takes = scenes.flatMap((scene) => [
  { id: scene, durationMs: 2200, moment: { scene, outcome: 'safe' } as Moment },
  { id: scene + '-mishap', durationMs: 2200, moment: { scene, outcome: 'mishap' } as Moment },
])
const storyFrame = 795
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')

function makeButton(label: string, action: () => void, primary = false) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = label
  if (primary) button.dataset.primary = ''
  button.addEventListener('click', action)
  return button
}

async function run() {
  const stage = await createStage(canvas)
  const previews = new Map<string, string>()
  let checkpoint = readCheckpoint()
  let moment = sceneMoment(checkpoint)
  let enteredAt = performance.now()

  function change(next: Checkpoint) {
    checkpoint = next
    moment = sceneMoment(checkpoint)
    enteredAt = performance.now()
    store(checkpointKey, JSON.stringify(next))
    show()
    stage.draw(moment, reduceMotion.matches ? storyFrame : 0)
    sceneTitle.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }

  function stillFor(picture: Moment) {
    const link = document.createElement('a')
    link.href = stage.capture(picture, storyFrame, 1080, 1920)
    link.download = 'last-lantern-' + picture.scene + '.png'
    link.click()
    stage.draw(sceneMoment(checkpoint), storyFrame)
  }

  function show() {
    const text = messages[language]
    const current = text.scenes[scenes.indexOf(moment.scene)]
    root.dataset.phase = checkpoint.phase
    root.dataset.scene = moment.scene
    root.dataset.outcome = moment.outcome
    buttons.replaceChildren()
    album.replaceChildren()
    album.hidden = checkpoint.phase !== 'album'
    if (checkpoint.phase === 'album') {
      const pictures = albumMoments(checkpoint)
      sceneTitle.textContent = text.ending
      step.textContent = ''
      caption.textContent = pictures.length ? text.endingCaption : text.empty
      for (const picture of pictures) {
        const story = text.scenes[scenes.indexOf(picture.scene)]
        const card = document.createElement('article')
        card.className = 'album-card'
        card.dataset.scene = picture.scene
        const image = document.createElement('img')
        const preview = previews.get(picture.scene) ?? stage.capture(picture, storyFrame, 360, 360)
        previews.set(picture.scene, preview)
        image.src = preview
        image.alt = story.results[1]
        image.width = 360
        image.height = 360
        const details = document.createElement('div')
        const heading = document.createElement('h3')
        heading.textContent = story.title
        const summary = document.createElement('p')
        summary.textContent = story.results[1]
        details.append(
          heading,
          summary,
          makeButton(text.save, () => stillFor(picture)),
        )
        card.append(image, details)
        album.append(card)
      }
      buttons.append(makeButton(text.restart, () => change(start()), true))
      return
    }

    sceneTitle.textContent = current.title
    step.textContent = scenes.indexOf(moment.scene) + 1 + ' / ' + scenes.length
    if (checkpoint.phase === 'choice') {
      caption.textContent = current.setup
      for (const choice of [0, 1] as const satisfies readonly Choice[]) {
        buttons.append(
          makeButton(current.choices[choice], () =>
            change({
              version: 1,
              choices: [...checkpoint.choices, choice],
              phase: 'result',
            }),
          ),
        )
      }
      return
    }
    caption.textContent = current.results[moment.outcome === 'safe' ? 0 : 1]
    const last = checkpoint.choices.length === scenes.length
    buttons.append(
      makeButton(
        last ? text.album : text.continue,
        () =>
          change({
            ...checkpoint,
            phase: last ? 'album' : 'choice',
          }),
        true,
      ),
    )
  }

  const mode = new URLSearchParams(location.search).get('naivemation')
  if (mode === 'critique' || mode === 'film') {
    Object.assign(window, {
      naivemationStory: {
        beats: takes.map(({ id }) => id),
        takes: takes.map(({ id, durationMs }) => ({ id, durationMs })),
        inspect(id: string) {
          const take = takes.find((candidate) => candidate.id === id)
          if (!take) throw Error('Unknown beat: ' + id)
          moment = take.moment
          const current = messages[language].scenes[scenes.indexOf(moment.scene)]
          root.dataset.phase = 'result'
          sceneTitle.textContent = current.title
          caption.textContent = current.results[moment.outcome === 'mishap' ? 1 : 0]
          buttons.replaceChildren(makeButton(messages[language].continue, () => {}, true))
          const masks = [
            ['masthead', title.parentElement!],
            ['story', caption.parentElement!],
          ] as const
          return {
            targets: stage.inspect(moment, storyFrame),
            masks: masks.map(([maskId, element]) => {
              const { x, y, width, height } = element.getBoundingClientRect()
              return { id: maskId, kind: 'ui' as const, x, y, width, height }
            }),
          }
        },
        render(id: string, timeMs: number) {
          const take = takes.find((candidate) => candidate.id === id)
          if (!take) throw Error('Unknown take: ' + id)
          return stage.capture(take.moment, timeMs, 1080, 1920)
        },
      },
    })
    return
  }

  languageSelect.addEventListener('change', () => {
    language = languageSelect.value as Language
    store(languageKey, language)
    showLanguage()
    show()
  })

  show()
  function frame(now: number) {
    stage.draw(moment, reduceMotion.matches ? storyFrame : Math.max(0, now - enteredAt))
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

run().catch((error) => {
  root.dataset.phase = 'error'
  caption.textContent = messages[language].error
  console.error(error)
})
