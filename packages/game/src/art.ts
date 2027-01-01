import { radius, warning, type Round } from './rules'

const ink = '#321835'
const coral = '#ff5951'
type Brush = CanvasRenderingContext2D
function shapes(c: Brush) {
  function fill(color: string, line = 0) {
    c.fillStyle = color
    c.fill()
    if (line) {
      c.lineWidth = line
      c.strokeStyle = ink
      c.stroke()
    }
  }
  function oval(x: number, y: number, w: number, h: number, color: string, line = 0, angle = 0) {
    c.beginPath()
    c.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
    fill(color, line)
  }
  function poly(color: string, line: number, ...xy: number[]) {
    c.beginPath()
    for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
    c.closePath()
    fill(color, line)
  }
  return { oval, poly }
}

// Derive every beat from the round. A frozen or restarted game needs no animation queue.
export function performancePose(g: Round) {
  const age = g.strike ? g.time - g.strike.time : Infinity
  const beat =
    g.phase === 'won'
      ? 'safe'
      : g.phase === 'lost'
        ? 'caught'
        : g.target !== null
          ? 'lock'
          : age < 0.4
            ? 'miss'
            : 'chase'
  const { x, extension } = tongue(g)
  return {
    beat,
    gaze: beat === 'chase' || beat === 'safe' ? g.x : x,
    extension: beat === 'safe' ? 0 : extension,
    windup: beat === 'lock' ? Math.min(1, (g.time - g.next) / 0.6) * (1 - extension) : 0,
    recoil: beat === 'miss' ? Math.sin((Math.PI * age) / 0.4) : 0,
  }
}

// Snap forward in the final beat of the countdown and recoil after impact.
function tongue(g: Round) {
  if (g.target !== null && g.phase !== 'lost') {
    const extension = Math.max(0, 1 - (g.next + warning - g.time) / 0.13)
    return { x: g.target, extension: extension ** 2 }
  }
  if (g.strike) {
    const age = g.time - g.strike.time
    return { x: g.strike.x, extension: Math.min(1, Math.max(0, 1.35 - age / 0.22)) }
  }
  return { x: 0.5, extension: 0 }
}

export function drawWorld(c: Brush, h: number, t: number, g: Round, flat: boolean) {
  const { oval, poly } = shapes(c)
  const shore = h * 0.53
  const sky = c.createLinearGradient(0, 0, 0, shore)
  sky.addColorStop(0, '#48cef8')
  sky.addColorStop(1, '#fff8ba')
  c.fillStyle = sky
  c.fillRect(0, 0, 400, h)
  c.lineJoin = 'round'
  for (let i = 0; i < 14; i++) {
    const x = ((i * 179 + t * 10) % 540) - 70
    const y = ((i * 53) % 240) + 34
    oval(x, y, 55, 10, '#fffceb')
    oval(x - 9, y - 8, 26, 21, '#fffceb')
    oval(x + 15, y - 5, 20, 15, '#fffceb')
  }
  for (let i = 0; i < 10; i++) {
    oval(i * 48, shore, 65, 95 + 60 * Math.cos(i * 2), '#29acaa')
    oval(i * 48, shore + 5, 62, 76 + 30 * Math.sin(i * 2), '#137691')
  }
  c.fillStyle = '#1cc4cb'
  c.fillRect(0, shore, 400, h - shore)
  for (let i = 0; i < 36; i++) oval((i * 153) % 400, shore + ((t * 75 + i * 43) % 350), 13, 2, '#85ffed')
  if (flat) beast(c, h, t, g)

  // The piers widen toward the camera.
  for (let i = 0; i < 14; i++) {
    const z = (i + ((t * 5) % 1)) / 14
    const plank = i - Math.floor(t * 5)
    const y = shore + z * z * h * 0.61
    const w = 72 + z * 290
    const d = ((2 * z) / 14 + 1 / 196) * h * 0.61
    const wood = ['#e98c4c', '#ffb15f', '#f99b50'][((plank % 3) + 3) % 3]
    poly('#8b413e', 0, 200 - w, y, 200 + w, y, 220 + w, y + d + 8, 180 - w, y + d + 8)
    poly(wood, 0, 200 - w, y + 2, 200 + w, y + 2, 218 + w, y + d - 2, 182 - w, y + d - 2)
    oval(200 + (plank % 2 ? -0.5 : 0.4) * w, y + d * 0.45, w * 0.23, d * 0.055, '#dc763d')
    for (const side of [-1, 1]) oval(200 + w * 0.88 * side, y + d * 0.6, 5, 3, '#7a4140')
  }
  if (g.target !== null) {
    const x = g.target * 400,
      r = radius * 400,
      p = (g.time - g.next) / warning
    c.fillStyle = 'rgba(222,0,53,' + (0.53 + 0.16 * Math.sin(p * 17)) + ')'
    c.fillRect(x - r, shore, r * 2, h)
    for (const s of [-1, 1]) {
      c.fillStyle = '#fff4bf'
      c.fillRect(x + r * s - 2, shore, 4, h)
    }
    oval(x, shore + 24, 20, 20, '#e91939', 3)
    c.fillStyle = 'white'
    c.font = '38px Lilita'
    c.textAlign = 'center'
    c.fillText('!', x, shore + 36)
    c.beginPath()
    c.arc(x, shore + 24, 25, -Math.PI / 2, 2 * Math.PI * p - Math.PI / 2)
    c.strokeStyle = '#fff4bf'
    c.lineWidth = 5
    c.stroke()
  }
  if (flat) {
    const { gaze: x, extension } = performancePose(g)
    if (extension > 0) {
      const tx = 200 + (x - 0.5) * 400 * extension,
        ty = h * (0.49 + 0.25 * extension)
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(200, h * 0.49)
      c.lineTo(tx, ty)
      for (const [w, color] of [
        [48, ink],
        [40, '#ff3869'],
      ] as const) {
        c.lineWidth = w
        c.strokeStyle = color
        c.stroke()
      }
      oval(tx, ty, 14, 9, '#ff86a2')
    }
  }
  if (g.phase === 'won') {
    for (let i = 0; i < 70; i++) {
      c.save()
      c.translate((i * 149) % 400, (i * i * 13) % h)
      c.rotate(i)
      c.fillStyle = ['#ff4d68', '#ffe041', '#31ffea', '#fffcf1'][i % 4]
      c.fillRect(-4, -7, 8, 14)
      c.restore()
    }
  }
  oval(g.x * 400, h * 0.739, 36, 8, '#66323c80')
}

