// The Dress panel. Its chips come from the Studio's wardrobe data, narrowed by
// the stage to the parts it has loaded.
import { encodeLook } from './look'
import type { Stage } from './stage'

const labels: Record<string, string> = { head: 'face', hair: 'hair', outfit: 'coat' }
const paints: Record<string, string> = { head: 'var(--sky)', hair: 'var(--sky)', outfit: 'var(--grass)' }
const capital = (word: string) => word[0].toUpperCase() + word.slice(1)

export const shareLabel = 'Copy a link to this look'

export function bindWardrobe(host: HTMLElement, stage: Stage, share: (url: URL, label: HTMLElement) => void) {
  // The courier is the one with things to take off.
  let who: 0 | 1 = 1
  const chips: Array<() => void> = []
  const refresh = () => {
    for (const update of chips) update()
  }
  function chip(text: string, pressed: () => boolean, choose: () => void) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'chip'
    button.textContent = text
    button.addEventListener('click', () => {
      choose()
      refresh()
    })
    chips.push(() => button.setAttribute('aria-pressed', String(pressed())))
    return button
  }
  function row(label: string, items: HTMLElement[], paint?: string) {
    const group = document.createElement('div')
    group.className = 'row'
    group.setAttribute('role', 'group')
    group.setAttribute('aria-label', label)
    if (paint) group.style.setProperty('--c', paint)
    const name = document.createElement('span')
    name.className = 'lab'
    name.setAttribute('aria-hidden', 'true')
    name.textContent = label
    group.append(name, ...items)
    host.append(group)
    return group
  }

  const boss = document.createElement('button')
  boss.type = 'button'
  boss.className = 'chip'
  boss.disabled = true
  boss.title = 'The boss is a single carving'
  boss.textContent = 'Boss (he refuses)'
  const people = (['Attendant', 'Courier'] as const).map((name, index) =>
    chip(
      name,
      () => who === index,
      () => {
        who = index as 0 | 1
      },
    ),
  )
  row('who', [...people, boss])
  row(
    'wears',
    stage.wardrobe.extras.map((extra) =>
      chip(
        capital(extra),
        () => stage.recipe(who)[extra],
        () => stage.dress(who, { [extra]: !stage.recipe(who)[extra] }),
      ),
    ),
  )
  let last: HTMLElement | undefined
  for (const [key, options] of Object.entries(stage.wardrobe.slots)) {
    const slot = key as keyof Stage['wardrobe']['slots']
    last = row(
      labels[slot] ?? slot,
      Object.entries(options).map(([id, name]) =>
        chip(
          name,
          () => stage.recipe(who)[slot] === id,
          () => stage.dress(who, { [slot]: id }),
        ),
      ),
      paints[slot],
    )
  }
  const carve = document.createElement('a')
  carve.className = 'peek'
  carve.href = '#make'
  carve.dataset.prompt = 'hat'
  carve.textContent = 'carve a new hat →'
  last?.append(carve)

  const link = document.createElement('button')
  link.type = 'button'
  link.className = 'btn'
  link.style.setProperty('--c', 'var(--sky)')
  link.textContent = shareLabel
  link.addEventListener('click', () => {
    const url = new URL(location.href)
    url.searchParams.set('look', encodeLook([stage.recipe(0), stage.recipe(1)]))
    url.hash = ''
    share(url, link)
  })
  host.append(link)
  refresh()
}
