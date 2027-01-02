import { strict as assert } from 'node:assert'
import type { Page } from 'playwright'
import type { ChartNote } from '../src/music/songpack'
import { initial } from '../src/pace'

declare global {
  interface Window {
    busTest: { note(index: number): ChartNote; seek(ms: number, paint?: boolean): void }
    ride: { riders: number; longest: number; grade?: string; streak: number; phase: string; distance: number }
  }
}

export default async function replay({
  page,
  input,
  shot,
}: {
  page: Page
  input: 'touch' | 'pointer'
  shot: (label: string) => Promise<unknown>
}) {
  // Let the first worker finish before navigating to the controlled clock.
  page.setDefaultTimeout(45000)
  await page.locator('[data-phase=start]').waitFor()
  await page.route('**/models/**/*.glb', (r) => r.abort())
  // WebKit sends blob URLs through the CLI static-file route unless exempted.
  await page.route('blob:**', (route) => route.continue())
  await page.goto(new URL('?naiveit=playtest', page.url()).href)
  await page.locator('[data-phase=start]').waitFor()
  // Software WebGL can spend seconds painting a frame. Exercise every
  // input and only rasterize the frames that the scenario inspects.
  const seek = (ms: number, paint = true) =>
    page.evaluate(({ time, show }) => window.busTest.seek(time, show), { time: ms, show: paint })
  const state = () => page.evaluate(() => window.ride)
  await shot('start')
  await page.locator('#start').click()
  for (let i = 0; i < 78; i++) {
    const note = await page.evaluate((index) => window.busTest.note(index), i)
    if (note.chain && note.chain.step > 1) continue
    const inspect = i === 0 || i === 5 || i === 30 || i >= 74
    await seek(note.ms, false)
    if (note.chain) {
      const key = note.lane === 'left' ? 'f' : 'j'
      await page.keyboard.down(key)
      for (let j = 1; j < note.chain.length; j++) {
        const next = await page.evaluate((index) => window.busTest.note(index), i + j)
        await seek(next.ms + 1, inspect && j === note.chain.length - 1)
      }
      await page.keyboard.up(key)
    } else {
      const box = (await page.locator('#' + note.lane).boundingBox())!
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2
      if (input === 'touch') await page.touchscreen.tap(x, y)
      else await page.mouse.click(x, y)
      await seek(note.ms + 61, inspect)
    }
    if (!inspect) continue
    const result = await state()
    assert.equal(result.grade, 'excellent', 'grade at note ' + i)
    assert.equal(result.streak, i + (note.chain?.length ?? 1))
    if (i === 30) await shot('crowd')
  }
  assert.equal((await state()).riders, initial + 78)
  await seek(180000)
  assert.equal((await state()).phase, 'result')
  assert.equal((await state()).longest, 78)
  await shot('result')
  const card = page.locator('#saveCard[href]')
  await page.clock.runFor(17)
  await card.waitFor({ state: 'attached' })
  const previous = await card.getAttribute('href')
  await page.locator('#restart').click()
  assert.equal(await card.count(), 0, 'restart must clear the last round’s scorecard')
  assert.equal((await state()).riders, initial)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seek(20000)
  assert.equal((await state()).riders, 0)
  // The single still result frame must produce a fresh, decodable PNG.
  await page.clock.runFor(17)
  await card.waitFor({ state: 'attached' })
  assert.notEqual(await card.getAttribute('href'), previous)
  await card.evaluate(async (link) => {
    const image = new Image()
    image.src = (link as HTMLAnchorElement).href
    await image.decode()
  })
}
