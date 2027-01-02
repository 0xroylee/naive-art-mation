import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Effect } from 'effect'
import { chromium } from 'playwright'
import { withBrowser } from './browser.ts'
import { installProbe, type Recording, type Frame } from './frame-probe.ts'
import { routeDist } from './story-browser.ts'
import { timing } from './timing.ts'

type Options = Partial<
  Record<'url' | 'start' | 'ready' | 'width' | 'height' | 'dpr' | 'seconds' | 'cpu' | 'channel', string>
>

function options(input: Options) {
  const url = input.url === undefined ? undefined : new URL(input.url)
  if (url && (!['http:', 'https:'].includes(url.protocol) || url.username || url.password))
    throw Error('Provide an HTTP(S) URL without credentials.')
  const channel = input.channel ?? 'chromium'
  if (channel !== 'chromium' && channel !== 'chrome') throw Error('Use --channel chromium or chrome.')
  function number(key: keyof Options, fallback: number, max: number) {
    const value = Number(input[key] ?? fallback)
    if (!Number.isFinite(value) || value < 1 || value > max || (key !== 'dpr' && !Number.isInteger(value)))
      throw Error('Invalid --' + key + '. Expected 1 to ' + max + '.')
    return value
  }
  const width = number('width', 1440, 8192),
    height = number('height', 900, 8192),
    dpr = number('dpr', 1, 4)
  if (width * height * dpr ** 2 > 33554432) throw Error('Reduce the viewport or pixel ratio.')
  return {
    channel,
    url,
    viewport: { width, height },
    dpr,
    seconds: number('seconds', 15, 600),
    cpu: number('cpu', 1, 20),
  }
}

function size(frame: Frame) {
  return [frame.width, frame.height]
}

// Count only intervals within a phase. Keep the crossing gap separate even after a restart.
function phaseTimings(frames: Frame[]) {
  const groups = new Map<string, number[]>()
  for (let i = 1; i < frames.length; i++) {
    const { time, phase } = frames[i]
    const previous = frames[i - 1]
    if (!phase || phase !== previous.phase) continue
    const intervals = groups.get(phase) ?? []
    intervals.push(time - previous.time)
    groups.set(phase, intervals)
  }
  return Array.from(groups, ([phase, intervals]) => {
    const elapsedMs = intervals.reduce((a, b) => a + b, 0)
    return { phase, elapsedMs, ...timing(intervals, elapsedMs) }
  })
}

export function summarizeGame(data: Recording, start: number, end: number, inspect: boolean) {
  if (data.hidden || data.lost) throw Error('Page was backgrounded or lost its WebGL context.')
  const frames = data.frames.filter((f) => f.time >= start && f.time < end)
  if (frames.length < 3) throw Error('Insufficient animation callbacks.')
  const intervals = frames.slice(1).map((f, i) => f.time - frames[i].time)
  const elapsed = end - start
  const callbacks = timing(intervals, frames.at(-1)!.time - frames[0].time)
  const renders = frames.filter((f) => f.rendered)
  const phases = data.frames.flatMap((frame, i) => {
    const previous = data.frames[i - 1]
    if (!previous || previous.phase === frame.phase || frame.time > end) return []
    return [{ from: previous.phase, to: frame.phase, at: frame.time, gapMs: frame.wall - previous.wall }]
  })
  const tasks = data.tasks.filter((t) => t.start < end)
  const preTask = Math.max(0, ...tasks.filter((t) => t.start < start).map((t) => t.duration))
  const sampleTask = Math.max(0, ...tasks.filter((t) => t.start >= start).map((t) => t.duration))
  const shadowFrames = renders.filter((f) => f.shadowTriangles !== null)
  const links = data.links.filter((t) => t.start >= start && t.start < end)
  const recommendations = []
  if (!data.renderers)
    recommendations.push('Only callback timing is available. Verify activity with game counters or a replay.')
  if (data.renderers > 1) recommendations.push('Multiple renderers detected. Inspect each canvas separately.')
  if (data.renderers && !renders.length)
    recommendations.push('The renderer stopped. Check the selected controls and phase.')
  if (/swiftshader|llvmpipe/i.test(data.gpu ?? ''))
    recommendations.push('Software rendering detected. Repeat on a hardware GPU.')
  if (frames.some((f) => f.width !== frames[0].width || f.height !== frames[0].height))
    recommendations.push(
      'Backing resolution changed during the sample. Compare equal pixel counts before attributing an FPS gain.',
    )
  if (!frames.some((f) => f.phase === 'playing'))
    recommendations.push(
      'No playing phase observed. Confirm the selected scene and motion before quoting gameplay FPS.',
    )
  if (inspect) {
    if (preTask)
      recommendations.push(
        'Check long tasks during load and warmup. If carving dominates, split setup and reuse identical surfaces.',
      )
    if (sampleTask) recommendations.push('Profile main-thread work around recorded long tasks.')
    if (links.length)
      recommendations.push(
        'Compare shader links with slow frames. Test compiling first-use materials during idle time.',
      )
    if (callbacks.over25ms && renders.length)
      recommendations.push(
        'Compare shadow passes and backing resolution separately at the same camera and load.',
      )
    if (phases.some((p) => p.to === 'result' && p.gapMs > 50))
      recommendations.push(
        'Inspect work entering results. If the game exports an image, try deferring encoding until after the first paint.',
      )
  }
  return {
    start,
    end,
    gpu: data.gpu,
    canvasAtStart: size(frames[0]),
    canvasAtEnd: size(frames.at(-1)!),
    callbacks: {
      ...callbacks,
      maxMs: Math.max(...intervals),
      over50ms: intervals.filter((dt) => dt >= 49.95).length,
    },
    three:
      data.renderers === 1
        ? {
            frames: renders.length,
            fps: (renders.length * 1000) / elapsed,
            meanCalls: renders.length ? renders.reduce((sum, f) => sum + f.calls, 0) / renders.length : null,
            meanShadowTriangles: shadowFrames.length
              ? shadowFrames.reduce((sum, f) => sum + (f.shadowTriangles ?? 0), 0) / shadowFrames.length
              : null,
            meanTriangles: renders.length
              ? renders.reduce((sum, f) => sum + f.triangles, 0) / renders.length
              : null,
          }
        : null,
    phaseAtStart: frames[0].phase,
    phaseAtEnd: frames.at(-1)!.phase,
    transitions: phases,
    callbacksByPhase: phaseTimings(frames),
    maxPreSampleTaskMs: preTask,
    maxSampleTaskMs: sampleTask,
    shaderLinks: inspect ? links.length : null,
    recommendations,
  }
}

