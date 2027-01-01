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
const chosen: Record<string, string> = {
  dress: 'The courier would like his cap back.',
  light: 'Someone has moved the sun again.',
  make: 'A new colleague? Nobody told us.',
}
type Cue = { index: number; state: string; hanging: boolean; seated: boolean; tossed?: boolean }
function tally(output: HTMLOutputElement, total: number) {
  output.value = String(total).padStart(3, '0')
}
export function bindCommentary(canvas: HTMLCanvasElement, controls: HTMLFieldSetElement) {
  const line = document.querySelector<HTMLElement>('#play-hint')!
  const sign = document.querySelector('.sign')!
  const tosses = document.querySelector<HTMLOutputElement>('#tosses')!
  const catches = document.querySelector<HTMLOutputElement>('#catches')!
  const toss = document.querySelector<HTMLButtonElement>('#toss')!
  toss.disabled = false
  toss.addEventListener('click', () => document.querySelectorAll<HTMLButtonElement>('.puppet')[2].click())
  let throws = 0
  let saves = 0
  let speaker = -1
  let caught = -1
  function say(text: string) {
    if (line.textContent !== text) line.textContent = text
  }
  document.addEventListener('verb', (event) => {
    const text = chosen[(event as CustomEvent<string>).detail]
    if (text) say(text)
  })
  document.addEventListener('light', (event) => {
    const { night } = (event as CustomEvent<{ night: boolean }>).detail
    say(night ? 'Overtime. Again.' : chosen.light)
  })
  canvas.addEventListener('cue', (event) => {
    const { index, state, hanging, seated, tossed: didThrow } = (event as CustomEvent<Cue>).detail
    if (state === 'tapped') say(tapped[index])
    if (state === 'caught') {
      caught = index
      tally(catches, ++saves)
      say('A safe pair of hands.')
    }
    if (state === 'held') {
      speaker = index
      // A catch keeps its own line while he is still in the hand.
      if (caught !== index) say(held[index])
      caught = -1
    }
    if (state === 'released') {
      if (!didThrow) {
        say(index === 2 ? 'A very sensible decision.' : 'Gently, please.')
        return
      }
      if (index === 2) {
        tally(tosses, ++throws)
        sign.classList.add('disobeyed')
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
      throws = saves = 0
      caught = -1
      tally(tosses, 0)
      tally(catches, 0)
      sign.classList.remove('disobeyed')
    }
    say(directions[action])
  })
}
