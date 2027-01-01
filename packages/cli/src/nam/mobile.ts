import { chromium, type Page } from 'playwright'
import sharp from 'sharp'
import { join, resolve, sep } from 'node:path'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Context, Effect, Layer } from 'effect'
import { root } from './project.ts'

type Box = { x: number; y: number; width: number; height: number }
export type Replay = { marks: Record<string, number>; seek: (ms: number) => { eyes: Record<string, Box> } }
type Contract = {
  play: (page: Page) => Promise<object>
  contrast: { eyes: string[]; warning: string; shadow: string; region: [number, number, number, number] }
}
const linear = Array.from({ length: 256 }, (_, i) => {
  const x = i / 255
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
})
export function stops(light: number, dark: number) {
  return Math.log2(Math.max(linear[1], light) / Math.max(linear[1], dark))
}
export async function luminance(png: Buffer, box: Box) {
  const left = Math.round(box.x),
    top = Math.round(box.y),
    width = Math.round(box.width),
    height = Math.round(box.height)
  assert(left >= 0 && top >= 0 && width >= 6 && height >= 4, 'Invalid region ' + JSON.stringify(box))
  const pixels = await sharp(png).extract({ left, top, width, height }).removeAlpha().raw().toBuffer()
  const levels = []
  for (let i = 0; i < pixels.length; i += 3)
    levels.push(0.2126 * linear[pixels[i]] + 0.7152 * linear[pixels[i + 1]] + 0.0722 * linear[pixels[i + 2]])
  levels.sort((a, b) => a - b)
  return {
    range: stops(levels[Math.floor(levels.length * 0.9)], levels[Math.floor(levels.length * 0.1)]),
    mean: levels.reduce((a, b) => a + b, 0) / levels.length,
  }
}
async function measure(page: Page, plan: Contract['contrast']) {
  await page.waitForFunction(() => Boolean((window as Window & { __REPLAY__?: Replay }).__REPLAY__))
  const viewport = page.viewportSize()!
  const seek = (name: string) =>
    page.evaluate((key) => {
      const replay: Replay = (window as Window & { __REPLAY__?: Replay }).__REPLAY__!
      if (!Number.isFinite(replay.marks[key])) throw new Error('Missing mark ' + key)
      return replay.seek(replay.marks[key])
    }, name)
  const dir = join(root, '.scratch/frames')
  mkdirSync(dir, { recursive: true })
  const shot = (name: string) => page.screenshot({ path: join(dir, viewport.width + '-' + name + '.png') })
  const results: Record<string, number> = {}
  assert(plan.eyes.length, 'Missing eye samples')
  for (const mark of plan.eyes) {
    const state = await seek(mark)
    const image = await shot(mark)
    for (const eye of ['gaze_l', 'gaze_r']) {
      const result = await luminance(image, state.eyes[eye])
      results[mark + '-' + eye] = result.range
      assert(result.range >= 3, viewport.width + ' ' + eye + ' contrast below 3 stops: ' + result.range)
    }
  }
  await seek(plan.warning)
  const [x, y, w, h] = plan.region
  const region = {
    x: viewport.width * x,
    y: viewport.height * y,
    width: viewport.width * w,
    height: viewport.height * h,
  }
  const dark = await luminance(await shot('warning'), region)
  await page.locator(plan.shadow).evaluate((e) => {
    e.style.visibility = 'hidden'
  })
  const light = await luminance(await shot('control'), region)
  results.warning = stops(light.mean, dark.mean)
  assert(results.warning >= 1.5, 'Warning contrast below 1.5 stops: ' + results.warning)
  return results
}
async function mobile(mode: 'values' | 'playtest') {
  const contract: Contract = await import(join(root, 'playtest.ts'))
  const dir = resolve(root, 'dist')
  const browser = await chromium.launch()
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch(req) {
      const path = resolve(dir, '.' + decodeURIComponent(new URL(req.url).pathname))
      if (!path.startsWith(dir + sep)) return new Response(null, { status: 404 })
      return new Response(Bun.file(path))
    },
  })
  try {
    const results = []
    for (const [width, height] of [
      [320, 640],
      [390, 844],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 1,
      })
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      page.setDefaultTimeout(15000)
      // Keep touch deadlines independent of renderer speed, as in the story runner.
      if (mode === 'playtest') {
        await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
        await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
      }
      await page.goto(server.url + 'index.html?' + (mode === 'values' ? 'replay=1' : 'beat=15'))
      try {
        const report = mode === 'values' ? await measure(page, contract.contrast) : await contract.play(page)
        results.push({ width, height, ...report })
      } finally {
        assert.deepEqual(errors, [], 'Browser errors: ' + errors.join('\n'))
      }
      await page.close()
    }
    return results
  } finally {
    server.stop(true)
    await browser.close()
  }
}
class Values extends Context.Service<Values, { run: typeof mobile }>()('nam/Values') {}
export function checkMobile(mode: 'values' | 'playtest') {
  return Effect.gen(function* () {
    const service = yield* Values
    return yield* Effect.tryPromise(() => service.run(mode))
  }).pipe(Effect.provide(Layer.succeed(Values, { run: mobile })))
}
