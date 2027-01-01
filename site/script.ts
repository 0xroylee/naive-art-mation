import physics from './play.ts?raw'
import biped from '../examples/studio/src/biped.ts?raw'

// Match the outer closing brace at the declaration's indent. Show the actual
// source before bundling, so each tab stays in sync with the performance.
function excerpt(source: string, name: string) {
  const lines = source.split('\n')
  const start = lines.findIndex((line) => line.trimStart().startsWith('function ' + name + '('))
  const indent = lines[start].indexOf('function')
  const end = lines.indexOf(' '.repeat(indent) + '}', start)
  if (end < start) throw Error('Incomplete excerpt: ' + name)
  return lines
    .slice(start, end + 1)
    .map((line) => line.slice(indent))
    .join('\n')
}
const moves = [
  [
    'Lift a puppet',
    'suspend',
    'The coat follows your hand. The feet lag behind, then swing past it when you stop.',
  ],
  [
    'Throw the boss',
    'release',
    'Let go mid-swing. The last flick sets his speed. The boss is heavier, so the same flick sends him a shorter distance.',
  ],
  [
    'Bump a colleague',
    'collide',
    'A knock at shoulder height can send the next puppet flying. A high throw clears the cast.',
  ],
  ['Walk back', 'advance', 'Each puppet turns towards its mark, walks back, then faces the audience.'],
  [
    'Call the cues',
    'cues',
    'The courier glances sideways before he turns. The attendant uses the same timing, a quarter second later.',
  ],
] as const

export function bindScript(
  canvas: HTMLCanvasElement,
  controls: HTMLFieldSetElement,
  copy: (source: HTMLElement, label: HTMLElement, original: string) => Promise<void>,
) {
  const group = document.getElementById('moves')!
  const filename = document.getElementById('filename')!
  const code = document.querySelector('pre code') as HTMLElement
  const note = document.getElementById('explain')!
  const button = document.getElementById('copy-code')!
  const label = button.querySelector('span')!
  const choices = moves.map(([name], i) => {
    const option = document.createElement('button')
    option.type = 'button'
    option.textContent = name
    option.addEventListener('click', () => select(i))
    group.append(option)
    return option
  })
  function select(index: number) {
    choices.forEach((choice, i) => choice.setAttribute('aria-pressed', String(i === index)))
    const [, name, description] = moves[index]
    const cues = name === 'cues'
    const source = excerpt(cues ? biped : physics, name)
    filename.textContent = cues ? 'biped.ts' : 'play.ts'
    label.textContent = 'Copy code'
    note.textContent = description
    code.replaceChildren()
    for (const part of source.split(
      /(\/\/[^\n]*|\b(?:function|const|let|if|else|return|true|false|number|boolean|for|of)\b)/g,
    )) {
      if (!part) continue
      if (part.startsWith('//') || /^\w+$/.test(part)) {
        const span = document.createElement(part.startsWith('//') ? 'i' : 'b')
        span.textContent = part
        code.append(span)
      } else code.append(part)
    }
    code.parentElement!.scrollTop = 0
  }
  button.addEventListener('click', () => void copy(code, label, 'Copy code'))
  canvas.addEventListener('cue', (event) => {
    const { state } = (event as CustomEvent).detail
    if (state === 'held') select(0)
    if (state === 'released') select(1)
  })
  controls.addEventListener('click', (event) => {
    const action = (event.target as Element).closest('button')?.dataset.action
    if (action) select(action === 'reset' ? 1 : 4)
  })
  select(1)
}
