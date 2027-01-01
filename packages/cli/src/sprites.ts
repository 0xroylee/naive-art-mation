import { chromium } from 'playwright'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Effect } from 'effect'
import { withBrowser } from './browser.ts'

// An isolated browser origin with only our renderer, Three.js modules and the selected GLB.
export async function turntable(bytes: Buffer, frames: number, size: number) {
  const build = dirname(fileURLToPath(import.meta.resolve('three')))
  return Effect.runPromise(
    withBrowser(chromium, async (browser) => {
      const page = await browser.newPage()
      await page.route('**/*', (route) => {
        const { origin, pathname } = new URL(route.request().url())
        if (origin !== 'http://naivemation.local') return route.abort()
        if (pathname === '/')
          return route.fulfill({
            contentType: 'text/html',
            body: '<script type="importmap">{"imports":{"three":"/build/three.module.js","three/addons/":"/addons/"}}</script>',
          })
        if (pathname === '/player.glb')
          return route.fulfill({ body: bytes, contentType: 'model/gltf-binary' })
        if (pathname === '/render.js')
          return route.fulfill({
            path: join(import.meta.dir, 'turntable.js'),
            contentType: 'text/javascript',
          })
        if (!/^\/(build|addons)\/[\w./-]+\.js$/.test(pathname)) return route.abort()
        return route.fulfill({
          path: pathname.startsWith('/build/')
            ? join(build, pathname.slice(7))
            : join(build, '../examples/jsm', pathname.slice(8)),
          contentType: 'text/javascript',
        })
      })
      await page.goto('http://naivemation.local/')
      const png = await page.evaluate(
        async (params) => {
          const module = '/render.js'
          return (await import(module)).render(params.frames, params.size)
        },
        { frames, size },
      )
      if (!png.startsWith('data:image/png;base64,')) throw Error('Unable to render sprite sheet')
      return Buffer.from(png.split(',')[1], 'base64')
    }),
  )
}
