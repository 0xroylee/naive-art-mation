import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const base = server.resolvedUrls.local[0]
try {
  for (const [engine, width] of [
    [chromium, 1360],
    [webkit, 320],
  ]) {
    const browser = await engine.launch(engine === chromium ? { args: ['--enable-unsafe-swiftshader'] } : {})
    try {
      const page = await browser.newPage({
        viewport: { width, height: width > 500 ? 850 : 640 },
        reducedMotion: 'reduce',
      })
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.url())
      })
      if (engine === chromium) await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
      await page.goto(base)
      await page
        .locator('fieldset:enabled, #stage-error:not([hidden])')
        .first()
        .waitFor({ state: 'attached', timeout: 15000 })
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      const live = await page.locator('fieldset').isVisible()
      if (engine === chromium) assert(live)
      if (live) {
        const pose = () => page.locator('canvas').evaluate((canvas) => canvas.toDataURL())
        const rest = await pose()
        for (const action of ['bow', 'walk', 'offer', 'performance', 'reset']) {
          await page.locator('[data-action=' + action + ']').click()
          assert(
            (await page.locator('#script code').textContent()).startsWith(
              action === 'reset' ? 'function release' : 'function cues',
            ),
          )
          assert.equal((await pose()) === rest, action === 'reset', action)
        }
        await page.locator('#whiskers').click()
        await page.waitForFunction(() => document.querySelector('#tosses').textContent === '001', null, {
          timeout: 3500,
        })
        assert(await page.locator('h1.disobeyed').isVisible())
        await page.locator('[data-action=reset]').click()
        assert.equal(await page.locator('#tosses').textContent(), '000')
        const courier = page.locator('.puppet').nth(1)
        const box = await courier.boundingBox()
        const x = box.x + box.width / 2,
          y = box.y + box.height * 0.38
        const record = page.locator('#record button')
        await record.waitFor({ timeout: 4000 })
        await record.click()
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(x, y - box.height * 0.54, { steps: 4 })
        await page.waitForFunction(() => document.querySelectorAll('.puppet')[1].dataset.state === 'held')
        await page.waitForFunction(
          (top) => document.querySelectorAll('.puppet')[1].getBoundingClientRect().top < top,
          box.y - 12,
        )
        assert((await page.locator('#script code').textContent()).startsWith('function suspend'))
        await page.mouse.up()
        assert((await page.locator('#script code').textContent()).startsWith('function release'))
        await page.waitForFunction(() => document.querySelectorAll('.puppet')[1].dataset.state !== 'held')
        await page.waitForTimeout(500)
        await record.click()
        const video = page.locator('dialog video')
        await video.waitFor()
        await page.waitForFunction(() => document.querySelector('dialog video').readyState >= 2, null, {
          timeout: 6000,
        })
        assert.deepEqual(await video.evaluate((v) => [v.videoWidth, v.videoHeight]), [1080, 720])
        await page.keyboard.press('Escape')
        await page.locator('[data-action=reset]').click()
        assert.equal((await pose()) === rest, true)
      }
      for (const id of ['setup', 'character']) {
        await page.locator('[aria-controls=' + id + ']').click()
        assert(await page.locator('#' + id).isVisible())
        if (engine === chromium) {
          await page.locator('#copy-prompt').click()
          await page.waitForFunction(() =>
            document.querySelector('#copy-prompt').textContent.includes('Copied'),
          )
          assert.equal(
            await page.evaluate(() => navigator.clipboard.readText()),
            (await page.locator('#' + id).textContent()).trim(),
          )
        }
      }
      assert.equal(await page.locator('#brand-kit, a[href="#brand-kit"]').count(), 0)
      for (const [i, name] of ['suspend', 'release', 'collide', 'advance', 'cues'].entries()) {
        const choice = page.locator('#moves button').nth(i)
        await choice.click()
        assert.equal(await choice.getAttribute('aria-pressed'), 'true')
        const source = await page.locator('#script code').textContent()
        assert(source.startsWith('function ' + name + '(') && source.endsWith('\n}'))
        if (engine === chromium) {
          await page.locator('#copy-code').click()
          await page.waitForFunction(() =>
            document.querySelector('#copy-code').textContent.includes('Copied'),
          )
          assert.equal(await page.evaluate(() => navigator.clipboard.readText()), source)
        }
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.route('**/models/ken.glb', (route) => route.abort())
      await page.goto(base)
      await page.locator('#stage-error').waitFor({ timeout: 8000 })
      assert(await page.locator('#cast').evaluate((img) => img.naturalWidth > 0 && !img.hidden))
      assert.deepEqual(errors, [])
      console.log(engine.name(), width, live ? 'live and fallback' : 'fallback only', 'passed')
    } finally {
      await browser.close()
    }
  }
} finally {
  await server.close()
}
