import physics from './play.ts?raw'
import light from './light.ts?raw'
import biped from '../examples/studio/src/biped.ts?raw'
import character from '../examples/studio/src/character.ts?raw'
import cap from '../examples/studio/art/cap.sculta?raw'

// Match the outer closing brace at the declaration's indent. Show the actual
// source before bundling, so each tab stays in sync with the performance.
function excerpt(source: string, name: string) {
  const lines = source.split('\n')
  const start = lines.findIndex((line) =>
    line
      .trimStart()
      .replace(/^export /, '')
      .startsWith('function ' + name + '('),
  )
  if (start < 0) throw Error('Missing excerpt: ' + name)
  const indent = lines[start].length - lines[start].trimStart().length
  const end = lines.indexOf(' '.repeat(indent) + '}', start)
  if (end < start) throw Error('Incomplete excerpt: ' + name)
  return lines
    .slice(start, end + 1)
    .map((line) => line.slice(indent))
    .join('\n')
    .replace(/^export /, '')
}
const moves = [
  {
    title: 'Call the cues',
    file: 'examples/studio/src/biped.ts',
    source: () => excerpt(biped, 'cues'),
    note: 'The courier glances sideways before he turns. The attendant uses the same timing, a quarter second later.',
  },
  {
    title: 'Swap a hat',
    file: 'examples/studio/src/character.ts',
    source: () => excerpt(character, 'pose'),
    note: 'Every part hangs on the same pegs as the courier. Swapping one hides a carving and shows another.',
  },
  {
    title: 'Lift a puppet',
    file: 'site/play.ts',
    source: () => excerpt(physics, 'suspend'),
    note: 'The coat follows your hand. The feet lag behind, then swing past it when you stop.',
  },
  {
    title: 'Walk back',
    file: 'site/play.ts',
    source: () => excerpt(physics, 'advance'),
    note: 'Each puppet turns towards its mark, walks back, then faces the audience.',
  },
  {
    title: 'Throw the boss',
    file: 'site/play.ts',
    source: () => excerpt(physics, 'release'),
    note: 'Let go mid-swing. The last flick sets his speed. The boss is heavier, so the same flick sends him a shorter distance.',
  },
  {
    title: 'Bump a colleague',
    file: 'site/play.ts',
    source: () => excerpt(physics, 'collide'),
    note: 'A knock at shoulder height can send the next puppet flying. A high throw clears the cast.',
  },
  {
    title: 'Move the sun',
    file: 'site/light.ts',
    source: () => excerpt(light, 'lookAt'),
    note: 'The painted sun and the real light are the same number.',
  },
  {
    title: 'Carve a cap',
    file: 'examples/studio/art/cap.sculta',
    source: () => cap.trimEnd(),
    note: 'This is the whole hat. Your agent writes files like this one, and you can change any number in them.',
  },
]
const at = (title: string) => moves.findIndex((move) => move.title === title)
const verbs: Record<string, number> = {
  animate: at('Call the cues'),
  dress: at('Swap a hat'),
  move: at('Lift a puppet'),
  throw: at('Throw the boss'),
  light: at('Move the sun'),
  make: at('Carve a cap'),
}
// Matches are comments or keywords. Sculta comments start a line with #.
const typescript = /(\/\/[^\n]*|\b(?:function|const|let|if|else|return|true|false|number|boolean|for|of)\b)/g
const sculta = /(^#[^\n]*|\b(?:def|for|in)\b)/gm

export function bindScript(
  canvas: HTMLCanvasElement,
  controls: HTMLFieldSetElement,
  copy: (source: HTMLElement, label: HTMLElement, original: string) => Promise<void>,
) {
  const group = document.getElementById('moves')!
  const filename = document.getElementById('filename')!
  const code = document.querySelector('#script pre code') as HTMLElement
  const note = document.getElementById('explain')!
  const button = document.getElementById('copy-code')!
  const label = button.querySelector('span')!
  const choices = moves.map(({ title }, i) => {
    const option = document.createElement('button')
    option.type = 'button'
    option.textContent = title
    option.addEventListener('click', () => select(i))
    group.append(option)
    return option
  })
  function select(index: number) {
    choices.forEach((choice, i) => choice.setAttribute('aria-pressed', String(i === index)))
    const { file, source, note: description } = moves[index]
    filename.textContent = file
    label.textContent = 'copy code'
    note.textContent = description
    code.replaceChildren()
    source()
      .split(file.endsWith('.sculta') ? sculta : typescript)
      .forEach((part, i) => {
        if (i % 2 === 0) return code.append(part)
        const span = document.createElement(/^(\/\/|#)/.test(part) ? 'i' : 'b')
        span.textContent = part
        code.append(span)
      })
    code.parentElement!.scrollTop = 0
  }
  button.addEventListener('click', () => void copy(code, label, 'copy code'))
  canvas.addEventListener('cue', (event) => {
    const { state } = (event as CustomEvent).detail
    if (state === 'held') select(at('Lift a puppet'))
    if (state === 'released') select(at('Throw the boss'))
  })
  controls.addEventListener('click', (event) => {
    const action = (event.target as Element).closest('button')?.dataset.action
    if (action) select(at(action === 'reset' ? 'Throw the boss' : 'Call the cues'))
  })
  document.addEventListener('verb', (event) => select(verbs[(event as CustomEvent<string>).detail]))
  select(verbs.animate)
}
