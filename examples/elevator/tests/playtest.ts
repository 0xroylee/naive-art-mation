import { strict as assert } from 'node:assert'
import type { Page } from 'playwright'

export default async function replay({
  page,
  input,
  shot,
}: {
  page: Page
  input: 'touch' | 'pointer'
  shot: (name: string) => Promise<unknown>
}) {
  const root = page.locator('#story')
  const press = async (name: string) => {
    const control = page.locator(name === 'pause' ? '#pause' : '[data-action="' + name + '"]')
    if (input === 'touch') await control.tap()
    else await control.click()
  }
  const phase = async (name: string) => assert.equal(await root.getAttribute('data-phase'), name)
  await page.locator('[data-phase=idle]').waitFor()
  await shot('title')
  await press('start')
  await page.clock.fastForward(1500)
  await shot('entrance')
  await press('pause')
  await page.clock.fastForward(15000)
  await phase('paused')
  await press('pause')
  await page.clock.fastForward(6100)
  await shot('sniff')
  await page.clock.fastForward(4500)
  await phase('choice')
  await shot('warning')
  await press('hide')
  await page.clock.fastForward(4300)
  await shot('feint')
  await page.clock.fastForward(4900)
  await phase('choice')
  await press('share')
  await page.clock.fastForward(3600)
  await shot('handoff')
  await page.clock.fastForward(8500)
  await shot('arrival')
  await page.clock.fastForward(3000)
  await phase('ending')
  assert.equal(await root.getAttribute('data-ending'), 'treat')
  await shot('treat')
  for (const [first, ending, lang] of [
    ['sleep', 'nap', '1'],
    ['hide', 'sneeze', '0'],
  ]) {
    await page.selectOption('#language', lang)
    await press('retry')
    await press('skip')
    await press(first)
    await page.clock.fastForward(2200)
    await shot(first)
    await press('skip')
    await press('wait')
    await page.clock.fastForward(5800)
    await shot(ending + '-reaction')
    await press('skip')
    await phase('ending')
    assert.equal(await root.getAttribute('data-ending'), ending)
    await shot(ending)
  }

  await page.goto(new URL('?lineup', page.url()).href)
  await page.locator('[data-phase=lineup]').waitFor()
  assert.equal(await page.locator('canvas').getAttribute('width'), '1920')
  assert.equal(await page.locator('header').isVisible(), false)
  await page.setViewportSize({ width: 960, height: 540 })
  await shot('lineup')
}
