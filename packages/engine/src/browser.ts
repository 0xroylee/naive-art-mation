export class Foley {
  on = true
  context?: AudioContext
  private master?: GainNode
  unlock() {
    if (!this.on || !window.AudioContext) return
    if (!this.context) {
      this.context = new AudioContext()
      this.master = this.context.createGain()
      this.master.connect(this.context.destination)
    }
    void this.context.resume()
  }
  toggle() {
    this.on = !this.on
    this.unlock()
    if (this.master) this.master.gain.value = this.on ? 1 : 0
  }
  noise(length: number, freq: number, volume: number, delay = 0) {
    const ctx = this.context
    if (!this.on || !ctx || !this.master) return
    const start = ctx.currentTime + delay
    const source = ctx.createBufferSource()
    const buf = ctx.createBuffer(1, Math.round(length * ctx.sampleRate), ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    source.buffer = buf
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(freq, start)
    filter.frequency.exponentialRampToValueAtTime(freq * 0.32, start + length)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(volume, start + length * 0.16)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
    source.connect(filter).connect(gain).connect(this.master)
    source.start(start)
  }
  tone(hz: number, duration: number, volume = 0.1) {
    const ctx = this.context
    if (!this.on || !ctx || !this.master) return
    const voice = ctx.createOscillator(),
      gain = ctx.createGain()
    voice.frequency.value = hz
    gain.gain.setValueAtTime(volume, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
    voice.connect(gain).connect(this.master)
    voice.start()
    voice.stop(ctx.currentTime + duration)
  }
  dispose() {
    void this.context?.close()
    this.context = undefined
    this.master = undefined
  }
}
export type Line = readonly [string, string, string]
export type Language = 'zh-Hant' | 'ja' | 'en'
const column = { 'zh-Hant': 0, ja: 1, en: 2 } as const
export function preferred(saved: string | null, preferences: readonly string[]): Language {
  if (saved && Object.hasOwn(column, saved)) return saved as Language
  for (const tag of preferences) {
    const base = tag.split('-')[0].toLowerCase()
    if (base === 'zh') return 'zh-Hant'
    if (base === 'en' || base === 'ja') return base
  }
  return 'zh-Hant'
}
export function line(values: Line, language: Language) {
  return values[column[language]]
}
export function readTarget(search: string) {
  const values = new URLSearchParams(search).getAll('beat')
  if (values.length !== 1 || !/^(0|[1-9]\d*)$/.test(values[0])) return -1
  const n = Number(values[0])
  return Number.isSafeInteger(n) ? n : -1
}
export function challenge(score: number, href: string) {
  if (!Number.isSafeInteger(score) || score < 0) throw new RangeError('Invalid score')
  const url = new URL(href)
  url.search = '?beat=' + score
  url.hash = ''
  return url.href
}
export async function makeCard(scene: HTMLCanvasElement, score: number, title: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const ctx = canvas.getContext('2d')!
  const scale = Math.max(canvas.width / scene.width, canvas.height / scene.height)
  ctx.drawImage(
    scene,
    (1080 - scene.width * scale) / 2,
    (1920 - scene.height * scale) / 2,
    scene.width * scale,
    scene.height * scale,
  )
  const fade = ctx.createLinearGradient(0, 960, 0, 1920)
  fade.addColorStop(0, 'transparent')
  fade.addColorStop(1, '#101322')
  ctx.fillStyle = fade
  ctx.fillRect(0, 960, 1080, 960)
  ctx.fillStyle = 'white'
  ctx.textAlign = 'center'
  ctx.font = '900 220px sans-serif'
  ctx.fillText(String(score), 540, 1600, 960)
  ctx.font = 'bold 70px sans-serif'
  ctx.fillText(title, 540, 1770, 960)
  const png = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Card encoding failed')))),
  )
  return new File([png], 'challenge.png', { type: png.type })
}
export async function share(file: File, url: string, title: string) {
  try {
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title, url })
      return
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  try {
    await navigator.clipboard.writeText(url)
  } catch {
    window.prompt(title, url)
  }
}
