import { strict as assert } from 'node:assert'
import type { Page } from 'playwright'

export default async function ({ page, shot }: { page: Page; shot: (label: string) => Promise<unknown> }) {
  await page.waitForFunction(() => 'naiveitStory' in window, undefined, { polling: 100 })
  const result = await page.evaluate(() => {
    const story = (window as unknown as { naiveitStory: { render: (id: string, ms: number) => string } })
      .naiveitStory
    const at = (t: number) => story.render('shake', t)
    const start = at(0),
      right = at(1520),
      left = at(4250)
    return {
      changes: right !== left && right !== start,
      repeat: right === at(1520),
      loop: start === at(6000),
    }
  })
  assert.deepEqual(result, { changes: true, repeat: true, loop: true })
  await page.evaluate(() =>
    (window as unknown as { naiveitStory: { inspect: (beat: string) => void } }).naiveitStory.inspect('left'),
  )
  await shot('shake')
}
