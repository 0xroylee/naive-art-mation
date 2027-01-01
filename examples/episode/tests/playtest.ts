import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import type { Locator, Page } from 'playwright'
import messages from '../src/strings.json'

type Scenario = {
  page: Page
  input: 'touch' | 'pointer'
  shot(label: string): Promise<unknown>
  artifact(label: string, bytes: Uint8Array): unknown
}

const sceneNames = ['ferry', 'bridge', 'house']
const key = 'last-lantern.checkpoint'

export default async function ({ page, input, shot, artifact }: Scenario) {
  const game = page.locator('#episode')
  const status = page.getByRole('status')
  const language = page.getByRole('combobox')
  const album = page.locator('#album')
  const press = (button: Locator) => (input === 'touch' ? button.tap() : button.click())

  async function phase(name: string, scene: string) {
    await page.locator(`#episode[data-phase="${name}"][data-scene="${scene}"]`).waitFor()
    await page.clock.runFor(810)
  }

  async function verifyFont(lang: 'zh-Hant' | 'ja', glyph: string) {
    assert.equal(await page.locator('html').getAttribute('lang'), lang)
    const family = lang === 'ja' ? 'Lantern JA' : 'Lantern TC'
    const loaded = await page.evaluate(
      async ({ family: faceName, glyph: sample }) => {
        const faces = await document.fonts.load(`500 16px "${faceName}"`, sample)
        return faces.some((face) => face.status === 'loaded')
      },
      { family, glyph },
    )
    assert(loaded, `${family} subset did not load`)
  }

  assert.deepEqual(
    page.viewportSize(),
    input === 'touch' ? { width: 390, height: 844 } : { width: 320, height: 568 },
  )
  await phase('choice', 'ferry')
  await shot('ferry')
  const canvas = await page.locator('canvas').elementHandle()
  assert(canvas)

  await language.selectOption('zh-Hant')
  await verifyFont('zh-Hant', '燈')
  assert.equal(await status.textContent(), messages['zh-Hant'].scenes[0].setup)
  await press(page.getByRole('button', { name: messages['zh-Hant'].scenes[0].choices[1] }))
  await phase('result', 'ferry')
  assert.equal(await game.getAttribute('data-outcome'), 'mishap')
  assert.equal(await canvas.evaluate((element) => element === document.querySelector('canvas')), true)
  await shot('ferry-mishap')
  await page.reload()
  await phase('result', 'ferry')
  await verifyFont('zh-Hant', '燈')
  assert.equal(await status.textContent(), messages['zh-Hant'].scenes[0].results[1])
  const checkpoint = await page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? 'null'), key)
  assert.deepEqual(checkpoint, { version: 1, choices: [1], phase: 'result' })

  await press(page.getByRole('button', { name: messages['zh-Hant'].continue }))
  await phase('choice', 'bridge')
  await page.reload()
  await phase('choice', 'bridge')
  const postReloadCanvas = await page.locator('canvas').elementHandle()
  assert(postReloadCanvas)
  await language.selectOption('ja')
  await verifyFont('ja', '風')
  assert.equal(await status.textContent(), messages.ja.scenes[1].setup)
  await press(page.getByRole('button', { name: messages.ja.scenes[1].choices[0] }))
  await phase('result', 'bridge')
  await shot('bridge-mishap-ja')
  await press(page.getByRole('button', { name: messages.ja.continue }))
  await phase('choice', 'house')
  await language.selectOption('en')
  assert.equal(await status.textContent(), messages.en.scenes[2].setup)
  await press(page.getByRole('button', { name: messages.en.scenes[2].choices[0] }))
  await phase('result', 'house')
  assert.equal(await game.getAttribute('data-outcome'), 'mishap')
  await shot('house-mishap')
  await press(page.getByRole('button', { name: messages.en.album }))
  await phase('album', 'house')
  assert.equal(
    await postReloadCanvas.evaluate((element) => element === document.querySelector('canvas')),
    true,
  )
  assert.equal(await album.locator('article').count(), 3)
  const images = await album.locator('img').evaluateAll((items) =>
    Promise.all(
      items.map(async (img) => {
        const picture = img as HTMLImageElement
        await picture.decode()
        return { src: picture.src, width: picture.naturalWidth, height: picture.naturalHeight }
      }),
    ),
  )
  assert.equal(new Set(images.map(({ src }) => src)).size, 3)
  assert(
    images.every(
      ({ src, width, height }) => src.startsWith('data:image/png;base64,') && width === 360 && height === 360,
    ),
  )
  await shot('album')

  await page.reload()
  await phase('album', 'house')
  assert.deepEqual(
    await album.locator('img').evaluateAll((items) => items.map((item) => (item as HTMLImageElement).src)),
    images.map(({ src }) => src),
  )
  for (const scene of sceneNames) {
    const card = album.locator(`[data-scene="${scene}"]`)
    const [download] = await Promise.all([page.waitForEvent('download'), press(card.getByRole('button'))])
    assert.equal(download.suggestedFilename(), `last-lantern-${scene}.png`)
    const path = await download.path()
    assert(path)
    const png = await readFile(path)
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    assert.equal(png.readUInt32BE(16), 1080)
    assert.equal(png.readUInt32BE(20), 1920)
    artifact(scene + '-still', png)
  }

  await press(page.getByRole('button', { name: messages.en.restart }))
  for (const [i, scene] of sceneNames.entries()) {
    await phase('choice', scene)
    await press(page.getByRole('button', { name: messages.en.scenes[i].choices[i === 0 ? 0 : 1] }))
    await phase('result', scene)
    assert.equal(await game.getAttribute('data-outcome'), 'safe')
    await press(page.getByRole('button', { name: i === 2 ? messages.en.album : messages.en.continue }))
  }
  await phase('album', 'house')
  assert.equal(await album.locator('article').count(), 0)
  assert.equal(await status.textContent(), messages.en.empty)

  await page.evaluate(
    (name) => localStorage.setItem(name, JSON.stringify({ version: 2, choices: [1], phase: 'result' })),
    key,
  )
  await page.reload()
  await phase('choice', 'ferry')
}
