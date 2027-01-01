import './record.css'

const seconds = 12
const fps = 24
const edge = (old: number, next: number) => Math.min(next, old * 0.88 + next * 0.12)

// Frame only the stage artwork and the transparent 3D cast. Never capture the tab.
function compose(
  output: HTMLCanvasElement,
  stage: HTMLImageElement,
  canvas: HTMLCanvasElement,
  castBounds?: () => DOMRect | undefined,
) {
  const ctx = output.getContext('2d', { alpha: false })!
  const mark = document.querySelector<HTMLImageElement>('.wordmark img')!
  const title = document.querySelector<HTMLElement>('.intro h1')!
  const seat = document.querySelector<HTMLElement>('.intro .cta')!
  let left = 0
  let top = 0
  let right = 1
  let bottom = 1
  return () => {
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
    ctx.fillStyle = '#fbf0d9'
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
      ctx.globalAlpha = visibility(heading)
      const stacked = matchMedia('(max-width:800px)').matches
      const size = parseFloat(getComputedStyle(title).fontSize)
      ctx.font = size + 'px "Londrina Solid",sans-serif'
      ctx.textAlign = stacked ? 'center' : 'left'
      const start = stacked ? heading.left + heading.width / 2 : heading.left
      ctx.fillStyle = '#193f39'
      ctx.fillText("PLEASE DON'T", start, heading.top + size * 0.84, heading.width)
      if (!stacked) ctx.fillText('THROW', start, heading.top + size * 1.77, heading.width)
      ctx.fillStyle = '#ac3021'
      if (!stacked) ctx.font = size * 1.28 + 'px "Londrina Solid",sans-serif'
      ctx.fillText(
        stacked ? 'THROW THE BOSS.' : 'THE BOSS.',
        start,
        heading.bottom - size * 0.12,
        heading.width,
      )
      ctx.globalAlpha = visibility(cta)
      ctx.beginPath()
      ctx.roundRect(cta.x, cta.y, cta.width, cta.height, 2)
      ctx.fill()
      ctx.fillStyle = '#fbf0d9'
      ctx.textAlign = 'center'
      ctx.font = '700 ' + getComputedStyle(seat).fontSize + ' "Courier Prime",sans-serif'
      ctx.fillText('Make a puppet', cta.x + cta.width / 2, cta.y + cta.height * 0.61)
      ctx.restore()
    }
    ctx.drawImage(stage, x, y, scene.width * scale, scene.height * scale)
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
    <div class="clip-row"><a class="cta">Save video</a><button hidden>Share</button></div>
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
  const data = { files: [clip], title: 'Naive Art Mation' }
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
  castBounds?: () => DOMRect | undefined,
): void {
  const backdrop = document.querySelector<HTMLImageElement>('.scene img:first-child')
  if (!backdrop || !window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    host.hidden = true
    return
  }
  const mimeType = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'].find(
    (type) => MediaRecorder.isTypeSupported(type),
  )
  if (!mimeType) {
    host.hidden = true
    return
  }
  const button = document.createElement('button')
  button.type = 'button'
  button.title = 'Record up to 12 seconds of silent puppet theatre'
  button.textContent = 'Record'
  const notice = document.createElement('span')
  notice.setAttribute('role', 'status')
  notice.hidden = true
  host.append(button, notice)

  let stopRecording: (() => void) | undefined
  function start() {
    notice.hidden = true
    const output = document.createElement('canvas')
    output.width = 1080
    output.height = 720
    const draw = compose(output, backdrop!, canvas, castBounds)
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
      stream?.getTracks().forEach((track) => track.stop())
      button.textContent = 'Record'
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
      stream = output.captureStream(fps)
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 })
      const chunks: Blob[] = []
      recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size) chunks.push(event.data)
      })
      recorder.addEventListener('error', () => finish())
      recorder.addEventListener('stop', () => {
        const type = (chunks[0]?.type || recorder.mimeType).split(';')[0]
        finish(new File(chunks, 'naive-art-mation.' + (type === 'video/mp4' ? 'mp4' : 'webm'), { type }))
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
  button.addEventListener('click', () => (stopRecording ? stopRecording() : start()))
}
