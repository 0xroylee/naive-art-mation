import { strict as assert } from 'node:assert'
import type { PlaytestContext } from './playtest.ts'

export async function chompScenario({ page, shot }: PlaytestContext, browser: string) {
  const game = page.locator('#game')
  const state = async () => game.evaluate((e) => ({ ...e.dataset }))
  const phase = async (expected: string) =>
    assert.equal((await state()).phase, expected, browser + ' expected ' + expected)
  const tap = async (id: string) => page.locator('#' + id).tap()
  await page.locator('#game[data-loaded]').waitFor()
  assert.equal((await state()).loaded, 'true', (await page.locator('#error').textContent()) ?? 'Load failed')
  await page.clock.runFor(50)
  await phase('ready')
  await shot('ready')
  await tap('start')
  await phase('playing')
  await tap('pause')
  await page.clock.fastForward(3000)
  await phase('paused')
  await tap('resume')
  // See one complete dodge, then stop steering and let the next strike land.
  async function until(matches: (game: Awaited<ReturnType<typeof state>>) => boolean, step = 40) {
    let current = await state()
    for (let ms = 0; ms < 5000 && current.phase === 'playing' && !matches(current); ms += step) {
      await page.clock.fastForward(step)
      current = await state()
    }
    return current
  }
  const lock = (await until((g) => !!g.target, 100)).target
  assert.equal(lock, '0.5')
  await page.touchscreen.tap(350, 590)
  const dodged = await until((g) => g.target !== lock || Number(g.x) > 0.8)
  assert.equal(dodged.target, lock)
  assert(Number(dodged.x) > 0.8)
  await shot('locked')
  const miss = await until((g) => g.target !== lock || g.score !== '0')
  assert.equal(miss.score, '1')
  assert.equal(miss.target, '')
  await shot('miss')
  await page.clock.fastForward(180)
  await shot('recoil')
  const caught = await until((g) => g.phase === 'lost' || g.score !== '1', 150)
  assert.equal(caught.phase, 'lost')
  assert.equal(caught.score, '1')
  await shot('lost')
  await tap('retry')
  await phase('playing')
  assert.equal((await state()).score, '0')
  assert.equal((await state()).x, '0.5')
  await shot('reset')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.clock.runFor(50)
  const bounds = await game.boundingBox()
  assert(bounds && bounds.width > 0 && bounds.width <= 320 && bounds.height <= 568)
  const steer = async (left: boolean) =>
    page.touchscreen.tap(bounds.x + bounds.width * (left ? 0.1 : 0.9), bounds.y + bounds.height * 0.7)
  await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.7)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width * 0.1, bounds.y + bounds.height * 0.7)
  await page.mouse.up()
  await page.clock.fastForward(150)
  assert(Number((await state()).x) < 0.4, 'No response to drag')
  await steer(false)
  await page.clock.fastForward(330)
  assert(Number((await state()).x) > 0.6, 'No response to touch')
  let captured = false
  for (let i = 0; i < 180; i++) {
    const { target, phase: current } = await state()
    if (current !== 'playing') break
    if (target) {
      if (!captured) {
        await shot('warning')
        captured = true
      }
      await steer(Number(target) >= 0.5)
    }
    await page.clock.fastForward(150)
  }
  assert(captured, 'No attack warning')
  await phase('won')
  await shot('won')
  await tap('retry')
  await phase('playing')
  const reset = await state()
  assert.equal(reset.score, '0')
  assert.equal(reset.target, '')
  assert.equal(reset.x, '0.5')
  return { lost: true, won: true, retry: true }
}
