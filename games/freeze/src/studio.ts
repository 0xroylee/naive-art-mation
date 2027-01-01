import plan from './plan.json'

const frame = document.querySelector('iframe')!
const input = document.querySelector('input')!
const output = document.querySelector('output')!
const play = document.querySelector('button')!
const keys = document.querySelector('datalist')!
for (const key of plan.cues) keys.append(new Option('', String(key.at * 1000)))
if (new URLSearchParams(location.search).has('render'))
  document.querySelector('footer')!.style.display = 'none'
function ready() {
  const replay = frame.contentWindow?.__REPLAY__
  if (!replay) {
    requestAnimationFrame(ready)
    return
  }
  const { duration, marks } = replay
  input.max = String(duration)
  let animation = 0
  function pause() {
    cancelAnimationFrame(animation)
    animation = 0
    play.textContent = 'Play'
  }
  function seek(ms: number) {
    input.value = String(ms)
    output.value = Math.round(ms) + ' / ' + duration + ' ms'
    return replay!.seek(ms)
  }
  function scrub(ms: number) {
    pause()
    return seek(ms)
  }
  window.__REPLAY__ = { duration, marks, seek: scrub }
  for (const [name, ms] of Object.entries(marks)) {
    document.getElementById(name)!.addEventListener('click', () => scrub(ms))
  }
  input.addEventListener('input', () => scrub(input.valueAsNumber))
  play.addEventListener('click', () => {
    if (animation) return pause()
    play.textContent = 'Pause'
    const started = performance.now() - input.valueAsNumber
    function advance() {
      seek((performance.now() - started) % duration)
      animation = requestAnimationFrame(advance)
    }
    advance()
  })
}
ready()
