import assert from 'node:assert/strict'
import { Effect } from 'effect'
import { chromium, webkit, type Page } from 'playwright'
import { withBrowser } from '../../packages/cli/src/browser.ts'
import { routeDist } from '../../packages/cli/src/story-browser.ts'

type Sample = { intervals: number[]; poses: number; calls: number; poseHash: number; actors: number }
type Recorded = Sample & { event: string; contextLost: boolean; heapEstimateBytes: number | null }
type OnExport = (data: unknown, engine: string) => void

async function transition(page: Page, event: 'pagehide' | 'pageshow') {
  await page.evaluate((type) => window.dispatchEvent(new Event(type)), event)
}

async function frames(page: Page) {
  // Let the page run without draining its sample before the next button tap.
  await page.evaluate(async () => {
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
  })
}

async function check(page: Page, project: string, engine: string, onExport?: OnExport) {
  page.setDefaultTimeout(8000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const origin = await routeDist(page, project)
  const url = origin + '/?mode=crowd&count=2'
  const pause = page.getByRole('button', { name: 'Pause' })
  const resume = page.getByRole('button', { name: 'Resume' })
  const save = page.getByRole('button', { name: 'Export' })
  await page.goto(url + '&phone=1&device=emulated')
  await pause.waitFor()
  await save.waitFor()
  await frames(page)
  await pause.tap()
  await resume.waitFor()
  await frames(page)
  await resume.tap()
  await pause.waitFor()
  await frames(page)
  // Exercise the lifecycle handlers without claiming an actual OS suspension.
  await transition(page, 'pagehide')
  await frames(page)
  await transition(page, 'pageshow')
  await frames(page)
  const [download] = await Promise.all([page.waitForEvent('download'), save.tap()])
  const report = await Bun.file(await download.path()).json()
  for (const key of ['heap', 'backingStorage', 'gpuMemory', 'processFootprint'])
    assert.equal(report[key], null, key)
  const samples: Recorded[] = report.samples
  assert.match(report.build.archive, /^[0-9a-f]{64}$/)
  assert.match(report.build.consumer, /^[0-9a-f]{64}$/)
  assert(report.build.three)
  assert.equal(report.device, 'emulated')
  assert.equal(report.config.count, 2)
  const intervals = samples.flatMap((s) => s.intervals)
  assert.equal(report.summary.frames, intervals.length)
  assert.equal(
    report.summary.poses,
    samples.reduce((sum, s) => sum + s.poses, 0),
  )
  assert(report.summary.poseFps > 0 && report.summary.p95Ms > 0)
  assert(samples.every((s) => !s.contextLost && (s.heapEstimateBytes === null || s.heapEstimateBytes > 0)))
  const paused = samples.findIndex((s) => s.event === 'paused')
  assert(paused > 0)
  const rest = samples[paused + 1]
  assert.equal(rest.event, 'resumed')
  assert.equal(rest.intervals.length, 0, 'Playback continued while paused')
  assert.equal(rest.calls, 0)
  assert.equal(samples.at(-1)?.event, 'export')
  const hidden = samples.findIndex((s) => s.event === 'background')
  assert(hidden > paused + 1)
  assert.equal(samples[hidden + 1].event, 'foreground')
  assert.equal(samples[hidden + 1].intervals.length, 0, 'Playback continued in background')
  for (const period of [
    samples.slice(0, paused + 1),
    samples.slice(paused + 2, hidden + 1),
    samples.slice(hidden + 2),
  ]) {
    assert(
      period.some((s) => s.intervals.length > 0 && s.poses > 0 && s.calls > 0 && s.actors === 2),
      'No moving actors',
    )
    assert(
      period.flatMap((s) => s.intervals).every((ms) => ms > 0),
      'Duplicate animation loops',
    )
  }

  onExport?.(report, engine)
  await page.clock.install()
  // A manual pause or background transition cannot restart an expired session.
  await page.reload()
  await pause.waitFor()
  await transition(page, 'pagehide')
  await page.clock.fastForward(900001)
  await transition(page, 'pageshow')
  assert(await page.getByRole('button', { name: '15 min limit' }).isDisabled())
  assert(await save.isEnabled())
  await page.goto(url + '&freeze=1')
  await page.waitForFunction(() => 'bench' in window)
  assert(await save.isHidden())
  const sample = () =>
    page.evaluate(() => (window as unknown as { bench: { sample(): Sample } }).bench.sample())
  const before = await sample()
  await frames(page)
  const frozen = await sample()
  assert(frozen.intervals.length > 0 && frozen.calls > 0, 'Frozen scene stopped rendering')
  assert.equal(frozen.poses, 0, 'Repeated renders counted as pose progress')
  assert(Number.isFinite(frozen.poseHash))
  assert.equal(frozen.poseHash, before.poseHash)
  assert.deepEqual(errors, [])
}

export async function verifyPhone(project: string, onExport?: OnExport) {
  for (const engine of [chromium, webkit]) {
    await Effect.runPromise(
      withBrowser(engine, async (browser) => {
        const page = await browser.newPage({
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: true,
        })
        await check(page, project, engine.name(), onExport)
      }).pipe(Effect.timeout('30 seconds')),
    )
  }
}
