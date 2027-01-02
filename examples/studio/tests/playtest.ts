import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import type { Page } from 'playwright'

export default async function test({
  page,
  input,
  shot,
  artifact,
}: {
  page: Page
  input: 'touch' | 'pointer'
  shot: (name: string) => Promise<unknown>
  artifact: (name: string, data: Uint8Array) => void
}) {
  const press = async (name: string) => {
    const button = page.getByRole('button', { name, exact: true })
    if (input === 'touch') await button.tap()
    else await button.click()
  }
  await page.locator('#play:enabled').waitFor()
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (await page.locator('#bodyScale').count()) {
    assert.equal(await page.locator('#ground').count(), 0, 'Ground has no effect on a terrier')
    assert.equal(await page.locator('.modular:visible, #open-workshop:visible').count(), 0)
    const canvas = page.locator('canvas')
    const rest = await canvas.screenshot()
    await shot('rest')
    for (const name of ['Walk', 'Sit', 'Beg', 'Sniff']) {
      await press(name)
      await page.locator('#time').fill('250')
      assert(!(await canvas.screenshot()).equals(rest), name + ' must change the pose')
      await shot(name.toLowerCase())
    }
    await press('Cast')
    await page.locator('#headScale').fill('80')
    await page.locator('#bodyScale').fill('120')
    await page.locator('#legScale').fill('90')
    await page.selectOption('#finish', 'natural')
    const [download] = await Promise.all([page.waitForEvent('download'), press('Save recipe')])
    const saved = JSON.parse(await readFile((await download.path())!, 'utf8'))
    assert.equal('build' in saved, false)
    assert.equal(await page.locator('#build:visible').count(), 0)
    assert.equal(saved.defaultActor, 'quadruped')
    assert.deepEqual(
      [saved.headScale, saved.bodyScale, saved.legScale, saved.finish],
      [0.8, 1.2, 0.9, 'natural'],
    )
    assert(await page.locator('aside').evaluate((panel) => panel.scrollWidth <= panel.clientWidth))
    return
  }
  const pageUrl = new URL(page.url())
  await press('Workshop ↗')
  await page.locator('#chapters').waitFor()
  await press('Dress')
  // A fractional canvas edge can include a row of the scrolling tool panel.
  const assembly = async () => {
    const box = (await page.locator('canvas').boundingBox())!
    return page.screenshot({
      clip: {
        x: Math.ceil(box.x) + 1,
        y: Math.ceil(box.y) + 1,
        width: Math.floor(box.width) - 3,
        height: Math.floor(box.height) - 3,
      },
    })
  }
  const assembled = await assembly()
  await page.selectOption('#piece', 'crown')
  await press('Show part')
  assert.match(await page.locator('pre').innerText(), /crown = .*loft/)
  assert(!assembled.equals(await assembly()), 'Exploded crown must be visible')
  await press('Skeleton')
  await press('Dress')
  assert(assembled.equals(await assembly()), 'Rewinding must restore the painted assembly')
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await press('Pose rig')
  const pose = () =>
    page
      .locator('#rig-overlay circle')
      .evaluateAll((joints) =>
        joints.map((joint) => ['cx', 'cy'].map((axis) => Math.round(Number(joint.getAttribute(axis))))),
      )
  const rest = await pose()
  const target = page.locator('[data-target="handL"]')
  const code = page.locator('#rig-source')
  const original = await code.innerText()
  for (let i = 0; i < 8; i++) await target.press('ArrowUp')
  assert.notEqual(await code.innerText(), original, 'The SDK example must follow the moved target')
  assert.notDeepEqual(await pose(), rest, 'Reaching must move the arm joints')
  await page.locator('#rig-weight').press('Home')
  assert.deepEqual(await pose(), rest, 'Zero IK weight should recover the authored pose')
  await press('Reset rig')
  assert.equal(await code.innerText(), original)
  await press('Build')
  assert(assembled.equals(await assembly()), 'Leaving the rig must restore Dress')
  await page.goto(pageUrl.origin + '/?actor=biped')
  await page.locator('#play:enabled').waitFor()
  assert.equal(await page.locator('#carve').count(), 1)
  const build = page.locator('#build')
  const initialBuild = await build.inputValue()
  await build.press('Home')
  const originalBody = await assembly()
  await build.press('End')
  assert.equal(await build.inputValue(), '100')
  assert(!originalBody.equals(await assembly()), 'Build changes the silhouette')
  await page.selectOption('#finish', 'natural')
  await press('Reset')
  assert.equal(await build.inputValue(), initialBuild)
  await build.press('End')
  await press('Workshop ↗')
  await page.locator('#chapters').waitFor()
  await press('Dress')
  await shot('workshop-from-stout')
  await page.goto(pageUrl.origin + '/?actor=biped')
  await page.locator('#play:enabled').waitFor()
  await build.press('End')
  await press('Carve')
  await page.locator('#download-glb:enabled').waitFor({ timeout: 15000 })
  const cap = await page.locator('canvas').screenshot()
  // The editable cap source may already contain a previous high-end export.
  const crown = (await page.inputValue('#crown')) === '135' ? 'Home' : 'End'
  await page.locator('#brim').press('End')
  await page.locator('#crown').press(crown)
  await page.locator('#download-glb:enabled').waitFor()
  assert.ok(!(await page.locator('canvas').screenshot()).equals(cap), 'Crown height changes the silhouette')
  await shot('cap')
  await press('Bow')
  await shot('cap-bow')
  for (const [button, extension] of [
    ['Download GLB', 'glb'],
    ['Save Sculta', 'sculta'],
  ]) {
    const [download] = await Promise.all([page.waitForEvent('download'), press(button)])
    const bytes = await readFile((await download.path())!)
    if (extension === 'glb') assert.equal(bytes.subarray(0, 4).toString(), 'glTF')
    else assert.ok(bytes.toString().includes('def crownScale() = ' + (crown === 'Home' ? '0.85' : '1.35')))
  }
  await press('Cast')
  await press('Offer')
  await page.locator('#armScale').press('Home')
  await page.locator('#legScale').press('End')
  await build.fill('60')
  await page.locator('#satchel').uncheck()
  await page.locator('#parcel').check()
  await shot('courier-offer')
  const [saved] = await Promise.all([page.waitForEvent('download'), press('Save recipe')])
  const settings = JSON.parse(await readFile((await saved.path())!, 'utf8'))
  assert.equal(settings.build, 0.6)
  assert.equal(settings.armScale, 0.9)
  assert.equal(settings.legScale, 1.1)
  assert.equal(settings.satchel, false)
  assert.equal(settings.parcel, true)
  await press('Skeleton')
  await page.locator('#joints').check()
  await shot('courier-bones')
  await press('Acting')
  await page.selectOption('#action', 'rest')
  await press('Bow')
  assert.equal(await page.locator('#action').inputValue(), 'performance')
  assert.equal(await page.locator('#time').inputValue(), '3220')
  assert.equal(
    new URL((await page.getByRole('link').getAttribute('href'))!, page.url()).searchParams.get('action'),
    'performance',
  )
  await page.selectOption('#action', 'walk')
  await press('Play')
  await page.clock.fastForward(650)
  await press('Pause')
  await Promise.all([page.waitForURL((url) => url.searchParams.has('watch')), page.getByRole('link').click()])
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await build.inputValue(), '60')
  assert.equal(await page.locator('#armScale').inputValue(), '90')
  assert.equal(await page.locator('#legScale').inputValue(), '110')
  assert.equal(await page.locator('#action').inputValue(), 'walk')
  assert.equal(await page.locator('#satchel').isChecked(), false)
  await page.goto(pageUrl.origin + '/?actor=attendant')
  await page.locator('#play:enabled').waitFor()
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  for (const id of ['cap', 'satchel', 'parcel']) {
    assert.equal(await page.locator('#' + id).isChecked(), false)
  }
  await shot('attendant')
  let previous = await page.locator('canvas').screenshot()
  for (const [slot, initial, replacement] of [
    ['head', 'attendant-face', 'courier-face'],
    ['hair', 'swept-back', 'side-part'],
    ['outfit', 'station-uniform', 'courier-coat'],
  ]) {
    assert.equal(await page.locator('#' + slot).inputValue(), initial)
    await page.selectOption('#' + slot, replacement)
    const current = await page.locator('canvas').screenshot()
    assert(!previous.equals(current), slot + ' changes the actor')
    previous = current
  }
  assert.equal(await page.locator('#headScale').inputValue(), '104')
  assert.equal(await page.locator('#legScale').inputValue(), '108')
  const [mixedRecipe] = await Promise.all([page.waitForEvent('download'), press('Save recipe')])
  const mix = JSON.parse(await readFile((await mixedRecipe.path())!, 'utf8'))
  assert.equal(mix.id, 'attendant')
  assert.equal(mix.head, 'courier-face')
  assert.equal(mix.hair, 'side-part')
  assert.equal(mix.outfit, 'courier-coat')
  await Promise.all([page.waitForURL((url) => url.searchParams.has('watch')), page.getByRole('link').click()])
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('#actor').inputValue(), 'attendant')
  for (const slot of ['head', 'hair', 'outfit']) {
    assert.equal(await page.locator('#' + slot).inputValue(), mix[slot])
  }
  await page.goto(pageUrl.origin + '/?actor=attendant')
  await page.locator('#play:enabled').waitFor()
  await build.press('End')
  await page.selectOption('#head', 'bartender-face')
  await page.locator('#armScale').press('Home')
  await page.locator('#legScale').press('End')
  await press('Acting')
  for (const [action, contact, result] of [
    ['toss', 'Catch', 'Present'],
    ['mishap', 'Fumble', 'Crooked'],
  ]) {
    await page.selectOption('#action', action)
    assert.equal(await page.locator('#time').getAttribute('max'), '3600')
    await press('Play')
    await page.clock.fastForward(650)
    await press('Pause')
    await press(contact)
    const held = await page.locator('canvas').screenshot()
    await shot(action + '-contact')
    await press(result)
    await shot(action + '-result')
    await page.locator('#time').press('ArrowLeft')
    await press(contact)
    assert.equal(await page.locator('#action').inputValue(), action)
    assert(held.equals(await page.locator('canvas').screenshot()), action + ' seeks back to contact')
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await press('Reset')
  assert.equal(await page.locator('#time').getAttribute('max'), '6000')
  assert.equal(await page.locator('#head').inputValue(), 'attendant-face')
  await page.goto(pageUrl.origin + '/?actor=ken')
  await page.locator('#play:enabled').waitFor()
  assert.equal(await build.isVisible(), false)
  await shot('rest')
  await press('Glance')
  await shot('glance')
  await press('Skeleton')
  await page.locator('#joints').check()
  await press('Recovery')
  await shot('bones')
  await page.locator('#joints').uncheck()
  await press('Light')
  for (const light of ['noon', 'sunset', 'moonlight', 'interior', 'theatre', 'lantern', 'morning']) {
    await page.selectOption('#preset', light)
    assert.equal(
      await page.locator('#bearing').isVisible(),
      !['interior', 'theatre', 'lantern'].includes(light),
    )
    await shot(light)
  }
  await page.selectOption('#ground', 'meadow')
  await shot('meadow')
  await page.selectOption('#ground', 'boards')
  for (const [key, value] of [
    ['Home', '-30'],
    ['End', '30'],
  ] as const) {
    await page.locator('#bearing').press(key)
    const link = await page.locator('#watch').getAttribute('href')
    assert.equal(new URLSearchParams(link).get('bearing'), value)
    await shot('bearing' + value)
  }
  await press('Camera')
  await page.selectOption('#shot', 'full')
  await press('Cast')
  await page.locator('#headScale').press('End')
  await page.locator('#shoulderScale').press('Home')
  const [download] = await Promise.all([page.waitForEvent('download'), press('Save still')])
  const png = await readFile((await download.path())!)
  assert.equal(png.readUInt32BE(16), 1080)
  assert.equal(png.readUInt32BE(20), 1920)
  artifact('portrait', png)
  await press('Rest')
  await press('Play')
  await page.clock.fastForward(3901)
  assert.equal(await page.locator('#moment').textContent(), 'Sneeze')
  await page.clock.fastForward(2250)
  assert.equal(await page.locator('#play').textContent(), 'Replay')
  await Promise.all([page.waitForURL((url) => url.searchParams.has('watch')), page.getByRole('link').click()])
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('#headScale').inputValue(), '110')
  assert.equal(await page.locator('#shot').inputValue(), 'full')
  await page.clock.fastForward(5600)
  await shot('watch')
}
