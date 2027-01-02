import { appendFileSync } from 'node:fs'
import type { Browser, Page } from 'playwright'
import { routeDist } from '../../packages/cli/src/story-browser.ts'
import { trackFrames } from '../soak-monitor.ts'
import { timing } from '../soak-gates.ts'
import type { Build } from './build.ts'
import {
  missedWindow,
  missingLodReuse,
  retained,
  summarize,
  type Path,
  type Memory,
  type Resources,
  type Sample,
} from './metrics.ts'

type Reading = Omit<Sample, keyof Memory | 'ms'> & {
  width: number
  height: number
  gpu: string | null
  actors: number
  poseHash: number | null
  cycles: number
  firstFrameMs: number
}
declare global {
  interface Window {
    bench: { sample(): Reading; cycle(): Promise<void>; seek(ms: number): void; dispose(): void }
  }
}
export type Config = {
  mode: 'rig' | 'crowd' | 'lifecycle'
  model: 'biped' | 'stout'
  path: Path
  seed: number
  count: number
  seconds: number
  cycles: number
  warmup: number
  ceilingMiB: number
  shadows: boolean
  shared: number
  reuse: boolean
  lodFps: number
  lod: boolean
}
export const viewport = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
}

const resources = (r: Resources) => ({
  geometries: r.geometries,
  textures: r.textures,
  programs: r.programs,
})

async function open(page: Page, build: Build, config: Config) {
  const { mode, model, path, seed, count } = config
  const url = await routeDist(page, build.dir)
  const query = new URLSearchParams({
    mode,
    model,
    path,
    count: String(count),
    seed: String(seed),
    shadows: config.shadows ? '1' : '0',
    shared: String(config.shared),
    lodFps: String(config.lodFps),
    lod: config.lod ? '1' : '0',
    reuse: config.reuse ? '1' : '0',
  })
  await page.goto(url + '/?' + query)
  await page.waitForFunction(() => !!window.bench, null, { timeout: 10000 })
}

export async function trial(browser: Browser, build: Build, cfg: Config, log: string, stopOnMiss = false) {
  const page = await browser.newPage(viewport)
  const save = (data: object) => appendFileSync(log, JSON.stringify(data) + '\n')
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (r) => {
    if (!r.ok()) errors.push('Missing resource ' + r.url())
  })
  const ensure = () => {
    if (errors.length) throw Error(errors.join('\n'))
  }
  save({
    config: cfg,
    archive: build.archive,
    name: build.name,
    three: build.three,
    browser: browser.version(),
    ...viewport,
  })
  try {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Performance.enable')
    async function memory(gc = false) {
      if (gc) await cdp.send('HeapProfiler.collectGarbage')
      const { usedSize: heap, backingStorageSize: buffers } = await cdp.send('Runtime.getHeapUsage')
      const { metrics } = await cdp.send('Performance.getMetrics')
      const nodes = metrics.find((m) => m.name === 'Nodes')!.value
      const stat = (name: string) => metrics.find((m) => m.name === name)!.value
      return { heap, buffers, nodes, listeners: stat('JSEventListeners'), taskSeconds: stat('TaskDuration') }
    }
    if (cfg.mode === 'lifecycle') await page.addInitScript(trackFrames)
    await open(page, build, cfg)
    const read = () => page.evaluate(() => window.bench.sample())
    const cycle = () => page.evaluate(() => window.bench.cycle())
    if (cfg.mode === 'lifecycle') {
      for (let i = 0; i < 3; i++) await cycle()
    } else await Bun.sleep(cfg.warmup * 1000)
    ensure()
    const before = await memory(true)
    const initial = await read()
    const { width, height, gpu, intervals, firstFrameMs } = initial
    const refresh = timing(intervals, 1).p50
    const device = { width, height, gpu, firstFrameMs, observedHz: refresh ? 1000 / refresh : null }
    const base = { ...before, ...resources(initial) }
    save({ device, base })
    if (cfg.mode === 'lifecycle') {
      const failures = new Set<string>()
      let end = base
      for (let i = 1; i <= cfg.cycles; i++) {
        await cycle()
        if (i % 10 && i !== cfg.cycles) continue
        ensure()
        const row = await read()
        if (row.cycles !== initial.cycles + i || row.actors !== 0) throw Error('Teardown did not reach idle')
        end = { ...resources(row), ...(await memory(true)) }
        const issues = retained(base, end)
        if (end.listeners > base.listeners) issues.push('retained listeners')
        const pendingCallbacks = await page.evaluate(() => window.pendingFrames())
        if (pendingCallbacks) issues.push('retained animation callbacks')
        if (page.workers().length) issues.push('retained workers')
        for (const issue of issues) failures.add(issue)
        save({ cycle: i, ...end, pendingCallbacks, workers: page.workers().length, issues })
      }
      const result = { device, base, end, cycles: cfg.cycles, failures: [...failures] }
      save({ result })
      return result
    }
    const samples: Sample[] = []
    const start = performance.now()
    let previous = start
    for (let s = 5; s <= cfg.seconds; s += 5) {
      await Bun.sleep(Math.max(0, start + s * 1000 - performance.now()))
      const frame = await read()
      const now = performance.now()
      ensure()
      if (frame.width !== width || frame.height !== height)
        throw Error('Canvas resolution changed during trial')
      if (frame.actors !== cfg.count) throw Error('Missing actor')
      const row = { ...frame, ...(await memory()), ms: now - previous }
      previous = now
      samples.push(row)
      save({ elapsedMs: now - start, ...row })
      if (!row.intervals.length || !row.poses) throw Error('No rendered pose change in five seconds')
      if (cfg.lod && missingLodReuse(row, cfg.lodFps)) throw Error('No distant poses held in five seconds')
      if (stopOnMiss && missedWindow(samples)) break
    }
    const end = { ...resources(samples.at(-1)!), ...(await memory(true)) }
    ensure()
    const stats = summarize(samples, base, end, cfg.ceilingMiB)
    const result = {
      device,
      base,
      end,
      ...stats,
      measuredSeconds: (previous - start) / 1000,
      stoppedEarly: samples.length * 5 < cfg.seconds,
      taskMsPerFrame: (1000 * (end.taskSeconds - base.taskSeconds)) / stats.frames,
    }
    save({ result })
    return result
  } catch (error) {
    save({ error: String(error), errors })
    throw errors.length ? Error(errors.join('\n'), { cause: error }) : error
  } finally {
    await page.evaluate(() => window.bench?.dispose()).catch(() => {})
    await page.close()
  }
}

export type Result = Awaited<ReturnType<typeof trial>>

export async function capture(browser: Browser, build: Build, cfg: Config, ms: number) {
  const page = await browser.newPage(viewport)
  try {
    await open(page, build, cfg)
    const pose = await page.evaluate((t) => {
      window.bench.sample()
      window.bench.seek(t)
      return window.bench.sample()
    }, ms)
    return { pose, image: await page.locator('canvas').screenshot() }
  } finally {
    await page.close()
  }
}