function beast(c: Brush, h: number, t: number, g: Round) {
  const { oval, poly } = shapes(c)
  c.save()
  c.translate(200 + 8 * Math.sin(t * 2), h * 0.393 + 5 * Math.cos(t * 4))
  c.scale(1, h / 800)
  for (const s of [-1, 1]) {
    poly('#ffcb44', 5, s * 77, -75, s * 145, -143, s * 149, -30)
    oval(s * 142, 15, 42, 69, '#ce344f', 5, -s * 0.37)
  }
  oval(0, 0, 153, 128, coral, 6)
  oval(-15, -41, 112, 72, '#ff7354')
  const { gaze } = performancePose(g)
  const jaw = 61 + 6 * Math.sin(t * 7)
  oval(0, 53, 119, jaw, ink, 6)
  oval(0, 85, 72, 22, '#fe4268')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (19 + i * 37),
        y = 53 - jaw + 5 * i * i
      poly('#fffada', 3, x - 17, y, x + 17, y, x + s * 2, y + 27 + (i === 2 ? 12 : 0))
      poly('#fffada', 3, x - 15, 106 - i * i * 5, x + 15, 106 - i * i * 5, x, 84 - i * i * 5)
    }
    oval(s * 53, -54, 41, 45, '#fffbd8', 5)
    const x = s * 49 + (gaze - 0.5) * 31
    oval(x, -44, 18, 24, ink)
    oval(x - 6, -54, 6, 7, 'white')
    oval(s * 114, -12, 18, 9, '#e6384e')
    oval(s * 12, -18, 5, 8, ink, 0, -s * 0.45)
    for (let i = 0; i < 3; i++) oval(s * (138 + i * 21), 87 + 7 * Math.cos(t * 5 + i), 15, 24, coral, 4)
  }
  c.restore()
}

export function drawRabbit(c: Brush, h: number, t: number, g: Round, img: HTMLImageElement | null) {
  const { oval, poly } = shapes(c)
  const step = Math.sin(t * 16)
  c.save()
  c.translate(g.x * 400, h * 0.733 - 4 * Math.abs(step))
  c.rotate((g.goal - g.x) * 0.32 + step * 0.047)
  if (img) {
    const scale = Math.min(80 / img.naturalWidth, 100 / img.naturalHeight)
    c.drawImage(
      img,
      (-img.naturalWidth * scale) / 2,
      -img.naturalHeight * scale,
      img.naturalWidth * scale,
      img.naturalHeight * scale,
    )
  } else {
    for (const s of [-1, 1]) {
      oval(s * 12, -9 + s * step * 7, 10, 12, 'white', 3)
      oval(s * 20, -26 + s * step * 8, 8, 11, 'white', 3)
      oval(s * 16, -76, 10, 24, 'white', 3, s * 0.25)
      oval(s * 16, -76, 5, 17, '#ff9990', 0, s * 0.25)
    }
    oval(0, -24, 19, 21, '#ffd23d', 3)
    poly('#ff3836', 3, -10, -33, -42, -46 + step * 6, -35, -29, -11, -25)
    oval(0, -36, 22, 9, '#ff3836', 3)
    oval(0, -55, 31, 24, 'white', 3)
    for (const s of [-1, 1]) {
      oval(s * 12, -55, 4, 7, ink)
      oval(s * 20, -48, 5, 3, '#ff9990')
    }
    oval(0, -48, 4, 5, ink)
  }
  c.restore()
}
