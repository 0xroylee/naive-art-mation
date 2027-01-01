import { strict as assert } from 'node:assert'
import type { Page } from 'playwright'

type Scenario = {
  page: Page
  input: 'touch' | 'pointer'
  shot(label: string): Promise<unknown>
}

export default async function ({ page, input, shot }: Scenario) {
  const show = page.locator('#show')
  const play = page.getByRole('button')
  const status = page.getByRole('status')
  const press = () => (input === 'touch' ? play.tap() : play.click())
  const phase = (name: string) => show.locator('xpath=self::*[@data-phase="' + name + '"]').waitFor()

  assert.deepEqual(
    page.viewportSize(),
    input === 'touch' ? { width: 390, height: 844 } : { width: 320, height: 568 },
  )
  const beat = (name: string) => show.locator('xpath=self::*[@data-beat="' + name + '"]').waitFor()
  const soundtrack = page.locator('#soundtrack')
  await page.clock.resume()
  await phase('idle')
  assert.equal(await play.textContent(), 'Start show')
  await press()
  await phase('playing')
  assert.equal(await play.isEnabled(), false)
  await beat('handoff')
  const handoffTime = await soundtrack.evaluate((element: HTMLAudioElement) => element.currentTime)
  assert(handoffTime >= 2.25 && handoffTime < 4.125, 'The handoff must follow media time')
  assert.equal(await status.textContent(), 'The star changes hands.')
  await shot('handoff')
  await beat('raise')
  await shot('raise')
  await phase('complete')
  assert.equal(await play.textContent(), 'Replay')

  await press()
  await phase('playing')
  assert.equal(await show.getAttribute('data-beat'), 'waiting')
  await beat('handoff')
  await phase('complete')
}