export async function measureGame(mode: 'benchmark' | 'inspect', input: Options) {
  const { channel, url, viewport, dpr, seconds, cpu } = options(input)
  if (!url && !existsSync('dist/index.html')) throw Error('Run naiveit build first or provide --url.')
  const dir = '.scratch/' + mode
  mkdirSync(dir, { recursive: true })
  const folder = mkdtempSync(join(dir, 'run-'))
  const save = (name: string, value: unknown) =>
    writeFileSync(join(folder, name), JSON.stringify(value, null, 2))
  const inspect = mode === 'inspect'
  return Effect.runPromise(
    withBrowser(
      chromium,
      async (browser) => {
        const page = await browser.newPage({ viewport, deviceScaleFactor: dpr })
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(e.message))
        page.on('response', (response) => {
          if (response.status() >= 400)
            errors.push(response.status() + ' ' + new URL(response.url()).pathname)
        })
        page.on('requestfailed', (request) => errors.push(request.failure()?.errorText ?? 'Request failed'))
        page.on('console', (message) => {
          if (message.type() === 'error') errors.push(message.text().slice(0, 250))
        })
        page.setDefaultTimeout(30000)
        await page.addInitScript(installProbe, inspect)
        const target = url?.href ?? (await routeDist(page))
        await page.goto(target, { waitUntil: 'domcontentloaded' })
        await page.waitForSelector(input.ready ?? 'canvas')
        const readyMs = await page.evaluate(() => performance.now())
        if (cpu !== 1) {
          const session = await page.context().newCDPSession(page)
          await session.send('Emulation.setCPUThrottlingRate', { rate: cpu })
        }
        if (input.start) await page.locator(input.start).click()
        const start = (await page.evaluate(() => performance.now())) + 1000
        await page.waitForTimeout(1000 + seconds * 1000)
        const data = await page.evaluate(() => window.naiveitRecording())
        const config = {
          mode,
          channel,
          browser: browser.version(),
          viewport,
          dpr,
          cpu,
          seconds,
          startSelector: input.start,
          ready: input.ready,
          readyMs,
          source: url ? url.origin + url.pathname : 'dist',
        }
        save('raw.json', { config, start, errors, ...data })
        await page.screenshot({ path: join(folder, 'end.jpg'), quality: 85 })
        if (errors.length) throw Error('Browser errors. See ' + folder + '/raw.json')
        const summary = { folder, ...config, ...summarizeGame(data, start, start + seconds * 1000, inspect) }
        save('summary.json', summary)
        return summary
      },
      { channel, args: ['--enable-gpu', '--mute-audio'] },
    ).pipe(Effect.timeout('14 minutes')),
  )
}
