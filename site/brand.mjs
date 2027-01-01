// Run from site with the toolkit's Playwright and Sharp installed in the parent.
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { createServer } from 'vite'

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
  @font-face {font-family:Poster;src:url(/node_modules/@fontsource/londrina-solid/files/londrina-solid-latin-400-normal.woff2)}
  @font-face {font-family:Type;src:url(/node_modules/@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff2);font-weight:700}
  body{margin:0;background:#fbf0d9;color:#193f39}
  main{position:absolute;inset:24px;border:2px solid #193f39;outline:1px solid #c78f39;outline-offset:6px;display:flex;align-items:center;padding:20px}
  header{width:445px;text-align:center;z-index:1}
  header img{width:102px}
  h1{font:400 85px/.95 Poster;text-transform:uppercase;margin:18px 0 32px}
  span{color:#ac3021;display:block;font-size:110px;text-shadow:3px 3px #fbf0d9,5px 5px #c78f39}
  p{font:700 17px Type;letter-spacing:.16em;text-transform:uppercase;margin:0}
  b{color:#c78f39;font:42px/1 serif;position:absolute}
  section{position:absolute;right:16px;width:668px;aspect-ratio:1.5}
  section img,canvas{position:absolute;width:100%;height:100%;inset:0}
  section img{mask-image:linear-gradient(to bottom,transparent,#000 1%,#000 98%,transparent),linear-gradient(to right,transparent,#000 1%,#000 99%,transparent);mask-composite:intersect}
  </style>
  <main>
    <header><img src="/logo.svg"><h1>Naive Art<span>Mation</span></h1><p>3D puppet theatre</p></header>
    <section><img src="/theatre.webp"><canvas width="1500" height="1000"></canvas></section>
    <b style="left:84px;top:85px">✦</b><b style="left:355px;top:85px">✦</b>
  </main>`,
    }),
  )
  await page.goto(new URL('print.html', server.resolvedUrls.local[0]).href)
  await page.evaluate(async () => {
    const { mountStage } = await import('/stage.ts')
    await mountStage(document.querySelector('canvas'))
    await document.fonts.ready
  })
  await page.screenshot({ path: 'public/banner.png' })
  const png = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')
    canvas.style.cssText = 'width:1536px;height:1024px'
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return canvas.toDataURL()
  })
  await sharp(Buffer.from(png.split(',')[1], 'base64'))
    .webp({ quality: 92 })
    .toFile('public/cast.webp')
} finally {
  await browser.close()
  await server.close()
}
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
