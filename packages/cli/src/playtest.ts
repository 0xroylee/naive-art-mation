import { chromium, webkit, type BrowserType, type Page } from 'playwright'
import { join, resolve } from 'node:path'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { Effect, Result } from 'effect'
import { withBrowser } from './browser.ts'
import { routeDist } from './story-browser.ts'
import { chompScenario } from './chomp-playtest.ts'
import { project, runBun } from './project.ts'

export interface PlaytestContext {
  page: Page
  input: 'touch' | 'pointer'
  shot: (label: string) => Promise<Buffer>
  artifact: (label: string, bytes: Uint8Array) => void
}

type Scenario = (context: PlaytestContext) => Promise<void>

async function loadScenario(path: string): Promise<Scenario> {
  const { default: scenario } = await import(path)
  if (typeof scenario !== 'function') throw Error('tests/playtest.ts must default-export an async function.')
  return scenario
}

function trial<Run extends object>(
  engine: BrowserType,
  folder: string,
  input: PlaytestContext['input'],
  run: (context: PlaytestContext, browser: string) => Promise<Run>,
) {
  return withBrowser(engine, async (browser) => {
    const name = engine.name()
    const touch = input === 'touch'
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 320, height: 568 },
      hasTouch: touch,
      isMobile: touch,
    })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    const capture = (label: string) => {
      if (!label || /[\\/\0]/.test(label)) throw Error('Expected a single filename label for the capture.')
      return join(folder, name + '-' + label + '.png')
    }
    const shot = async (label: string) => page.screenshot({ path: capture(label), timeout: 5000 })
    const artifact = (label: string, bytes: Uint8Array) => writeFileSync(capture(label), bytes)
    try {
      page.setDefaultTimeout(8000)
      await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
      await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
      // Use the exported files without opening a local listening port.
      await page.goto(await routeDist(page))
      const result = await run({ page, input, shot, artifact }, name)
      if (errors.length) throw Error('Browser errors')
      return { browser: name, ...result }
    } catch (e) {
      await shot('failure').catch(() => {})
      const details = [String(e), ...errors].join('\n')
      throw Error(details + ' — ' + folder, { cause: e })
    }
  })
}

export async function playtest() {
  const path = resolve('tests/playtest.ts')
  const custom = existsSync(path)
  if (!custom) project()
  const folder = '.scratch/playtest/' + Date.now()
  mkdirSync(folder, { recursive: true })
  runBun(['run', 'build'])
  const scenario = custom ? await loadScenario(path) : undefined
  const run = async (context: PlaytestContext, browser: string) => {
    if (!scenario) return chompScenario(context, browser)
    await scenario(context)
    return { input: context.input }
  }
  const results = await Effect.runPromise(
    Effect.all(
      [trial(chromium, folder, 'touch', run), trial(webkit, folder, scenario ? 'pointer' : 'touch', run)],
      {
        concurrency: 2,
        mode: 'result',
      },
    ),
  )
  const report = results.map((result) =>
    Result.isSuccess(result)
      ? { status: 'fulfilled', value: result.success }
      : { status: 'rejected', reason: result.failure.message },
  )
  writeFileSync(folder + '/result.json', JSON.stringify(report, null, 2))
  const failures = report.flatMap((row) => (row.reason ? [row.reason] : []))
  if (failures.length) throw Error(failures.join('\n'))
  return { folder, runs: report.flatMap((row) => (row.value ? [row.value] : [])) }
}
