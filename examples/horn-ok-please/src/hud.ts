import type { State } from './rules'
import { shareResults } from './share'
import type { Cue } from './world/markers'
export type Phase = 'start' | 'playing' | 'fall' | 'result'
const key = 'horn-ok.endless.records.1'
const metres = (d: number) => Math.floor(d).toLocaleString('en-US') + ' m'
function best() {
  try {
    const r = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (Number.isFinite(r?.distance) && Number.isSafeInteger(r?.combo) && Number.isSafeInteger(r?.roof))
      return r
  } catch {}
  return { distance: 0, combo: 0, roof: 0 }
}
const label = (node: HTMLElement, str: string) => {
  if (node.textContent !== str) node.textContent = str
}
export function hud(root: HTMLElement) {
  root.innerHTML = `
 <section id="ticket">
   <h1>Tunak <span>tunak</span> <em>bus</em></h1>
   <div id="guide">Empty roof? Game over!<br>Tap when rings meet. Honk for animals.<br>Hold linked arrows to score every beat.
   <div id="keys"><span>← F</span><span>Space · Horn</span><span>J →</span></div></div>

   <button id="start" class="btn big" disabled>Loading…</button>
   <button id="watch" class="btn big" disabled>Watch</button>
 </section>
 <section id="receipt" hidden aria-labelledby="endTitle">
  <div class="route-name">Tunak tunak bus</div>
  <h2 id="endTitle" tabindex="-1">Game <span>over</span></h2>
  <div id="totals">
   <div><output id="peak"></output>Max on roof</div>
   <div><output id="longest"></output>Best combo</div>
   <div><output id="total"></output>Total distance</div>
  </div>
  <div class="best" id="best"></div>
  <div class="actions">
    <button class="btn" id="share"><svg viewBox="0 0 24 24"><path d="M12 15V3m-5 5 5-5 5 5M5 12v8h14v-8"/></svg>Share</button>
    <button class="btn big" id="restart"><svg viewBox="0 0 24 24"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/></svg>Restart</button>
  </div>
  <div id="shareStatus" role="status"></div>
  <a id="saveCard" hidden download="tunak-bus.png">Save scorecard</a>
  <textarea hidden readonly id="copyScore" aria-label="Score and game link"></textarea>
 </section>
 <section id="score" hidden>
  <div class="count"><output id="riders"></output>On roof</div>
  <div id="station"><output id="distance"></output><div id="radio"></div></div>
  <div class="count"><output id="streak"></output>Combo</div>
 </section>
 <div id="impact" hidden></div>
 <div id="call" hidden><span id="rating"></span><span id="detail"></span></div>
 <button class="btn" id="take" hidden>Play now</button>
 <div id="pads" aria-hidden="true"><span id="left">← Left · F</span><span id="horn">Horn · Space</span><span id="right">J · Right →</span></div>`
  const el = (id: string) => root.querySelector<HTMLElement>('#' + id)!
  const ticket = el('ticket'),
    score = el('score'),
    call = el('call'),
    guide = el('guide'),
    receipt = el('receipt'),
    pads = el('pads')
  const start = el('start') as HTMLButtonElement,
    watch = el('watch') as HTMLButtonElement,
    take = el('take')
  const restart = el('restart') as HTMLButtonElement
  const { prepare, picture, clearCard } = shareResults(
    el('share') as HTMLButtonElement,
    el('shareStatus'),
    el('copyScore') as HTMLTextAreaElement,
    el('saveCard') as HTMLAnchorElement,
  )
  const riders = el('riders'),
    streak = el('streak'),
    distance = el('distance'),
    radio = el('radio')
  const rating = el('rating'),
    detail = el('detail'),
    impact = el('impact')
  const left = el('left'),
    right = el('right')
  function draw(
    phase: Phase,
    state: State,
    ms: number,
    metresRun: number,
    kmh: number,
    demo: boolean,
    next?: Cue,
    held?: Cue['lane'],
    holding?: Cue['lane'],
    tempo = 1,
  ) {
    const changed = phase !== root.dataset.phase
    if (changed) root.dataset.phase = phase
    const active = phase === 'playing' || phase === 'fall'
    ticket.hidden = phase !== 'start'
    score.hidden = !active
    receipt.hidden = phase !== 'result'
    guide.hidden = phase !== 'start'
    take.hidden = !demo || !active
    pads.hidden = demo || !active
    if (changed) {
      restart.disabled = start.disabled = watch.disabled = false
      label(start, 'Play')
      if (phase === 'result') {
        const prev = best()
        const record = {
          distance: Math.max(Math.floor(metresRun), prev.distance),
          combo: Math.max(state.longest, prev.combo),
          roof: Math.max(state.peak, prev.roof),
        }
        if (!demo)
          try {
            localStorage.setItem(key, JSON.stringify(record))
          } catch {}
        const total = metres(metresRun)
        label(el('peak'), state.peak.toLocaleString('en-US'))
        label(el('longest'), state.longest.toLocaleString('en-US'))
        label(el('total'), total)
        el('total').dataset.long = String(total.length > 8)
        label(
          el('best'),
          'All-time best · ' + record.roof + ' riders · ×' + record.combo + ' · ' + metres(record.distance),
        )
        prepare(
          'Tunak tunak bus · ' +
            total +
            ' · ' +
            state.peak +
            ' on the roof · ' +
            state.longest +
            ' combo. Can you beat my ride?',
        )
        el('endTitle').focus({ preventScroll: true })
      }
    }
    label(riders, String(state.riders))
    label(distance, metres(metresRun))
    label(streak, String(state.streak))
    label(radio, kmh + ' km/h' + (tempo > 1.004 ? ' · ' + tempo.toFixed(2) + 'x' : ''))
    score.dataset.danger = String(state.riders <= 3)
    const v = state.last
    const age = ms - (v?.atMs ?? 0)
    const recent = v && age >= 0 && age < 460
    const lost = state.changes.length ? state.changes.at(-1)!.before - state.riders : 0
    const text = recent
      ? v.grade === 'miss'
        ? 'Miss!'
        : v.grade === 'excellent'
          ? 'Excellent!'
          : 'Good!'
      : phase === 'fall'
        ? 'Roof empty!'
        : state.loose
          ? state.loose + ' shaky · Aim for Excellent!'
          : ms < 1400
            ? 'Get ready!'
            : ''
    const extra = !recent
      ? ''
      : v.grade === 'miss'
        ? (v.wrong ? 'Wrong pad · ' : '') + '−' + lost
        : v.grade === 'good'
          ? (v.atMs < v.ms ? 'Early' : 'Late') + ' · +1'
          : state.saved
            ? 'Saved ' + state.saved + '!'
            : state.streak % 5 === 0
              ? 'Combo ' + state.streak
              : '+1'
    call.hidden = !active || !text
    label(rating, text)
    label(detail, extra)
    detail.hidden = !extra
    call.dataset.grade = recent ? v.grade : state.loose ? 'shaky' : ''
    const t = recent ? age / 460 : 0
    const miss = recent && v.grade === 'miss'
    const excellent = recent && v.grade === 'excellent'
    const kick = Math.sin(t * Math.PI * 3) * Math.exp(-t * 4)
    const scale = recent ? 1 + kick * (excellent ? 0.42 : 0.27) - 0.26 * Math.max(0, 1 - t * 12) : 1
    const tilt = miss ? Math.sin(33 * t) * 9 * (1 - t) : excellent ? -5 + kick * 8 : -2
    call.style.transform =
      'translate(' +
      (miss ? Math.sin(t * 41) * 9 * (1 - t) : 0) +
      'px,' +
      -t * 8 +
      'px) rotate(' +
      tilt +
      'deg) scale(' +
      scale +
      ')'
    call.style.opacity = String(Math.min(1, 6 * (1 - t)))
    impact.hidden = !active || !miss
    if (miss) impact.style.opacity = String(0.85 * (1 - t) ** 2)
    score.style.setProperty('--bump', String(recent ? Math.sin(Math.PI * Math.min(1, t * 1.8)) : 0))
    score.dataset.grade = recent ? v.grade : ''
    pads.dataset.held = held ?? ''
    for (const pad of [left, right]) {
      const chain = next?.lane === pad.id && next.msAhead <= 1500 ? next.chain : undefined
      if (chain) {
        const count = chain.length - chain.step + 1
        const hint = pad === left ? '← Hold ' + count : 'Hold ' + count + ' →'
        pad.dataset.locked = String(holding === pad.id)
        if (pad.dataset.roll !== hint) pad.dataset.roll = hint
        pad.style.setProperty('--pulse', String(Math.max(0, 1 - Math.abs(next!.msAhead) / 310)))
      } else if (pad.dataset.roll) {
        delete pad.dataset.roll
        delete pad.dataset.locked
      }
    }
    pads.dataset.hit = recent && v.grade !== 'miss' && ms - v.atMs < 145 ? v.lane : ''
  }
  return { start, watch, take, restart, draw, picture, clearCard }
}
