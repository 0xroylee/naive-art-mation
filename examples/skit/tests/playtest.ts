import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import type { Page } from 'playwright'

type Scenario = {
  page: Page
  input: 'touch' | 'pointer'
  shot(label: string): Promise<unknown>
  artifact(label: string, png: Uint8Array): unknown
}

export default async function ({ page, input, shot, artifact }: Scenario) {
  const stage = page.locator('#skit')
  const button = page.locator('#play')
  const press = () => (input === 'touch' ? button.tap() : button.click())
  const phase = (name: string) => stage.locator('xpath=self::*[@data-phase="' + name + '"]').waitFor()

  assert.deepEqual(
    page.viewportSize(),
    input === 'touch' ? { width: 390, height: 844 } : { width: 320, height: 568 },
  )
  // Exercise a fixed pair even when the author changes the starter defaults.
  await page.evaluate(() => {
    location.hash = '#v1.vermilion.normal'
  })
  await phase('idle')
  await page.clock.runFor(32)
  await press()
  await phase('playing')
  await page.clock.runFor(240)
  await press()
  assert.ok(await button.isDisabled())
  await page.clock.runFor(700)
  await phase('spill')
  assert.equal(await page.getByRole('status').textContent(), 'He’ll wear that all day.')
  await shot('spill')
  const save = page.getByRole('button', { name: 'Save still' })
  async function still() {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      input === 'touch' ? save.tap() : save.click(),
    ])
    const file = await download.path()
    assert(file)
    const png = await readFile(file)
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    assert.equal(png.readUInt32BE(16), 1080)
    assert.equal(png.readUInt32BE(20), 1920)
    return png
  }
  const png = await still()
  const remix = page.locator('#remix')
  const editor = page.locator('#editor')
  await remix.click()
  await page.selectOption('#tie', 'indigo')
  await page.keyboard.press('Escape')
  await editor.waitFor({ state: 'hidden' })
  assert.deepEqual(await still(), png)
  await artifact('poster', png)

  await press()
  await phase('playing')
  assert.equal(await save.isVisible(), false)
  // A pasted challenge cannot change a round that has already started.
  await page.evaluate(() => {
    location.hash = '#v1.indigo.late'
  })
  await page.clock.runFor(1300)
  await shot('tell')
  await page.clock.runFor(450)
  await press()
  await page.clock.runFor(700)
  await phase('handoff')
  assert.equal(await page.getByRole('status').textContent(), 'He takes his cup without a word.')
  await shot('handoff')

  await artifact('clean', await still())
  await remix.focus()
  await page.keyboard.press('Enter')
  await editor.waitFor()
  assert.equal(await page.inputValue('#tie'), 'vermilion')
  await page.selectOption('#tie', 'indigo')
  await page.selectOption('#cue', 'late')
  await shot('remix')
  await page.locator('#apply').click()
  await phase('playing')
  assert.equal(new URL(page.url()).hash, '#v1.indigo.late')
  await page.clock.runFor(1750)
  await press()
  await page.clock.runFor(700)
  await phase('spill')
  const indigo = await still()
  assert.notDeepEqual(indigo, png)
  await artifact('late', indigo)
  await press()
  await page.clock.runFor(2000)
  await press()
  await page.clock.runFor(700)
  await phase('handoff')
  await shot('retry')
}
