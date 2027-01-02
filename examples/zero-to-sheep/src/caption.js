import '@fontsource/darumadrop-one/latin-400.css'
import '@fontsource/gochi-hand/latin-400.css'
import { at, beats } from './timeline.js'

const brush = '64px "Darumadrop One"'
const hand = '48px "Gochi Hand"'
const ink = '#1e2b4f'
function ticket(ctx, width, height) {
  ctx.lineWidth = 6
  ctx.strokeStyle = ink
  const left = -width / 2
  ctx.beginPath()
  ctx.roundRect(left, -height / 2, width, height, [22, 34, 20, 30])
  ctx.shadowColor = ink
  ctx.shadowOffsetX = 8
  ctx.shadowOffsetY = 8
  ctx.fillStyle = '#fff6e0'
  ctx.fill()
  ctx.stroke()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = ink
}

export async function captions(ctx) {
  await Promise.all([document.fonts.load(brush), document.fonts.load(hand)])
  function sample(ms, count) {
    const { current, prompt } = at(ms)
    const night = current.id === 'night'
    const counter = ms >= beats.flock.start
    ctx.save()
    ctx.font = brush
    ctx.textAlign = 'center'
    const width = Math.min(944, Math.ceil(ctx.measureText(prompt.caption).width) + 94 + (counter ? 188 : 0))
    ctx.translate(540, 350)
    ctx.rotate(-0.0349)
    ticket(ctx, width, 120)
    const letters = Math.floor(((ms - prompt.start) * prompt.caption.length) / 600)
    ctx.fillText(prompt.caption.slice(0, letters), counter ? -94 : 0, 18)
    if (counter) {
      ctx.fillStyle = '#e8432a'
      const center = width / 2 - 94
      if (night) ctx.fillText('zzz', center, 18)
      else {
        const digits = String(count)
        const left = center - (30 + 14 + ctx.measureText(digits).width) / 2
        ctx.save()
        ctx.strokeStyle = '#e8432a'
        ctx.lineWidth = 7
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(left + 3, -15)
        ctx.lineTo(left + 27, 9)
        ctx.moveTo(left + 27, -15)
        ctx.lineTo(left + 3, 9)
        ctx.stroke()
        ctx.textAlign = 'left'
        ctx.fillText(digits, left + 44, 18)
        ctx.restore()
      }
      ctx.setLineDash([8, 10])
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(width / 2 - 188, -59)
      ctx.lineTo(width / 2 - 188, 59)
      ctx.stroke()
    }
    if (current.label) {
      ctx.rotate(0.062)
      ctx.beginPath()
      ctx.roundRect(-116, 82, 232, 74, 37)
      ctx.fillStyle = '#ffc62e'
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = ink
      ctx.font = hand
      ctx.fillText(current.label, 0, 136)
    }
    ctx.restore()
    if (night) {
      ctx.save()
      ctx.globalAlpha = Math.min(1, (ms - current.start) / 650)
      ctx.translate(540, 1920 * 0.72)
      ctx.rotate(0.0349)
      ctx.font = '120px "Darumadrop One"'
      const first = ctx.measureText('Naive').width
      const wordWidth = first + ctx.measureText('it').width
      ticket(ctx, wordWidth + 112, 174)
      ctx.fillText('Naive', -wordWidth / 2, 34)
      ctx.fillStyle = '#e8432a'
      ctx.fillText('it', first - wordWidth / 2, 34)
      ctx.restore()
    }
    return { x: 540 - width / 2 - 6, y: 269, width: width + 20, height: 171 }
  }
  return { sample }
}
