import { Effect } from 'effect'
import { chromium, webkit, type Page, type Request } from 'playwright'
import { statSync, readFileSync, existsSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { withBrowser } from './browser.ts'

export type Rect = { x: number; y: number; width: number; height: number }
export type Story = {
  beats: string[]
  takes: { id: string; durationMs: number }[]
  inspect(beat: string): {
    targets: (Rect & { id: string })[]
    masks: (Rect & { id: string; kind: 'ui' | 'thumb' })[]
  }
  soundtrack?(take: string): string | Promise<string>
  render(take: string, timeMs: number): string | Promise<string>
}

const origin = 'http://game.local'
const profiles = {
  touch: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  pointer: { viewport: { width: 320, height: 568 } },
  film: { viewport: { width: 1080, height: 1920 } },
} as const

export async function routeDist(page: Page, projectDirectory = process.cwd()) {
  const dist = resolve(projectDirectory, 'dist')
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    // WebKit also intercepts browser-created object URLs such as scorecard PNGs.
    if (url.protocol === 'blob:' && url.origin === origin) return route.continue()
    const file = resolve(dist, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname))
    if (
      url.origin !== origin ||
      !file.startsWith(dist + sep) ||
      !statSync(file, { throwIfNoEntry: false })?.isFile()
    ) {
      return route.fulfill({ status: 404, body: 'Missing build asset' })
    }
    return route.fulfill({ path: file })
  })
  return origin
}

export function runStory<T>(
  mode: 'critique' | 'film',
  view: keyof typeof profiles,
  work: (page: Page, assertHealthy: () => Promise<void>) => Promise<T>,
): Promise<T> {
  return Effect.runPromise(
    withBrowser(view === 'pointer' ? webkit : chromium, async (browser) => {
      const page = await browser.newPage(profiles[view])
      const errors: string[] = []
      const pending = new Set<Request>()
      page.on('request', (request) => pending.add(request))
      page.on('requestfinished', (request) => pending.delete(request))
      page.on('requestfailed', (request) => {
        pending.delete(request)
        errors.push('Request failed ' + request.url())
      })
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
      })
      try {
        const base = await routeDist(page)
        // Older standalone projects keep their original query key and browser hook.
        const manifest = existsSync('package.json') ? JSON.parse(readFileSync('package.json', 'utf8')) : {}
        const key = !manifest.naiveit && manifest.wgl?.project === 'story' ? 'wgl' : 'naiveit'
        await page.goto(base + '/?' + key + '=' + mode)
        await page.waitForFunction(
          () => {
            const hooks = window as unknown as { naiveitStory?: Story; wglStory?: Story }
            if (hooks.wglStory && !hooks.naiveitStory) hooks.naiveitStory = hooks.wglStory
            return Boolean(hooks.naiveitStory)
          },
          null,
          { timeout: 10000 },
        )
        await page.evaluate(() => document.fonts.ready.then(() => undefined))
      } catch (error) {
        throw Error(['The built page did not expose window.naiveitStory for ' + mode, ...errors].join('\n'), {
          cause: error,
        })
      }
      async function assertHealthy() {
        // Let the last sample reach the next browser task, then finish requests it started.
        await page.evaluate(
          () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done, 0))),
        )
        const responses = await Promise.all([...pending].map((request) => request.response()))
        for (const response of responses) {
          if (response && response.status() >= 400) {
            const detail = response.status() + ' ' + response.url()
            if (!errors.includes(detail)) errors.push(detail)
          }
        }
        if (errors.length) throw Error(errors.join('\n'))
      }
      await assertHealthy()
      // Once the project has mounted, story tools sample time explicitly.
      const result = await work(page, assertHealthy)
      await assertHealthy()
      return result
    }),
  )
}
