// Run exported projects on Chromium's real clock. The playtest clock is deliberately frozen.
import { appendFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { chromium, type Page } from 'playwright'
import { requireTime } from './bench/budget.ts'
import { monitor, trackFrames } from './soak-monitor.ts'
import { editor } from './soak-editor.ts'
import { timing, playback, mib, retention } from './soak-gates.ts'
import { createHash } from 'node:crypto'
import { create, runBun } from '../packages/cli/src/project.ts'
import { routeDist } from '../packages/cli/src/story-browser.ts'

const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: {
    cycles: { type: 'string', default: '100' },
    functional: { type: 'boolean' },
    seconds: { type: 'string', default: '120' },
    check: { type: 'boolean' },
  },
})
const cycles = Number(values.cycles)
const seconds = Number(values.seconds)
const warmup = { chomp: 16, studio: 5, flock: 31 }
type Workload = keyof typeof warmup | 'editor'
const names = (positionals.length ? positionals : Object.keys(warmup)) as Workload[]
if (
  !Number.isSafeInteger(cycles) ||
  cycles < 1 ||
  !Number.isSafeInteger(seconds) ||
  seconds < 30 ||
  seconds % 5 ||
  names.some((name) => name !== 'editor' && !Object.hasOwn(warmup, name)) ||
  new Set(names).size !== names.length
)
  throw Error(
    'Usage: bun run soak [--seconds 120] [--check] [--functional] [--cycles 100] [chomp] [studio] [flock] [editor]. Use a multiple of 5, at least 30 seconds.',
  )
const duration = (name: Workload) => (name === 'editor' ? 0 : seconds + warmup[name])
requireTime(names.reduce((sum, name) => sum + duration(name), 0))
const dir = '.scratch/soak/' + Date.now()
mkdirSync(dir, { recursive: true })
const seed = 9717
function git(...args: string[]) {
  const result = Bun.spawnSync(['git', ...args])
  return result.success ? result.stdout : null
}
const revision = git('rev-parse', 'HEAD')?.toString().trim() ?? null
const patch = git('diff', 'HEAD', '--binary')
const patchHash = patch ? createHash('sha256').update(patch).digest('hex') : null
function hashBuild(path: string) {
  const hash = createHash('sha256')
  for (const file of readdirSync(path, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.parentPath + '/' + entry.name)
    .toSorted())
    hash.update(file.slice(path.length)).update(createHash('sha256').update(readFileSync(file)).digest())
  return hash.digest('hex')
}
const projects = {
  editor: 'examples/studio',
  chomp: dir + '/chomp',
  studio: 'examples/studio',
  flock: 'examples/zero-to-sheep',
}
for (const name of names) {
  if (name === 'editor' && names.includes('studio')) continue
  const path = projects[name]
  if (name === 'chomp') create(path, '3d', false)
  else runBun(['install', '--frozen-lockfile'], path)
  runBun(['run', 'build'], path)
}

async function start(page: Page, name: Workload) {
  if (name === 'editor') await page.addInitScript(trackFrames)
  await page.addInitScript(monitor, { name, seed })
  const url = await routeDist(page, projects[name])
  await page.goto(
    url +
      (name === 'studio'
        ? '/?watch=1&actor=biped&action=mishap&impact=true&build=100&ground=meadow'
        : name === 'editor'
          ? '/?actor=biped'
          : '/'),
  )
  if (name === 'chomp') await page.locator('#start').tap()
  else if (name === 'studio' || name === 'editor')
    await page.waitForSelector('#play:enabled', { state: 'attached' })
  else await page.waitForSelector('body[data-ready]')

  let wins = 0,
    losses = 0,
    taps = 0,
    locked = false
  return async (until: number) => {
    if (name !== 'chomp') {
      await Bun.sleep(Math.max(0, until - performance.now()))
      return { wins, losses, taps }
    }
    while (performance.now() < until) {
      const { target, phase } = await page.evaluate(() => ({ ...document.getElementById('game')!.dataset }))
      if (phase === 'won' || phase === 'lost') {
        if (phase === 'won') wins++
        else losses++
        await page.locator('#retry').tap()
      } else if (phase !== 'playing') throw Error('Unexpected game phase: ' + phase)
      else if (target && !locked) {
        await page.touchscreen.tap(Number(target) >= 0.5 ? 50 : 340, 590)
        taps++
      }
      locked = !!target
      await Bun.sleep(120)
    }
    return { wins, losses, taps }
  }
}

