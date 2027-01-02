// Run from site with the toolkit's Playwright and Sharp installed in the parent.
import { execFileSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { createServer } from 'vite'

const font = (name, weight) =>
  `url(/node_modules/@fontsource/${name}/files/${name}-latin-${weight}-normal.woff2)`

const server = await createServer({ server: { host: '127.0.0.1', port: 0, open: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
  page.on('pageerror', (e) => console.error(e))
  await page.route('**/print.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><meta charset="utf-8">
  <style>
  @font-face {font-family:Display;src:${font('darumadrop-one', 400)}}
  @font-face {font-family:Hand;src:${font('gochi-hand', 400)}}
  body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#fff6e0;color:#1e2b4f}
  header{position:absolute;left:30px;top:0;bottom:0;width:390px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
  header img{width:170px;transform:rotate(-4deg)}
  h1{margin:26px 0 20px;font:400 108px/1 Display}
  h1 span{color:#e8432a}
  p{margin:0;font:400 38px/1.15 Hand;width:330px;text-wrap:balance}
  section{position:absolute;right:36px;top:73px;padding:16px;border:5px solid #1e2b4f;border-radius:22px 36px 20px 32px/32px 20px 36px 22px;background:#e8432a radial-gradient(circle,#ffc62e 4px,transparent 4.6px) 0 0/23px 23px;box-shadow:9px 11px 0 #1e2b4f}
  .art{position:relative;width:690px;aspect-ratio:3/2;margin:5px}
  .scenery{position:absolute;inset:-5px;border:5px solid #1e2b4f;border-radius:12px 18px 11px 16px/16px 11px 18px 12px;overflow:hidden}
  .scenery svg,canvas{display:block;width:100%;height:100%}
  canvas{position:absolute;inset:0}
  </style>
  <header><img src="/logo.svg" alt=""><h1>Naive<span>it</span></h1><p><i>naive it</i> (verb): to carve it, paint it bright, and throw it across the room.</p></header>
  <section><div class="art"><div class="scenery"></div><canvas width="1500" height="1000"></canvas></div></section>`,
    }),
  )
  await page.goto(new URL('print.html', server.resolvedUrls.local[0]).href)
  await page.evaluate(async () => {
    const { mountScenery } = await import('/scenery.ts')
    const { lookAt, times } = await import('/light.ts')
    const { mountFlock } = await import('/flock.ts')
    const look = lookAt(times.noon, false)
    mountScenery(document.querySelector('.scenery')).paint(look)
    const flock = await mountFlock(document.querySelector('canvas'))
    flock.light(look)
    await document.fonts.ready
    await Promise.all([...document.images].map((image) => image.decode()))
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  await page.screenshot({ path: 'public/banner.png' })
  const png = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')
    canvas.style.cssText = 'width:1200px;height:800px'
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return canvas.toDataURL()
  })
  await sharp(Buffer.from(png.split(',')[1], 'base64'))
    .webp({ quality: 92 })
    .toFile('public/flock.webp')
} finally {
  await browser.close()
  await server.close()
}
// Zip adds to an existing archive, so start from nothing.
rmSync('public/brand-kit.zip', { force: true })
execFileSync('zip', [
  '-q',
  '-j',
  'public/brand-kit.zip',
  'public/logo.svg',
  'public/banner.png',
  'public/palette.css',
  'BRAND.md',
  '../LICENSE',
])
console.log('Naiveit brand files written')
