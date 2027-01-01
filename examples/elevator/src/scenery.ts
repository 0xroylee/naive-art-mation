// Painted flats use millimetres, measured from the top left of each board.
import { CanvasTexture, SRGBColorSpace } from 'three'

type Brush = CanvasRenderingContext2D
const brass = ['#66422c', '#bd844a', '#ffe1a0', '#b27a3d', '#75512d']
const dark = '#122d30'
const gold = '#d3a25f'

function wash(c: Brush, x: number, y: number, w: number, h: number, colors: string[], horizontal = false) {
  const g = c.createLinearGradient(x, y, horizontal ? x + w : x, horizontal ? y : y + h)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  c.fillStyle = g
  c.fillRect(x, y, w, h)
}
function halo(c: Brush, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function line(c: Brush, color: string, w: number, ...xy: number[]) {
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
  c.stroke()
}
function disc(c: Brush, x: number, y: number, r: number, color: string) {
  c.beginPath()
  c.arc(x, y, r, 0, 2 * Math.PI)
  c.fillStyle = color
  c.fill()
}

export function paint(width: number, height: number, draw: (c: Brush) => void) {
  const canvas = document.createElement('canvas')
  // Budget the floor and back wall at phone resolution.
  const resolution = Math.min(1, 2048 / Math.max(width, height))
  canvas.width = Math.round(width * resolution)
  canvas.height = Math.round(height * resolution)
  const c = canvas.getContext('2d')!
  c.scale(canvas.width / width, canvas.height / height)
  draw(c)
  // Apply the same dry grain to highlights and recesses, stable when seeking.
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height)
  const d = pixels.data
  let seed = 731
  for (let i = 0; i < d.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    const grain = seed >> 28
    d[i] += grain
    d[i + 1] += grain
    d[i + 2] += grain
  }
  c.putImageData(pixels, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.userData = { width, height }
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function panel(c: Brush, x: number, y: number, w: number, h: number) {
  c.fillStyle = '#639080'
  c.fillRect(x, y, w, h)
  c.fillStyle = '#102929'
  c.fillRect(x, y, w, h - 6)
  wash(c, x + 8, y + 12, w - 16, h - 22, ['#122d30', '#275350', '#224745', '#173a3a'])
  c.strokeStyle = '#c29256'
  c.lineWidth = 3
  c.strokeRect(x + 22, y + 25, w - 44, h - 50)
}

export function door(c: Brush) {
  wash(c, 0, 0, 520, 1840, ['#2b5755', '#437269', '#295351', '#133437'])
  panel(c, 38, 55, 444, 1140)
  panel(c, 38, 1233, 444, 545)
  // Fan, stepped tip and flutes cast into each door leaf.
  for (const y of [298, 1430]) {
    for (let n = -4; n <= 4; n++) {
      const a = n * 0.29
      const r = 189 - 10 * Math.abs(n)
      line(c, '#b38d58', 5, 260, y, 260 + r * Math.sin(a), y - r * Math.cos(a))
    }
    line(c, gold, 6, 218, y - 25, 260, y + 26, 302, y - 25)
    disc(c, 260, y - 10, 16, gold)
  }
  for (let n = -1; n <= 1; n++) {
    const x = 260 + n * 32
    line(c, '#102e30', 8, x, 330 + Math.abs(n) * 67, x, 1100 - Math.abs(n) * 67)
    line(c, '#568273', 4, x + 4, 330 + Math.abs(n) * 67, x + 4, 1100 - Math.abs(n) * 67)
  }
  wash(c, 0, 0, 20, 1840, brass, true)
  wash(c, 20, 0, 18, 1840, ['#0c191e90', '#0c191e00'], true)
  wash(c, 0, 0, 520, 166, ['#07191cea', '#07191c00'])
  wash(c, 0, 1590, 520, 250, ['#061a1d00', '#061a1dcc'])
}

export function facade(c: Brush) {
  c.translate(1500, 0)
  wash(c, -1500, 0, 3000, 2600, ['#0f2528', '#34605c', '#193738', '#102b2c'])
  for (const x of [-1350, -1050, 1050, 1350]) panel(c, x - 136, 456, 272, 2020)
  wash(c, -540, 324, 1080, 435, ['#10272b', '#214443', '#10272b'])
  wash(c, -539, 728, 1078, 32, brass)
  wash(c, -1500, 263, 3000, 42, brass)
  wash(c, -1500, 314, 3000, 9, brass)
  wash(c, -1500, 2490, 3000, 110, ['#946338', '#412d26', '#171b1c'])
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    panel(c, 585, 395, 301, 1450)
    panel(c, 585, 1900, 301, 535)
    wash(c, 520, 702, 49, 1898, brass, true)
    wash(c, 574, 702, 8, 1898, brass, true)
    wash(c, 486, 680, 1014, 58, brass)
    wash(c, 471, 746, 1029, 14, brass)
    halo(c, 711, 910, 368, '#ffba5259')
    // Milk glass, divided by bronze ribs.
    wash(c, 657, 772, 108, 275, ['#51382d', '#956639', '#442b23'], true)
    wash(c, 667, 791, 88, 237, ['#ec9a48', '#fffbd2', '#ffcd6d'], true)
    for (const x of [662, 691, 726, 754]) wash(c, x, 786, 5, 250, brass, true)
    for (const y of [775, 1025]) wash(c, 648, y, 126, 17, brass)
    halo(c, 711, 905, 210, '#ffce6f55')
    for (let n = 0; n < 3; n++) {
      const w = 240 - 35 * n
      wash(c, 282, 557 + n * 33, w, 20, brass)
    }
    c.restore()
  }
  // The cutout is masked in the material so the moving leaves pass behind it.
  wash(c, -1500, 2050, 3000, 550, ['#0b171d00', '#0b171d99'])
  c.clearRect(-520, 760, 1040, 1840)
  c.save()
  c.translate(0, 696)
  c.scale(1, dialAspect)
  c.translate(0, -668)
  for (const [r, color] of [
    [341, dark],
    [333, gold],
    [325, '#745331'],
    [311, '#ffdf98'],
    [305, dark],
    [272, '#f0d296'],
  ] as const) {
    c.beginPath()
    c.arc(0, 670, r, Math.PI, 2 * Math.PI)
    c.fillStyle = color
    c.fill()
  }
  c.fillStyle = dark
  c.fillRect(-341, 666, 682, 50)
  wash(c, -346, 708, 692, 18, brass)
  for (let i = 0; i < 12; i++) {
    c.save()
    c.translate(0, 668)
    c.rotate(dialAngle(i + 1))
    line(c, '#703828', 5, 0, -181, 0, -198)
    c.fillStyle = '#452c22'
    c.font = 'bold 51px Georgia'
    c.textAlign = 'center'
    c.fillText(String(i + 1), 0, -215)
    c.restore()
  }
  c.restore()
}
export const dialAspect = 0.72
export const dialAngle = (floor: number) => ((floor - 6.5) * Math.PI) / 12

export function hall(c: Brush) {
  wash(c, 0, 0, 2000, 2430, ['#cf9158', '#ffde9a', '#bc8657'])
  for (let x = 0; x <= 2000; x += 110) {
    line(c, '#aa693746', 3, x, 0, x, 1600)
    for (let y = 0; y < 1600; y += 158)
      line(c, '#a4412630', 9, x - 28, y, x, y - 36, x + 28, y, x, y + 36, x - 28, y)
  }
  halo(c, 1000, 850, 907, '#ffe8abbb')
  wash(c, 0, 1500, 2000, 930, ['#683e32', '#92563e', '#512e28'])
  for (let x = 0; x <= 2000; x += 240) {
    c.strokeStyle = '#482720'
    c.lineWidth = 10
    c.strokeRect(x + 18, 1590, 210, 723)
  }
  wash(c, 0, 1500, 2000, 56, brass)
  wash(c, 0, 2340, 2000, 90, ['#764031', '#352321'])
}

export function carpet(c: Brush) {
  c.translate(1500, 1570)
  wash(c, -1500, -1570, 3000, 4100, ['#724436', '#cf9256', '#814e36', '#4a2d26'])
  for (let x = -1500; x <= 1500; x += 100) line(c, '#33242277', 3, x, -1570, x, 2540)
  c.fillStyle = '#773732'
  c.fillRect(-1150, -656, 2300, 1700)
  for (let x = -1140; x <= 1140; x += 60) {
    for (let y = -640; y < 1044; y += 60) {
      line(c, '#fcc87920', 4, x - 30, y, x, y - 30, x + 30, y, x, y + 30, x - 30, y)
    }
  }
  for (const r of [0, 15, 70, 90]) {
    c.lineWidth = r === 15 ? 12 : 5
    c.strokeStyle = '#d9a35f'
    c.strokeRect(-1150 + r, -656 + r, 2300 - 2 * r, 1700 - 2 * r)
  }
  halo(c, 0, 85, 1020, '#ffac5540')
  c.save()
  c.scale(1, 0.55)
  halo(c, -265, -210, 600, '#180c1960')
  halo(c, 310, -30, 410, '#180c19b5')
  halo(c, 200, 850, 340, '#180c19ab')
  c.restore()
  wash(c, -1500, -790, 3000, 345, ['#120d19a1', '#120d1900'])
  wash(c, -1500, 600, 3000, 700, ['#1f0d1700', '#1f0d17d0'])
}
