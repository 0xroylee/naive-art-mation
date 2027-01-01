// The painting behind the cast. Every colour is an SVG attribute rather than a
// style rule, so the same drawing can be serialised for clips and the banner.
import { type Look, sunPosition } from './light'

const ink = '#1e2b4f'
const star = 'l4 11 11 4-11 4-4 11-4-11-11-4 11-4z'
const small = 'l3 8 8 3-8 3-3 8-3-8-8-3 8-3z'
const tiny = 'l2 6 6 2-6 2-2 6-2-6-6-2 6-2z'
const daisies = [
  [96, 704],
  [214, 748],
  [336, 712],
  [474, 758],
  [612, 722],
  [762, 754],
  [902, 714],
  [1034, 756],
  [152, 778],
  [984, 786],
]
const tufts = [
  [270, 690],
  [540, 700],
  [830, 694],
  [1090, 700],
  [400, 776],
  [690, 782],
]
const dots = (radius: number) =>
  daisies.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${radius}"/>`).join('')

const drawing = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" width="1200" height="800" preserveAspectRatio="xMidYMid slice">
  <defs>
    <filter id="boil" x="-20%" y="-20%" width="140%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="1" seed="2"/>
      <feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>
  <rect class="sky" x="-20" y="-20" width="1240" height="840"/>
  <path class="stars" aria-hidden="true" fill="#fff3c4" d="M120 90${star}M330 250${small}M470 70l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM700 150l4 10 10 4-10 4-4 10-4-10-10-4 10-4zM1080 70l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM1150 260${small}M780 50${tiny}M220 170${tiny}"/>
  <g class="sun" tabindex="0" role="slider" aria-label="Sun position" aria-valuemin="0" aria-valuemax="100" filter="url(#boil)">
    <circle class="reach" r="100" fill="transparent"/>
    <g class="rays sunlit" stroke="${ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M0-98l11 28h-22zM0 98l11-28h-22zM-98 0l28 11v-22zM98 0l-28 11v-22zM-69-69l28 12-16 16zM69 69l-28-12 16-16zM69-69l-12 28-16-16zM-69 69l12-28 16 16z"/>
    </g>
    <circle class="disc sunlit" r="58" stroke="${ink}" stroke-width="5"/>
    <g class="sunface">
      <g fill="#ff8f6b" opacity=".85"><circle cx="-30" cy="14" r="11"/><circle cx="30" cy="14" r="11"/></g>
      <g fill="${ink}"><ellipse cx="-19" cy="-9" rx="5" ry="8"/><ellipse cx="19" cy="-9" rx="5" ry="8"/></g>
      <path d="M-21 19q21 19 42 0" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
    </g>
    <g class="moonface">
      <circle class="disc" r="58" fill="#fff3c4" stroke="${ink}" stroke-width="5"/>
      <circle cx="24" cy="-22" r="9" fill="#e9d9a0"/><circle cx="-26" cy="26" r="6" fill="#e9d9a0"/>
      <path d="M-30-6q9 9 18 0M12-6q9 9 18 0M-9 22q9 7 18 0" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
    </g>
  </g>
  <g aria-hidden="true" stroke="${ink}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
    <g filter="url(#boil)">
      <path class="cloud" d="M176 176c-40 2-50-46-12-56 6-38 62-44 76-10 34-18 72 12 52 44 30 12 16 50-16 42-28 14-78 10-100-20z"/>
      <path class="cloud" d="M884 232c-34 2-42-40-10-48 6-32 54-38 66-8 30-16 62 10 44 38 26 10 14 44-14 36-24 12-66 8-86-18z"/>
    </g>
    <path d="M470 212q13-17 26 0q13-17 26 0M738 168q11-14 22 0q11-14 22 0" fill="none" stroke-width="4"/>
    <path class="hill-back" d="M-20 500C100 410 260 380 430 440c90 30 170 36 260 0 150-62 330-60 530 40v340H-20z"/>
    <!-- Houses and cypresses on the far hill are as sharp as the front, on purpose. -->
    <g fill="#2f8f5b">
      <ellipse cx="66" cy="412" rx="14" ry="44"/><ellipse cx="226" cy="388" rx="13" ry="40"/><ellipse cx="1168" cy="392" rx="13" ry="42"/>
    </g>
    <rect x="118" y="388" width="60" height="44" fill="#fff1cf"/>
    <path d="M108 390l40-34 40 34z" fill="#e8432a"/>
    <rect x="142" y="408" width="13" height="24" fill="${ink}"/>
    <rect x="124" y="399" width="12" height="12" fill="#ffc62e" stroke-width="3"/>
    <rect x="1074" y="384" width="58" height="42" fill="#fff1cf"/>
    <path d="M1064 386l39-33 39 33z" fill="#e8432a"/>
    <rect x="1097" y="403" width="13" height="23" fill="${ink}"/>
    <rect x="1115" y="395" width="11" height="11" fill="#ffc62e" stroke-width="3"/>
    <path class="hill-mid" d="M-20 560c110-70 250-84 380-36 70 26 120 34 180 38v60H-20z"/>
    <path class="hill-mid" d="M660 566c140-80 340-100 560-36v100H660z"/>
    <path class="ground" d="M-20 578c180-20 390 12 620 0 230-12 420 16 620-4v250H-20z"/>
    <path d="M52 600v-70h14v70z" fill="#b9793f"/>
    <circle cx="59" cy="494" r="46" fill="#2f8f5b"/>
    <g fill="#e8432a" stroke-width="3"><circle cx="40" cy="480" r="7"/><circle cx="72" cy="470" r="7"/><circle cx="62" cy="504" r="7"/><circle cx="84" cy="500" r="7"/><circle cx="36" cy="512" r="7"/></g>
    <g stroke-width="4">
      <path d="M1128 690v-60M1158 700v-74M1186 690v-56" fill="none" stroke="#2f8f5b" stroke-width="6"/>
      <path d="M1114 632q14-26 28 0q-14 18-28 0z" fill="#e8432a"/>
      <path d="M1144 628q14-26 28 0q-14 18-28 0z" fill="#ffc62e"/>
      <path d="M1172 636q14-26 28 0q-14 18-28 0z" fill="#f9b4c2"/>
    </g>
    <g fill="#fffdf4" stroke-width="3">${dots(9)}</g>
    <g fill="#ffc62e" stroke="none">${dots(3.5)}</g>
    <path d="${tufts.map(([x, y]) => `M${x} ${y}l-7-16m7 16v-20m0 20 7-16`).join('')}" fill="none" stroke="#2f8f5b" stroke-width="4"/>
  </g>
