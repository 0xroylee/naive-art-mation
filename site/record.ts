import './record.css'
import { recordFoley } from './sound'

const seconds = 12
const fps = 24
const edge = (old: number, next: number) => Math.min(next, old * 0.88 + next * 0.12)

const asLaidOut = (x: number, y: number) => new DOMPoint(x, y)

// Repaint a piece of page lettering, word by word, where the browser laid it out. Tilted
// lettering passes `to`, which takes a place on the page into the frame being painted.
function letters(ctx: CanvasRenderingContext2D, element: HTMLElement, to = asLaidOut) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const style = getComputedStyle(node.parentElement!)
    ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
    ctx.fillStyle = style.color
    ctx.textAlign = 'center'
    for (const word of node.textContent!.matchAll(/\S+/g)) {
      range.setStart(node, word.index)
      range.setEnd(node, word.index + word[0].length)
      const box = range.getClientRects()[0]
      if (!box) continue
      const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText(word[0])
      const middle = to(box.x + box.width / 2, box.y + box.height / 2)
      ctx.fillText(word[0], middle.x, middle.y + (ascent - descent) / 2, box.width)
    }
  }
}

// A positioned box with its border, corners and flat drop shadow, from its computed style.
function panel(ctx: CanvasRenderingContext2D, element: HTMLElement) {
  const style = getComputedStyle(element)
  const { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height } = element
  const radii = [
    style.borderTopLeftRadius,
    style.borderTopRightRadius,
    style.borderBottomRightRadius,
    style.borderBottomLeftRadius,
  ].map((corner) => {
    const [across, down = across] = corner.split(' ').map(parseFloat)
    return { x: across, y: down }
  })
  const side = parseFloat(style.borderLeftWidth)
  const head = parseFloat(style.borderTopWidth)
  const foot = parseFloat(style.borderBottomWidth)
  const fill = (colour: string, left: number, top: number, w: number, h: number, inset = 0) => {
    ctx.fillStyle = colour
    ctx.beginPath()
    ctx.roundRect(
      left,
      top,
      w,
      h,
      radii.map((r) => ({ x: Math.max(0, r.x - inset), y: Math.max(0, r.y - inset) })),
    )
    ctx.fill()
  }
  const shadow = style.boxShadow.match(/^(.+?\)) (-?[\d.]+)px (-?[\d.]+)px/)
  if (shadow) fill(shadow[1], x + Number(shadow[2]), y + Number(shadow[3]), width, height)
  fill(style.borderLeftColor, x, y, width, height)
  fill(style.backgroundColor, x + side, y + head, width - 2 * side, height - head - foot, side)
}

// The house rule stands in the painting, behind the cast. It is left out where the page hides it.
function houseRule(ctx: CanvasRenderingContext2D, sign: HTMLElement) {
  if (!sign.offsetWidth) return
  const around = sign.getBoundingClientRect()
  // From the sign's own layout to the page: the same tilt, about the same middle.
  const place = new DOMMatrix()
    .translate(around.x + around.width / 2, around.y + around.height / 2)
    .multiply(new DOMMatrix(getComputedStyle(sign).transform))
    .translate(-sign.offsetWidth / 2, -sign.offsetHeight / 2)
  const back = place.inverse()
  const local = (x: number, y: number) => back.transformPoint({ x, y })
  ctx.save()
  ctx.transform(place.a, place.b, place.c, place.d, place.e, place.f)
  for (const part of sign.children) panel(ctx, part as HTMLElement)
  letters(ctx, sign, local)
  // The line through the forbidden word. Its scale is nought until the boss has been thrown.
  const word = sign.querySelector<HTMLElement>('.dont')!
  const strike = getComputedStyle(word, '::after')
  const box = word.getBoundingClientRect()
  const middle = local(box.x + box.width / 2, box.y + box.height / 2)
  const width = parseFloat(strike.width)
  const height = parseFloat(strike.height)
  ctx.translate(
    middle.x - word.offsetWidth / 2 + parseFloat(strike.left) + width / 2,
    middle.y - word.offsetHeight / 2 + parseFloat(strike.top) + height / 2,
  )
  const turn = new DOMMatrix(strike.transform)
  ctx.transform(turn.a, turn.b, turn.c, turn.d, turn.e, turn.f)
  ctx.fillStyle = strike.backgroundColor
  ctx.beginPath()
  ctx.roundRect(-width / 2, -height / 2, width, height, height / 2)
  ctx.fill()
  ctx.restore()
}

