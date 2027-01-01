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
  const press = () =>
    cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    })
  const release = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await press()
  await page.waitForSelector('[data-state=lost]', { timeout: 10000 })
  await release()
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
  await press()
  await page.waitForSelector('[data-cue=warning]')
  await release()
  await page.waitForSelector('[data-cue=watch]')
  assert.equal(await page.getAttribute('#game', 'data-state'), 'playing')
  return { score, languages: languages.size, card: '1080x1920', survived: true }
}