</svg>`

export type Scenery = ReturnType<typeof mountScenery>

export function mountScenery(host: HTMLElement) {
  host.innerHTML = drawing
  const svg = host.querySelector('svg')!
  const sun = svg.querySelector<SVGGElement>('.sun')!
  const noise = svg.querySelector('feTurbulence')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let picture: Promise<HTMLImageElement> | undefined
  let visible = false
  let timer = 0

  function set(selector: string, name: string, value: string) {
    for (const node of svg.querySelectorAll(selector)) node.setAttribute(name, value)
  }
  const show = (selector: string, on: boolean) => set(selector, 'display', on ? 'inline' : 'none')

  function paint(look: Look) {
    set('.sky', 'fill', look.sky)
    set('.hill-back', 'fill', look.back)
    set('.hill-mid', 'fill', look.mid)
    set('.ground', 'fill', look.ground)
    set('.sunlit', 'fill', look.sun)
    set('.cloud', 'fill', look.night ? '#9fb2e8' : '#fffdf4')
    show('.stars', look.night)
    show('.moonface', look.night)
    show('.sunface', !look.night)
    show('.rays', !look.night)
    const { x, y } = sunPosition(look.t)
    sun.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')')
    sun.setAttribute('aria-valuenow', String(Math.round(look.t * 100)))
    picture = undefined
  }

  // The current painting as an image. Repainting makes the next call draw a new one.
  function image() {
    picture ??= new Promise<HTMLImageElement>((resolve, reject) => {
      const source = new XMLSerializer().serializeToString(svg)
      const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }))
      const result = new Image()
      result.addEventListener('load', () => {
        URL.revokeObjectURL(url)
        resolve(result)
      })
      result.addEventListener('error', () => {
        URL.revokeObjectURL(url)
        picture = undefined
        reject(Error('Scenery image failed'))
      })
      result.src = url
    })
    return picture
  }

  // The hand-painted line "boils" between three frames while it is on screen.
  function boil() {
    window.clearInterval(timer)
    if (!visible || reduced.matches) return
    let frame = 0
    timer = window.setInterval(() => {
      frame = (frame + 1) % 3
      noise.setAttribute('seed', String([2, 5, 9][frame]))
    }, 420)
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    boil()
  }).observe(host)
  reduced.addEventListener('change', boil)

  return { svg, sun, paint, image }
}
