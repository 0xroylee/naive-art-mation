import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser = await chromium.launch()
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 320, height: 650 } : { width: 1400, height: 1600 },
      offline: true,
      hasTouch: mobile,
      isMobile: mobile,
    })
    const issues = []
    page.on('pageerror', (error) => issues.push(error.message))
    const url = new URL('./Jaipur-Express.html', import.meta.url).href
    page.on('request', (r) => {
      if (r.url() !== url && !/^(blob|data):/.test(r.url())) issues.push(r.url())
    })
    await page.goto(url)
    await page.waitForSelector('output', { state: 'detached', timeout: 15000 }).catch(async (e) => {
      throw Error((await page.locator('output').textContent()) + issues + e)
    })
    assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth))
    const press = (selector) => page.locator(selector)[mobile ? 'tap' : 'click']()
    const snapshot = () => page.locator('canvas').evaluate((canvas) => canvas.toDataURL())
    const download = async (selector) => {
      const [d] = await Promise.all([page.waitForEvent('download'), press(selector)])
      return fs.readFileSync(await d.path())
    }
    const views = new Set()
    for (const view of ['hero', 'side', 'rear', 'front']) {
      await press('[data-view="' + view + '"]')
      const png = await snapshot()
      views.add(png)
      if (!mobile && ['hero', 'front'].includes(view)) {
        const image = await download('#png')
        assert(image.equals(Buffer.from(png.split(',')[1], 'base64')))
        fs.writeFileSync('Jaipur-' + (view === 'hero' ? 'overview' : 'front') + '.png', image)
      }
    }
    assert.equal(views.size, 4)
    if (mobile) await page.screenshot({ path: 'mobile.png' })
    const front = await snapshot()
    await press('#riders')
    assert(!views.has(await snapshot()))
    const glb = await download('#save')
    assert.equal(glb.toString('ascii', 0, 4), 'glTF')
    assert.equal(glb.readUInt32LE(8), glb.length)
    const model = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
    assert.equal(model.nodes.filter((n) => /^Traveller[1-6]$/.test(n.name)).length, 6)
    assert(model.images.length && model.images.every((i) => i.bufferView !== undefined))
    const triangles = model.meshes
      .flatMap((m) => m.primitives)
      .reduce((n, p) => n + model.accessors[p.indices].count / 3, 0)
    assert.equal(triangles, 174882)
    if (!mobile) fs.writeFileSync('Jaipur-Express.glb', glb)
    else assert((await download('#png')).length > 10000)
    await press('#riders')
    assert((await snapshot()) === front)
    if (mobile) {
      const session = await page.context().newCDPSession(page)
      for (const [type, x] of [
        ['touchStart', 80],
        ['touchMove', 160],
        ['touchMove', 220],
        ['touchEnd', null],
      ]) {
        await session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 270 }] : [] })
      }
    } else {
      await page.mouse.move(140, 300)
      await page.mouse.down()
      await page.mouse.move(245, 360, { steps: 5 })
      await page.mouse.up()
    }
    assert(!views.has(await snapshot()))
    assert.deepEqual(issues, [])
    console.log({ mobile, triangles, bytes: glb.length })
    await page.close()
  }
} finally {
  await browser.close()
}
