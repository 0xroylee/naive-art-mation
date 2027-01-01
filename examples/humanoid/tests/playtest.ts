import { strict as assert } from 'node:assert'
import type { Page } from 'playwright'

type Scenario = {
  page: Page
  input: 'touch' | 'pointer'
  shot(label: string): Promise<Buffer>
}

export default async function ({ page, input, shot }: Scenario) {
  const stage = page.locator('#scene')
  const button = page.locator('#present')
  const press = () => (input === 'touch' ? button.tap() : button.click())
  const phase = (name: string) => page.locator(`#scene[data-phase=${name}]`).waitFor()

  assert.deepEqual(
    page.viewportSize(),
    input === 'touch' ? { width: 390, height: 844 } : { width: 320, height: 568 },
  )
  await phase('idle')
  await page.clock.runFor(32)
  assert((await stage.locator('canvas').boundingBox())?.height)
  const idle = await shot('counter')

  await press()
  await phase('playing')
  await page.clock.runFor(300)
  await shot('glance')
  await page.clock.runFor(1600)
  await phase('complete')
  assert.equal(await page.getByRole('status').textContent(), 'Approved. He keeps the stamp.')
  const approved = await shot('stamp')
  assert(!idle.equals(approved))

  await press()
  await phase('idle')
  assert.equal(await page.getByRole('status').textContent(), 'The inspector is waiting.')
  assert.equal(await button.textContent(), 'Present the stamp')
}
