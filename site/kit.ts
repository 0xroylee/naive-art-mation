// The kit page. It shows the parts from kit.css with just enough behaviour to see their states,
// and prints each example's markup from the DOM, so what it prints cannot drift from what it shows.
// Nothing here loads the stage.
import './record.css'
import { lookAt, type TimeName, times } from './light'
import lightSource from './light.ts?raw'
import { mountScenery } from './scenery'

const find = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const all = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
]
const announce = (text: string) => {
  find('#kit-status').textContent = text
}
const press = (buttons: Element[], on: (button: Element) => boolean) => {
  for (const button of buttons) button.setAttribute('aria-pressed', String(on(button)))
}

// The still painting. The sun is not a control here, so it leaves the tab order.
const scenery = mountScenery(find('#painting .scenery'))
for (const name of ['tabindex', 'role', 'aria-label', 'aria-valuemin', 'aria-valuemax'])
  scenery.sun.removeAttribute(name)
scenery.sun.setAttribute('aria-hidden', 'true')
const timeButtons = all<HTMLButtonElement>('#painting [data-time]')
function paint(name: TimeName) {
  scenery.paint(lookAt(times[name], name === 'moon'))
  press(timeButtons, (button) => (button as HTMLButtonElement).dataset.time === name)
}
for (const button of timeButtons)
  button.addEventListener('click', () => paint(button.dataset.time as TimeName))

// Day and night. ?night opens the sheet with the moon up.
function setNight(night: boolean) {
  document.body.classList.toggle('night', night)
  press(all('[data-kit-mode]'), (button) => (button.getAttribute('data-kit-mode') === 'night') === night)
  press(all('[data-kit-night]'), () => night)
  paint(night ? 'moon' : 'noon')
}
for (const button of all('[data-kit-mode]'))
  button.addEventListener('click', () => setNight(button.getAttribute('data-kit-mode') === 'night'))
find('[data-kit-night]').addEventListener('click', () => setNight(!document.body.classList.contains('night')))
setNight(new URLSearchParams(location.search).has('night'))

// Toggles flip. In a [data-kit-one] group one stays chosen, and a tab shows the text it controls.
for (const button of all('.kit-demo [data-kit-example] button[aria-pressed]:not([data-time])')) {
  button.addEventListener('click', () => {
    const group = button.closest('[data-kit-one]')
    if (!group) {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'))
      return
    }
    const buttons = all('button[aria-pressed]:not(:disabled)', group)
    press(buttons, (other) => other === button)
    for (const other of buttons) {
      const target = document.getElementById(other.getAttribute('aria-controls') ?? '')
      if (target && other.closest('section') === target.closest('section')) target.hidden = other !== button
    }
  })
}
// The sample dialog stays open.
find('#dialog form').addEventListener('submit', (event) => event.preventDefault())

// Real source on the board, marked the way the page marks it.
const lines = lightSource.split('\n')
function excerpt(start: string) {
  const from = lines.findIndex((line) => line.startsWith(start))
  return lines
    .slice(from, lines.indexOf('}', from) + 1)
    .join('\n')
    .replace(/^export /, '')
}
const sources: Record<string, string> = {
  lookAt: excerpt('export function lookAt('),
  times: lines.find((line) => line.startsWith('export const times'))!.replace(/^export /, ''),
}
for (const code of all('[data-kit-source]')) {
  sources[code.dataset.kitSource!]
    .split(/(\/\/[^\n]*|\b(?:function|const|let|if|else|return|true|false|number|boolean|for|of)\b)/g)
    .forEach((part, i) => {
      if (i % 2 === 0) return code.append(part)
      const span = document.createElement(part.startsWith('//') ? 'i' : 'b')
      span.textContent = part
      code.append(span)
    })
}

async function copy(source: HTMLElement, label: HTMLElement) {
  const initial = label.dataset.kitLabel ?? label.textContent!
  label.dataset.kitLabel = initial
  try {
    await navigator.clipboard.writeText(source.textContent!.trim())
  } catch {
    window.getSelection()?.selectAllChildren(source)
    announce('Copy unavailable. Copy the selected text manually.')
    return
  }
  announce('Copied to clipboard')
  label.textContent = 'Copied!'
  window.setTimeout(() => {
    label.textContent = initial
  }, 1800)
}
find('#copy-prompt').addEventListener('click', () => {
  void copy(find('#ticket p[id]:not([hidden])'), find('#copy-prompt span'))
})
find('#copy-code').addEventListener('click', () => {
  void copy(find('#blackboard pre code'), find('#copy-code span'))
})

