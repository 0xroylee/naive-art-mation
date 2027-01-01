import assert from 'node:assert/strict'
import type { Page } from 'playwright'

export const contrast = {
  eyes: ['watch'],
  warning: 'warning',
  shadow: '#shadow',
  region: [0.25, 0.61, 0.5, 0.11] as const,
}

export async function play(page: Page) {
  const hold = page.locator('#hold:enabled')
  await hold.waitFor()
  assert.match(await page.innerText('#target'), /16/)
  const hint = page.locator('#hint')
  const languages = new Set<string>()
  for (let i = 0; i < 3; i++) {
    languages.add(await hint.innerText())
    await page.tap('#language')
  }
  assert.equal(languages.size, 3, 'Expected three translated hints')
  await page.tap('#audio')
  assert.equal(await page.getAttribute('#audio', 'aria-pressed'), 'false')
  await page.tap('#audio')
  const box = await hold.boundingBox()
  assert(box)
  const cdp = await page.context().newCDPSession(page)
  // CDP may acknowledge a touch before Chromium delivers the pointer event.
  // Keep game time paused until the real handler has observed the input.
  async function touch(type: 'touchStart' | 'touchEnd') {
    const down = type === 'touchStart'
    const event = await hold.evaluateHandle(
      (element, name) => {
        const receipt = { delivered: false }
        element.addEventListener(
          name,
          () => {
            receipt.delivered = true
          },
          { once: true },
        )
        return receipt
      },
      down ? 'pointerdown' : 'pointerup',
    )
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: down ? [{ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }] : [],
    })
    await page.waitForFunction((receipt) => receipt.delivered, event, { timeout: 3000 })
    await event.dispose()
  }
  await page.clock.runFor(32)
  await touch('touchStart')
  await page.clock.fastForward(3000)
  assert.equal(await page.getAttribute('#game', 'data-state'), 'lost')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const score = Number(await page.innerText('#score'))
  assert(score > 0 && score < 100)
  const card = page.waitForEvent('download', { timeout: 6000 })
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.tap('#share')
  assert.equal(new URL(await page.innerText('#link')).search, '?beat=' + score)
  const file = await (await card).path()
  assert(file)
  const png = Buffer.from(await Bun.file(file).arrayBuffer())
  assert.equal(png.readUInt32BE(16), 1080)
  assert.equal(png.readUInt32BE(20), 1920)
  await page.tap('#retry')
  await hold.waitFor()
  await touch('touchStart')
  await page.clock.fastForward(2350)
  assert.equal(await page.getAttribute('#game', 'data-cue'), 'warning')
  await touch('touchEnd')
  await page.clock.fastForward(800)
  assert.equal(await page.getAttribute('#game', 'data-cue'), 'watch')
  assert.equal(await page.getAttribute('#game', 'data-state'), 'playing')
  return { score, languages: languages.size, card: '1080x1920', survived: true }
}