// Frame only the stage artwork and the transparent 3D cast. Never capture the tab.
function compose(
  output: HTMLCanvasElement,
  first: HTMLImageElement,
  painting: () => Promise<HTMLImageElement>,
  canvas: HTMLCanvasElement,
  castBounds?: () => DOMRect | undefined,
) {
  const ctx = output.getContext('2d', { alpha: false })!
  const stage = canvas.closest<HTMLElement>('.scene')!
  const wordmark = document.querySelector<HTMLElement>('.wordmark')!
  const mark = wordmark.querySelector('img')!
  const sign = stage.querySelector<HTMLElement>('.sign')!
  const title = document.querySelector<HTMLElement>('.intro h1')!
  const seat = document.querySelector<HTMLElement>('.intro .cta')!
  let backdrop = first
  let left = 0
  let top = 0
  let right = 1
  let bottom = 1
  return () => {
    // The sun may move while recording. Take the new painting when it is ready.
    void painting().then(
      (next) => {
        backdrop = next
      },
      () => {},
    )
    const scene = stage.getBoundingClientRect()
    if (!scene.width || !scene.height || canvas.hidden) return
    const frame = canvas.getBoundingClientRect()
    const cast = castBounds?.() ?? frame
    // Expand immediately for a throw, then ease back to the proscenium.
    left = edge(left, Math.min(0, (cast.left - scene.left) / scene.width - 0.025))
    top = edge(top, Math.min(0, (cast.top - scene.top) / scene.height - 0.025))
    right = -edge(-right, -Math.max(1, (cast.right - scene.left) / scene.width + 0.025))
    bottom = -edge(-bottom, -Math.max(1, (cast.bottom - scene.top) / scene.height + 0.025))
    // When a performer leaves the theatre, include the whole landing mark.
    const heading = title.getBoundingClientRect()
    const cta = seat.getBoundingClientRect()
    const logo = mark.getBoundingClientRect()
    if (cast.left < scene.left - 0.12 * scene.width || cast.top < scene.top - 0.32 * scene.height) {
      left = Math.min(left, (Math.min(logo.left, heading.left, cta.left) - scene.left) / scene.width - 0.055)
      top = Math.min(top, (logo.top - scene.top) / scene.height - 0.05)
      bottom = Math.max(bottom, (cta.bottom - scene.top) / scene.height + 0.05)
    }
    const zoom = Math.max(right - left, bottom - top)
    const scale = output.width / (scene.width * zoom)
    const x = (output.width - (left + right) * scene.width * scale) / 2
    const y = (output.height - (top + bottom) * scene.height * scale) / 2
    ctx.fillStyle = getComputedStyle(document.body).backgroundColor
    ctx.fillRect(0, 0, output.width, output.height)
    // Recreate only the three landing surfaces. The page and other windows stay private.
    if (zoom > 1.001) {
      ctx.save()
      ctx.translate(x - scene.left * scale, y - scene.top * scale)
      ctx.scale(scale, scale)
      const visibility = (r: DOMRect) => {
        const margin = Math.min(
          x + (r.left - scene.left) * scale,
          y + (r.top - scene.top) * scale,
          output.width - x - (r.right - scene.left) * scale,
          output.height - y - (r.bottom - scene.top) * scale,
        )
        return Math.max(0, Math.min(1, margin / 18))
      }
      ctx.globalAlpha = visibility(logo)
      if (mark.naturalWidth) ctx.drawImage(mark, logo.x, logo.y, logo.width, logo.height)
      ctx.globalAlpha = visibility(wordmark.getBoundingClientRect())
      letters(ctx, wordmark)
      ctx.globalAlpha = visibility(heading)
      letters(ctx, title)
      ctx.globalAlpha = visibility(cta)
      const button = getComputedStyle(seat)
      ctx.beginPath()
      ctx.roundRect(cta.x, cta.y, cta.width, cta.height, cta.height * 0.2)
      ctx.fillStyle = button.backgroundColor
      ctx.fill()
      ctx.lineWidth = parseFloat(button.borderTopWidth)
      ctx.strokeStyle = button.borderTopColor
      ctx.stroke()
      letters(ctx, seat)
      ctx.restore()
    }
    ctx.drawImage(backdrop, x, y, scene.width * scale, scene.height * scale)
    ctx.save()
    ctx.translate(x - scene.left * scale, y - scene.top * scale)
    ctx.scale(scale, scale)
    houseRule(ctx, sign)
    ctx.restore()
    ctx.drawImage(
      canvas,
      x + (frame.left - scene.left) * scale,
      y + (frame.top - scene.top) * scale,
      frame.width * scale,
      frame.height * scale,
    )
  }
}