// An example's markup, without what only the kit needs.
function clean(example: Element) {
  const copyOf = example.cloneNode(true) as Element
  for (const element of [copyOf, ...all('*', copyOf)]) {
    for (const name of element.getAttributeNames())
      if (name.startsWith('data-kit-') || name === 'aria-level' || name === 'poster')
        element.removeAttribute(name)
    for (const name of Array.from(element.classList))
      if (name.startsWith('kit-')) element.classList.remove(name)
    if (element.getAttribute('class') === '') element.removeAttribute('class')
    if (element.tagName === 'DIALOG') element.removeAttribute('open')
    // mountScenery fills this. The page's markup leaves it empty.
    if (element.classList.contains('scenery')) element.replaceChildren()
  }
  return copyOf
}

// Indents elements that hold only elements. Text and <pre> keep their own spacing.
function indent(element: Element, pad = ''): string {
  const whole = element.outerHTML
  const words = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim())
  const short = !whole.includes('\n') && pad.length + whole.length <= 90
  if (short || words || element.tagName === 'PRE' || !element.children.length) return pad + whole
  const shell = (element.cloneNode(false) as Element).outerHTML
  const close = shell.lastIndexOf('</')
  return [
    pad + shell.slice(0, close),
    ...[...element.children].map((child) => indent(child, pad + '  ')),
    pad + shell.slice(close),
  ].join('\n')
}

for (const section of all('.kit-spec')) {
  const details = document.createElement('details')
  details.className = 'kit-code'
  const summary = document.createElement('summary')
  summary.textContent = 'Markup'
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'chip'
  button.textContent = 'Copy markup'
  const pre = document.createElement('pre')
  pre.tabIndex = 0
  pre.setAttribute('aria-label', 'Markup for ' + section.id)
  const code = document.createElement('code')
  pre.append(code)
  details.append(summary, button, pre)
  section.append(details)
  // Printed when opened, so it shows the state the example is in.
  details.addEventListener('toggle', () => {
    if (!details.open) return
    code.textContent = all('[data-kit-example]', section)
      .map((example) => indent(clean(example)))
      .join('\n')
  })
  button.addEventListener('click', () => void copy(code, button))
}

// One swatch for each colour in tokens.css, read from the stylesheet itself.
function tokens(selector: string) {
  const found = new Map<string, string>()
  for (const sheet of document.styleSheets)
    for (const rule of sheet.cssRules)
      if (rule instanceof CSSStyleRule && rule.selectorText === selector)
        for (const name of rule.style)
          if (name.startsWith('--')) found.set(name, rule.style.getPropertyValue(name).trim())
  return found
}

function channels(colour: string) {
  const hex = colour.slice(1)
  const long = hex.length < 6 ? [...hex].map((digit) => digit + digit).join('') : hex
  const [r, g, b, a = 255] = long.match(/../g)!.map((pair) => Number.parseInt(pair, 16))
  return { r, g, b, a: a / 255 }
}

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((value) => {
    const part = value / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// WCAG contrast of ink on a colour. A see-through colour is laid over the page behind it first.
function contrast(ink: string, colour: string, page: string) {
  const top = channels(colour)
  const under = channels(page)
  const mix = (a: number, b: number) => a * top.a + b * (1 - top.a)
  const light = luminance([mix(top.r, under.r), mix(top.g, under.g), mix(top.b, under.b)])
  const { r, g, b } = channels(ink)
  const dark = luminance([r, g, b])
  return (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05)
}

const isColour = (colour: string) => /^#([\da-f]{3,4}){1,2}$/i.test(colour)

function swatches() {
  const day = tokens(':root')
  const night = new Map([...day, ...tokens('body.night')])
  const value = (map: Map<string, string>, name: string): string => {
    const raw = map.get(name) ?? ''
    const alias = raw.match(/^var\((--[\w-]+)\)$/)
    return alias ? value(map, alias[1]) : raw
  }
  const roles = ['--bg', '--card', '--text', '--line', '--shadow', '--muted']
  // --card is a paint by day and a role as well, so it is listed in both places.
  const paints = [...day.keys()].filter((name) => isColour(day.get(name)!))
  // Each row is measured with the words that go on it: ink by day, the night text at night.
  const groups = [
    ['paint', day, paints, '--paper', '--ink'],
    ['day', day, roles, '--paper', '--text'],
    ['night', night, roles, '--night', '--text'],
  ] as const
  for (const [group, map, names, page, pen] of groups) {
    const words = value(map, pen)
    find('[data-kit-swatches=' + group + ']').replaceChildren(
      ...names.map((name) => {
        const colour = value(map, name)
        const item = document.createElement('li')
        const sample = document.createElement('span')
        sample.style.background = colour
        sample.style.color = words
        sample.textContent = 'Aa'
        const title = document.createElement('b')
        title.textContent = name
        const hex = document.createElement('code')
        hex.textContent = colour.toUpperCase()
        const ratio = document.createElement('small')
        ratio.textContent = pen.slice(2) + ' ' + contrast(words, colour, value(map, page)).toFixed(1) + ' : 1'
        item.append(sample, title, hex, ratio)
        return item
      }),
    )
  }
}
// The stylesheets have to be in before they can be read.
if (document.readyState === 'complete') swatches()
else window.addEventListener('load', swatches)
