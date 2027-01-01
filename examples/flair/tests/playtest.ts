import { strict as assert } from 'node:assert'
import type { Page } from 'playwright'

type Scenario = { page: Page; input: 'touch' | 'pointer'; shot: (label: string) => Promise<unknown> }
export default async function ({ page, input, shot }: Scenario) {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const touch = input === 'touch'
  assert.deepEqual(page.viewportSize(), touch ? { width: 390, height: 844 } : { width: 320, height: 568 })
  const button = page.locator('#action')
  async function press(label: string) {
    assert.equal(await button.textContent(), label)
    if (touch) await button.tap()
    else await button.click()
  }
  const phase = (name: string) => page.locator('body[data-state="' + name + '"]').waitFor()
  await phase('ready')
  await page.evaluate(() => {
    location.hash = '#invalid'
  })
  await page.locator('#notice').waitFor()
  await page.evaluate(() => {
    location.hash = '#v1.emerald.cherry.normal'
  })
  await page.locator('#notice').waitFor({ state: 'hidden' })
  await shot('setup')
  await press('Start')
  await page.clock.fastForward(850)
  await shot('pour')
  await press('Serve')
  assert(await button.isDisabled())
  await page.clock.fastForward(2600)
  await shot('spill')
  await page.clock.fastForward(1000)
  await phase('mishap')
  await shot('mishap')
  await press('Replay')
  await page.clock.fastForward(1920)
  await shot('wind')
  await page.clock.fastForward(430)
  await phase('cue')
  await shot('tell')
  await press('Serve')
  await page.clock.fastForward(645)
  await shot('pass')
  await page.clock.fastForward(380)
  await shot('catch')
  await page.clock.fastForward(1300)
  await phase('serve')
  await shot('serve')
  assert(
    await page.evaluate(() => {
      const story = (
        window as unknown as { naivemationStory: { render: (take: string, t: number) => string } }
      ).naivemationStory
      const spill = story.render('mishap', 3890)
      const pour = story.render('serve', 850)
      return spill !== pour && spill === story.render('mishap', 3890) && pour === story.render('serve', 850)
    }),
  )
  await page.locator('#remix').click()
  await page.locator('#close').click()
  await phase('serve')
  await page.locator('#remix').click()
  await page.locator('#vest').selectOption('burgundy')
  await page.locator('#garnish').selectOption('olive')
  await page.locator('#cue').selectOption('late')
  await shot('editor')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => new Promise(() => {}) } })
  })
  const manual = page.locator('#manual')
  await page.locator('#copy-link').click()
  await page.clock.fastForward(3000)
  const hash = '#v1.burgundy.olive.late'
  assert.equal(await manual.inputValue(), page.url().split('#')[0] + hash)
  await page.locator('#copy-recipe').click()
  await page.clock.fastForward(3000)
  assert.deepEqual(JSON.parse(await manual.inputValue()), {
    v: 1,
    vest: 'burgundy',
    garnish: 'olive',
    cue: 'late',
  })
  await page.locator('#apply').click()
  assert.equal(new URL(page.url()).hash, hash)
  await page.clock.fastForward(2300)
  await phase('playing')
  await press('Serve')
  await page.clock.fastForward(2400)
  await phase('mishap')
  await shot('monocle')
  const size = () => page.locator('canvas').evaluate((c) => [c.width, c.height])
  const viewport = await size()
  const download = page.waitForEvent('download')
  await page.locator('#save').click()
  const still = await download
  assert.equal(still.suggestedFilename(), 'the-flair-booth.png')
  const png = Buffer.from(await Bun.file(await still.path()).arrayBuffer())
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920])
  assert.deepEqual(await size(), viewport)
  await press('Replay')
  await page.clock.fastForward(2400)
  await phase('cue')
  await shot('late')
  await press('Serve')
  await page.clock.fastForward(2300)
  await phase('serve')
  await shot('olive')
  assert.deepEqual(errors, [])
}