function preview(clip: File) {
  const url = URL.createObjectURL(clip)
  const dialog = document.createElement('dialog')
  dialog.className = 'clip'
  dialog.setAttribute('aria-labelledby', 'clip-heading')
  dialog.innerHTML = `<div class="clip-row"><h2 id="clip-heading">Your clip</h2>
    <form method="dialog"><button aria-label="Close preview" autofocus>Close</button></form></div>
    <video controls autoplay loop muted playsinline aria-label="Your recorded performance"></video>
    <div class="clip-row"><a class="btn">Save video</a><button hidden>Share</button></div>
    <p role="status" hidden></p>`
  const video = dialog.querySelector('video')!
  const save = dialog.querySelector('a')!
  const share = dialog.querySelector<HTMLButtonElement>('button[hidden]')!
  const message = dialog.querySelector('p')!
  const tell = (text: string) => {
    message.hidden = false
    message.textContent = text
  }
  video.addEventListener('error', () => tell('Preview unavailable. Save the recording to play it locally.'))
  video.muted = true
  video.src = url
  save.href = url
  save.download = clip.name
  const data = { files: [clip], title: 'Naiveit' }
  if (navigator.share && navigator.canShare?.(data)) {
    share.hidden = false
    share.addEventListener('click', async () => {
      try {
        await navigator.share(data)
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError'))
          tell('Sharing unavailable. Save the video to share it from your device.')
      }
    })
  }
  dialog.addEventListener('close', () => {
    video.pause()
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
    dialog.remove()
  })
  document.body.append(dialog)
  dialog.showModal()
}

export function bindRecording(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  painting: () => Promise<HTMLImageElement>,
  castBounds?: () => DOMRect | undefined,
): void {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    host.hidden = true
    return
  }
  const aac = 'video/mp4;codecs=avc1.42E01F,mp4a.40.2'
  const supportsAAC = MediaRecorder.isTypeSupported(aac)
  const fallback = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'].find(
    (type) => MediaRecorder.isTypeSupported(type),
  )
  if (!fallback && !supportsAAC) {
    host.hidden = true
    return
  }
  const button = document.createElement('button')
  button.type = 'button'
  button.title = 'Record up to 12 seconds of puppet theatre, with sound'
  button.textContent = 'Record a clip'
  const notice = document.createElement('span')
  notice.setAttribute('role', 'status')
  notice.hidden = true
  host.append(button, notice)

  let stopRecording: (() => void) | undefined
  let starting = false
  async function start() {
    if (starting) return
    starting = true
    notice.hidden = true
    let sound = recordFoley(canvas, supportsAAC)
    const backdrop = await painting().catch(() => undefined)
    starting = false
    const output = document.createElement('canvas')
    output.width = 1080
    output.height = 720
    let draw: () => void
    const events = new AbortController()
    const { signal } = events
    let stream: MediaStream | undefined
    let frame = 0
    let timeout = 0

    function finish(clip?: File) {
      if (signal.aborted) return
      events.abort()
      window.clearInterval(frame)
      window.clearTimeout(timeout)
      sound?.stop()
      stream?.getTracks().forEach((track) => track.stop())
      button.textContent = 'Record a clip'
      button.disabled = false
      button.removeAttribute('data-active')
      stopRecording = undefined
      if (clip?.size) preview(clip)
      else {
        notice.textContent = 'Could not record. Try again in another browser.'
        notice.hidden = false
      }
    }

    try {
      if (!backdrop?.naturalWidth) throw Error('Stage image is not ready')
      draw = compose(output, backdrop, painting, canvas, castBounds)
      stream = output.captureStream(fps)
      if (sound) {
        try {
          stream.addTrack(sound.track)
        } catch {
          sound.stop()
          sound = undefined
        }
      }
      const mimeType = sound && supportsAAC ? aac : fallback
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 })
      const chunks: Blob[] = []
      recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size) chunks.push(event.data)
      })
      recorder.addEventListener('error', () => finish())
      recorder.addEventListener('stop', () => {
        const type = (chunks[0]?.type || recorder.mimeType).split(';')[0]
        finish(new File(chunks, 'naiveit.' + (type === 'video/mp4' ? 'mp4' : 'webm'), { type }))
      })
      const stop = () => {
        if (recorder.state === 'inactive') return
        button.disabled = true
        window.clearInterval(frame)
        recorder.stop()
      }
      stopRecording = stop
      button.dataset.active = 'true'
      button.textContent = 'Stop 0:12'
      canvas.addEventListener('webglcontextlost', stop, { signal })
      document.addEventListener(
        'visibilitychange',
        () => {
          if (document.hidden) stop()
        },
        { signal },
      )
      window.addEventListener('pagehide', stop, { signal })
      recorder.start()
      draw()
      const started = performance.now()
      frame = window.setInterval(() => {
        draw()
        const left = Math.max(0, seconds - Math.floor((performance.now() - started) / 1000))
        const text = 'Stop 0:' + String(left).padStart(2, '0')
        if (button.textContent !== text) button.textContent = text
      }, 1000 / fps)
      timeout = window.setTimeout(stop, seconds * 1000)
    } catch {
      finish()
    }
  }
  button.addEventListener('click', () => (stopRecording ? stopRecording() : void start()))
}
