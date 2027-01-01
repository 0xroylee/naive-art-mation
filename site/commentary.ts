// Only comment on a change in the action. Keep the punchline during the walk home.
const held = [
  'The attendant requests a ladder.',
  'The parcel is still in good hands.',
  'Put me down. I own this theatre.',
]
const tapped = ['He was awake.', 'Please sign here.', 'That moustache is company property.']
const tossed = ['The attendant has left the building.', 'The parcel has been dispatched.']
const directions: Record<string, string> = {
  bow: 'Applause would help.',
  walk: 'Three men. No progress.',
  offer: 'Nobody ordered this.',
  performance: 'Someone forgot to dust the stage.',
  reset: 'Nothing happened. Understood?',
}
type Cue = { index: number; state: string; hanging: boolean; seated: boolean; tossed?: boolean }
export function bindCommentary(canvas: HTMLCanvasElement, controls: HTMLFieldSetElement) {
  const line = document.querySelector<HTMLElement>('#play-hint')!
  const title = document.querySelector('h1')!
  const count = document.querySelector('output')!
  const whiskers = document.querySelector<HTMLButtonElement>('#whiskers')!
  whiskers.disabled = false
  whiskers.addEventListener('click', () => document.querySelectorAll<HTMLButtonElement>('.puppet')[2].click())
  let throws = 0
  let speaker = -1
  function say(text: string) {
    line.textContent = '[ ' + text + ' ]'
  }
  canvas.addEventListener('cue', (event) => {
    const { index, state, hanging, seated, tossed: didThrow } = (event as CustomEvent<Cue>).detail
    if (state === 'tapped') say(tapped[index])
    if (state === 'held') {
      speaker = index
      say(held[index])
    }
    if (state === 'released') {
      if (!didThrow) {
        say(index === 2 ? 'A very sensible decision.' : 'Gently, please.')
        return
      }
      if (index === 2) {
        throws++
        title.classList.add('disobeyed')
        count.value = String(throws).padStart(3, '0')
        say(
          throws === 1
            ? 'That was the one rule.'
            : throws === 2
              ? 'He remembers you.'
              : throws % 3 === 0
                ? 'His office is now upstairs.'
                : 'Another meeting, cancelled.',
        )
      } else say(tossed[index])
    }
    if (state === 'perched' && index === speaker) {
      if (hanging) say('The sign holds. For now.')
      else if (seated) say('Management has taken a seat.')
      else if (index === 1) say('Delivered to the wrong address.')
    }
  })
  controls.addEventListener('click', (event) => {
    const action = (event.target as Element).closest('button')?.dataset.action
    if (!action) return
    speaker = -1
    if (action === 'reset') {
      throws = 0
      count.value = '000'
      title.classList.remove('disobeyed')
    }
    say(directions[action])
  })
}