async function measure(page: Page, name: Workload) {
  const record = (row: object) => appendFileSync(dir + '/' + name + '.jsonl', JSON.stringify(row) + '\n')
  const identity = {
    runId: dir.split('/').at(-1),
    workloadSeconds: name === 'editor' ? null : seconds,
    cycles: name === 'editor' ? cycles : null,
    name,
    revision,
    patchHash,
    buildHash: hashBuild(projects[name] + '/dist'),
    seed: name === 'studio' || name === 'editor' ? null : seed,
    buildMode: 'production',
    viewport: page.viewportSize(),
    deviceScaleFactor: 2,
    browser: page.context().browser()!.version(),
    poseMs: null,
    ikMs: null,
  }
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('response', (r) => {
    if (!r.ok()) errors.push(r.status() + ' ' + r.url())
  })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  async function memory(gc = false) {
    if (gc) await cdp.send('HeapProfiler.collectGarbage')
    const { usedSize, backingStorageSize } = await cdp.send('Runtime.getHeapUsage')
    const { metrics } = await cdp.send('Performance.getMetrics')
    const stats = Object.fromEntries(metrics.map((m) => [m.name, m.value]))
    return {
      heap: usedSize,
      buffers: backingStorageSize,
      nodes: stats.Nodes,
      listeners: stats.JSEventListeners,
      taskSeconds: stats.TaskDuration,
    }
  }
  const drive = await start(page, name)
  const cold = await page.evaluate(() => window.sample())
  record({
    ...identity,
    firstFrameMs: cold.firstFrameMs,
    firstPlayableMs: cold.firstPlayableMs,
    gpu: cold.gpu,
    width: cold.width,
    height: cold.height,
  })
  if (name === 'editor') {
    const failures = await editor(page, cycles, memory, record)
    if (errors.length) throw Error(errors.join('\n'))
    if (failures.length && (values.check || values.functional)) process.exitCode = 1
    return
  }
  const activity = await drive(performance.now() + warmup[name] * 1000)
  const before = await memory(true)
  const { intervals: startup, ...initial } = await page.evaluate(() => window.sample())
  if (!startup.length) throw Error('No animation during warm-up')
  record({
    warmupSeconds: warmup[name],
    browser: page.context().browser()!.version(),
    ...initial,
    ...before,
    ...activity,
  })
  console.log(name, initial.gpu, initial.width, initial.height)
  const intervals: number[] = []
  const samples = []
  const startMs = performance.now()
  let previous = startMs
  for (let s = 5; s <= seconds; s += 5) {
    const progress = await drive(startMs + s * 1000)
    const { intervals: windowMs, ...frame } = await page.evaluate(() => window.sample())
    const now = performance.now()
    const row = {
      elapsedMs: now - startMs,
      ...timing(windowMs, now - previous),
      ...frame,
      ...progress,
      ...(await memory()),
    }
    previous = now
    intervals.push(...windowMs)
    samples.push(row)
    record(row)
    if (errors.length) throw Error(errors.join('\n'))
    console.log(
      name,
      s + 's',
      row.fps.toFixed(1) + ' fps',
      row.p95?.toFixed(1) + ' ms p95',
      (row.heap / mib).toFixed(1) + ' MiB heap',
    )
  }
  const after = await memory(true)
  const last = samples.at(-1)!
  const total = timing(intervals, last.elapsedMs)
  const { lowest10sFps, failures: issues } = playback(name, { ...initial, ...activity }, samples, total)
  const summary = {
    ...total,
    elapsedMs: last.elapsedMs,
    meanTriangles: samples.reduce((sum, r) => sum + r.triangles, 0) / intervals.length,
    firstFps: samples[0].fps,
    lastFps: last.fps,
    lowest10sFps,
    peakSampledHeap: Math.max(...samples.map((r) => r.heap)),
    meanCalls: samples.reduce((sum, r) => sum + r.calls, 0) / intervals.length,
    maxCalls: Math.max(...samples.map((r) => r.maxCalls)),
    taskMsPerFrame: ((after.taskSeconds - before.taskSeconds) * 1000) / intervals.length,
    heapDelta: after.heap - before.heap,
    bufferDelta: after.buffers - before.buffers,
    before,
    after,
    wins: last.wins - activity.wins,
    losses: last.losses - activity.losses,
    replays: last.replays - initial.replays,
  }
  const failures = [...issues.keys(), ...retention(before, after)]
  if (Math.max(before.heap, after.heap) > 16 * mib) failures.push('JS heap')
  if (failures.length) {
    const index = issues.values().next().value ?? samples.length - 1
    record({ firstFailure: failures[0], index, samples: samples.slice(Math.max(0, index - 2), index + 2) })
  }
  if (name === 'chomp') {
    // Do not mix intentional idle time, a lost round or pause with sustained playback.
    const terminal = page.locator('#game[data-phase=won],#game[data-phase=lost]')
    await terminal.waitFor({ timeout: 18000 })
    await page.locator('#retry').tap()
    await page.locator('#game[data-phase=lost]').waitFor({ timeout: 5000 })
    await page.locator('#retry').tap()
    await page.locator('#pause').tap()
    await page.locator('#game[data-phase=paused]').waitFor({ timeout: 3000 })
    const remaining = await page.locator('progress').evaluate((el) => (el as HTMLProgressElement).value)
    await page.locator('#resume').tap()
    await page.waitForFunction(
      (value) =>
        document.querySelector('progress')!.value < value &&
        document.getElementById('game')!.dataset.phase === 'playing',
      remaining,
      { timeout: 3000 },
    )
    const rendered = await page.evaluate(async () => {
      let first = 0
      for (let i = 0; i <= 4; i++) {
        await new Promise<number>((resolve) => requestAnimationFrame(resolve))
        if (i === 0) first = window.sample().rendered
      }
      return window.sample().rendered - first
    })
    record({ lifecycle: ['loss', 'retry', 'pause', 'resume'], rendersInFourRefreshes: rendered })
    if (rendered !== 4) throw Error('Expected one render per refresh after resume')
    if (errors.length) throw Error(errors.join('\n'))
  }
  record({ summary, failures })
  console.log(name, summary)
  if (failures.length) {
    console.warn(name + ' exceeded budgets: ' + failures.join(', '))
    const functional = failures.filter(
      (reason) => reason !== 'frame pacing' && reason !== 'sustained slowdown',
    )
    if (
      values.check ||
      (values.functional && functional.length) ||
      functional.some((reason) => /stalled|frozen|context lost|no rendered/.test(reason))
    )
      process.exitCode = 1
  }
}

console.log('Reports in ' + dir)
const browser = await chromium.launch({
  channel: 'chromium',
  args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-gpu'],
})
try {
  for (const name of names) {
    requireTime(duration(name))
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    })
    try {
      await measure(page, name)
    } catch (error) {
      appendFileSync(dir + '/' + name + '.jsonl', JSON.stringify({ error: String(error) }) + '\n')
      console.error(name, error)
      process.exitCode = 1
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
