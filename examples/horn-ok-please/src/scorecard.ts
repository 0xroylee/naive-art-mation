/** Capture once, in the same frame as the repair render. WebGL discards
 * the back buffer before the asynchronous Share click. */
export function scorecard(
  canvas: HTMLCanvasElement,
  framing: { x: number; y: number; size: number },
  stats: string[],
) {
  const card = document.createElement('canvas')
  card.width = 900
  card.height = 1080
  const g = card.getContext('2d')!
  const ink = '#1e2b4f',
    paper = '#fff6e0',
    yellow = '#ffc62e',
    red = '#c4301a'
  const stamp = (s: string, x: number, y: number, size: number, color = ink, w = 800) => {
    g.fillStyle = color
    g.textAlign = 'center'
    g.font = size + 'px "Darumadrop One", sans-serif'
    g.fillText(s, x, y, w)
  }
  g.fillStyle = paper
  g.fillRect(0, 0, 900, 1080)
  g.fillStyle = yellow
  g.fillRect(0, 0, 900, 138)
  stamp('Tunak tunak bus', 450, 101, 92)
  const { x, y, size } = framing
  const scale = canvas.height / innerHeight
  g.drawImage(
    canvas,
    (x - size / 2) * scale,
    (y - size * 0.36) * scale,
    size * scale,
    size * 0.72 * scale,
    0,
    138,
    900,
    648,
  )
  g.fillStyle = ink
  g.fillRect(0, 133, 900, 9)
  g.fillRect(0, 781, 900, 9)
  g.strokeStyle = ink
  g.lineWidth = 16
  g.strokeRect(0, 0, 900, 1080)
  for (let i = 0; i < 3; i++) {
    const center = [145, 412, 720][i]
    stamp(stats[i], center, 900, 76, i === 2 ? red : ink, i === 2 ? 300 : 242)
    stamp(['Max on roof', 'Best combo', 'Total distance'][i], center, 954, 35)
  }
  g.setLineDash([13, 10])
  g.lineWidth = 4
  g.beginPath()
  g.moveTo(36, 982)
  g.lineTo(864, 982)
  g.stroke()
  stamp('Can you beat my ride?', 450, 1044, 51, red)
  return card
}
