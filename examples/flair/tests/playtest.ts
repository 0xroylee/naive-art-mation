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
  assert.deepEqual(errors, [])
}
