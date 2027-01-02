import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'

const cap = (await readFile(new URL('../examples/studio/art/cap.sculta', import.meta.url), 'utf8')).trimEnd()
const excerpts = ['cues', 'pose', 'suspend', 'advance', 'release', 'collide', 'lookAt']
const parts = [
  ...(await readFile(new URL('./kit.html', import.meta.url), 'utf8')).matchAll(
    /<!-- COMPONENT: ([\w-]+) -->/g,
  ),
].map((match) => match[1])

// The kit page: every part shows, and its switches work.
async function checkKit(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width > 500 ? 850 : 640 },
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('requestfailed', (request) => errors.push(request.url()))
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url())
  })
  await page.goto(new URL('kit.html', base).href)
  await page.locator('[data-kit-swatches=paint] li').first().waitFor()
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  assert(await fits(), 'kit')
  assert(parts.length >= 24, 'kit parts')
  for (const id of parts) assert(await page.locator('section#' + id).isVisible(), 'kit ' + id)
  const night = () => page.evaluate(() => document.body.classList.contains('night'))
  await page.getByRole('button', { name: 'Night', exact: true }).click()
  assert(await night())
  assert(await fits(), 'kit at night')
  await page.getByRole('button', { name: 'Day', exact: true }).click()
  assert(!(await night()))
  const sky = () => page.locator('#painting .scenery .sky').getAttribute('fill')
  const before = await sky()
  await page.locator('#painting [data-time=sunset]').click()
  assert.notEqual(await sky(), before)
  await page.locator('#button summary').click()
  await page.waitForFunction(() => document.querySelector('#button details code').textContent.includes('btn'))
  assert(await fits(), 'kit with markup open')
  assert.deepEqual(errors, [])
  await page.close()
}
const panels = {
  animate: '#panel-animate',
  dress: '#panel-dress',
  move: '#panel-move',
  throw: '#panel-throw',
  light: '#panel-light',
  make: '#make',
}
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const base = server.resolvedUrls.local[0]
try {
  for (const [engine, width] of [
    [chromium, 1360],
    [webkit, 320],
  ]) {
    const browser = await engine.launch(engine === chromium ? { args: ['--enable-unsafe-swiftshader'] } : {})
    try {
      const page = await browser.newPage({
        viewport: { width, height: width > 500 ? 850 : 640 },
        reducedMotion: 'reduce',
      })
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.url())
      })
      if (engine === chromium) await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
      await page.goto(base)
      await page
        .locator('fieldset:enabled, #stage-error:not([hidden])')
        .first()
        .waitFor({ state: 'attached', timeout: 15000 })
      const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
      const verb = (name) => page.locator('[data-verb=' + name + ']').click()
      const code = () => page.locator('#script code').textContent()
      const copies = async (button, expected) => {
        if (engine !== chromium) return
        await page.locator(button).click()
        await page.waitForFunction(
          (selector) => document.querySelector(selector).textContent.includes('Copied'),
          button,
        )
        assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected)
      }
      assert(await fits())
      assert.equal(
        await page.title(),
        'Naiveit · naive it (verb): to carve it, paint it bright, and throw it across the room.',
      )
      assert.equal(await page.getByRole('link', { name: 'Naiveit', exact: true }).count(), 1)
      for (const [name, panel] of Object.entries(panels)) {
        await verb(name)
        for (const other of Object.values(panels))
          assert.equal(await page.locator(other).isVisible(), other === panel, name + ' ' + other)
        assert.equal(await page.locator('[data-verb][aria-pressed=true]').getAttribute('data-verb'), name)
        assert(await fits(), name)
      }
      await verb('animate')
      const live = await page.locator('fieldset').isVisible()
      if (engine === chromium) assert(live)
      if (live) {
        const pose = () => page.locator('canvas').evaluate((canvas) => canvas.toDataURL())
        const rest = await pose()
        const reset = async () => {
          await verb('animate')
          await page.locator('[data-action=reset]').click()
        }
        for (const action of ['bow', 'walk', 'offer', 'performance', 'reset']) {
          await page.locator('[data-action=' + action + ']').click()
          assert((await code()).startsWith(action === 'reset' ? 'function release' : 'function cues'))
          assert.equal((await pose()) === rest, action === 'reset', action)
        }

        await verb('throw')
        await page.locator('#toss').click()
        await page.waitForFunction(() => document.querySelector('#tosses').textContent === '001', null, {
          timeout: 3500,
        })
        assert.equal(await page.locator('.sign.disobeyed').count(), 1)
        await reset()
        assert.equal(await page.locator('#tosses').textContent(), '000')
        assert.equal(await page.locator('.sign.disobeyed').count(), 0)

        // A thrown boss is down in under a second. One press, or one key, must catch him.
        const boss = page.locator('.puppet').nth(2)
        const catches = () => page.locator('#catches').textContent()
        const toss = () => page.locator('#toss').evaluate((button) => button.click())
        // The top of his flight, where a hand would meet him.
        const apex = async () => {
          const handle = await page.waitForFunction(
            () => {
              const puppet = document.querySelectorAll('.puppet')[2]
              if (puppet.dataset.state !== 'flying') return null
              const box = puppet.getBoundingClientRect()
              const rising = !(box.top >= window.lastTop)
              window.lastTop = box.top
              if (rising) return null
              delete window.lastTop
              return { x: box.x + box.width / 2, y: box.y + box.height * 0.55 }
            },
            null,
            { polling: 'raf', timeout: 3500 },
          )
          return handle.jsonValue()
        }
        // A catch needs the whole flight on screen, and the other buttons scroll the page.
        const ready = async () => {
          await verb('throw')
          await page.locator('.scene').evaluate((scene) => scene.scrollIntoView({ block: 'center' }))
        }
        await ready()
        // The toss is scripted, so a first one shows where he will be. Park the pointer there, and
        // only the press has to arrive while he is still up.
        await toss()
        const midair = await apex()
        await reset()
        await ready()
        await page.mouse.move(midair.x, midair.y)
        await toss()
        await apex()
        await page.mouse.down()
        assert.equal(await catches(), '001')
        assert.equal(await page.locator('#play-hint').textContent(), 'A safe pair of hands.')
        await page.mouse.up()
        await reset()
        assert.equal(await catches(), '000')

        await ready()
        await toss()
        await apex()
        // The toss button picking him out of the air is not a catch.
        await toss()
        assert.equal(await catches(), '000')
        await apex()
        await boss.press('Enter')
        assert.equal(await catches(), '001')
        await reset()
        assert.equal(await catches(), '000')

        const courier = page.locator('.puppet').nth(1)
        await courier.scrollIntoViewIfNeeded()
        const box = await courier.boundingBox()
        const x = box.x + box.width / 2,
          y = box.y + box.height * 0.38
        const record = page.locator('#record button')
        await record.waitFor({ timeout: 4000 })
        await record.evaluate((button) => button.click())
        await page.locator('#record button[data-active]').waitFor()
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(x, y - box.height * 0.54, { steps: 4 })
        await page.waitForFunction(() => document.querySelectorAll('.puppet')[1].dataset.state === 'held')
        await page.waitForFunction(
          (top) => document.querySelectorAll('.puppet')[1].getBoundingClientRect().top < top,
          box.y - 12,
        )
        assert((await code()).startsWith('function suspend'))
        await page.mouse.up()
        assert((await code()).startsWith('function release'))
        await page.waitForFunction(() => document.querySelectorAll('.puppet')[1].dataset.state !== 'held')
        await page.waitForTimeout(500)
        if (engine === chromium) {
          await ready()
          await toss()
          await apex()
          await boss.press('Enter')
          assert.equal(await catches(), '001')
          await page.waitForTimeout(300)
        }
        await record.click()
        const video = page.locator('dialog video')
        await video.waitFor()
        await page.waitForFunction(() => document.querySelector('dialog video').readyState >= 2, null, {
          timeout: 6000,
        })
        assert.deepEqual(await video.evaluate((v) => [v.videoWidth, v.videoHeight]), [1080, 720])
        if (engine === chromium) {
          assert(await video.evaluate((v) => v.muted && v.controls))
          await page.waitForFunction(
            () => document.querySelector('dialog video').webkitAudioDecodedByteCount > 0,
            null,
            { timeout: 6000 },
          )
        }
        await page.keyboard.press('Escape')
        await reset()
        assert.equal((await pose()) === rest, true)

        await verb('dress')
        assert((await code()).startsWith('function pose'))
        const hat = page.getByRole('button', { name: 'Cap', exact: true })
        await hat.click()
        assert.equal(await hat.getAttribute('aria-pressed'), 'false')
        assert.notEqual(await pose(), rest)
        await hat.click()
        assert.equal((await pose()) === rest, true)
        await page.getByRole('link', { name: 'carve a new hat' }).click()
        assert(await page.locator('#hat').isVisible())

        await verb('light')
        assert((await code()).startsWith('function lookAt'))
        let previous = rest
        for (const time of ['morning', 'sunset', 'moon']) {
          await page.locator('[data-time=' + time + ']').click()
          const next = await pose()
          assert(next !== previous && next !== rest, time)
          previous = next
          assert.equal(await page.evaluate(() => document.body.classList.contains('night')), time === 'moon')
        }
        await page.locator('[data-time=noon]').click()
        assert.equal((await pose()) === rest, true)
        const sun = page.locator('.sun')
        const before = await sun.getAttribute('aria-valuenow')
        await sun.focus()
        await page.keyboard.press('ArrowRight')
        assert.notEqual(await sun.getAttribute('aria-valuenow'), before)
        await page.locator('[data-time=noon]').click()

        // The Studio lists parts the theatre does not load. Posing with one throws.
        await verb('dress')
        assert.equal(await page.locator('#wardrobe .chip', { hasText: 'Bartender' }).count(), 0)
        for (const name of ['Attendant', 'Courier']) {
          await page.getByRole('group', { name: 'who' }).getByRole('button', { name }).click()
          for (const chip of await page.locator('#wardrobe .row:not([aria-label=who]) .chip').all())
            await chip.click()
        }
        assert.deepEqual(errors, [])
      }

      // Without a stage only Make is offered, and it is already open.
      await page.locator('[data-verb=make]').click()
      for (const id of ['setup', 'character', 'hat']) {
        await page.locator('[aria-controls=' + id + ']').click()
        assert(await page.locator('#' + id).isVisible())
        await copies('#copy-prompt', (await page.locator('#' + id).textContent()).trim())
      }
      assert.equal(await page.locator('#brand-kit, a[href="#brand-kit"]').count(), 0)
      assert.equal(await page.locator('#moves button').count(), excerpts.length + 1)
      for (const [i, name] of [...excerpts, undefined].entries()) {
        const choice = page.locator('#moves button').nth(i)
        await choice.click()
        assert.equal(await choice.getAttribute('aria-pressed'), 'true')
        const source = await code()
        if (name) assert(source.startsWith('function ' + name + '(') && source.endsWith('\n}'), name)
        else assert.equal(source, cap)
        await copies('#copy-code', source)
      }
      assert(await fits())
      await page.locator('nav a[href="#examples"]').focus()
      await page.keyboard.press('Enter')
      for (const [id, source, zip] of [
        ['meadow', 'meadow/src/hop.js', 'meadow.zip'],
        ['bartender', 'flair/src/shake.ts', 'shake.zip'],
      ]) {
        const example = page.locator('#' + id)
        const film = example.locator('video')
        await film.waitFor()
        assert(await film.evaluate((v) => v.paused && v.loop && v.controls))
        const snippet = (await readFile(new URL('../examples/' + source, import.meta.url), 'utf8')).trim()
        assert.equal(await example.locator('code').textContent(), snippet)
        await copies('#' + id + ' .listing button', snippet)
        await copies('#' + id + ' .stub button', await example.locator('.ticket p').textContent())
        const [archive] = await Promise.all([
          page.waitForEvent('download'),
          example.locator('a[download]').click(),
        ])
        assert.equal(archive.suggestedFilename(), zip)
        assert.equal(await archive.failure(), null)
        // The archive lists its files by hand, so a new import can be left out.
        const files = unzipSync(await readFile(await archive.path()))
        for (const [path, bytes] of Object.entries(files)) {
          if (!/\/src\/[^/]+\.[jt]s$/.test(path)) continue
          for (const [, target] of strFromU8(bytes).matchAll(/from '(\.{1,2}\/[^']+)'/g)) {
            const file = new URL(target, 'file:///' + path).pathname.slice(1)
            assert(
              [file, file + '.ts', file + '.js'].some((name) => name in files),
              `${zip}: ${path} imports ${target}, which is not in the archive`,
            )
          }
        }
      }
      if (live) {
        const wardrobe = page.locator('#wardrobe')
        const link = wardrobe.getByRole('button', { name: 'Copy a link to this look' })
        const courier = ['Cap', 'Satchel', 'Parcel', 'Courier', 'Side part', 'Courier coat']
        const attendant = ['Attendant', 'Swept back', 'Station uniform']
        const checkDress = async (who, expected) => {
          await wardrobe.getByRole('group', { name: 'who' }).getByRole('button', { name: who }).click()
          const pressed = wardrobe.locator('.row:not([aria-label=who]) [aria-pressed=true]')
          assert.deepEqual(await pressed.allTextContents(), expected)
        }
        const openDress = async (url) => {
          await page.goto(url)
          await wardrobe.locator('.btn').waitFor({ state: 'attached' })
          await verb('dress')
        }
        const swapped = base + '?look=v1.csc7.awu0&from=smoke#make'
        await openDress(swapped)
        await checkDress('Courier', attendant)
        await checkDress('Attendant', courier)
        for (const size of [390, 342]) {
          await page.setViewportSize({ width: size, height: 640 })
          await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth, null, {
            timeout: 5000,
          })
          assert((await link.boundingBox()).height >= 44)
          assert(await fits(), 'Dress at ' + size)
        }
        await wardrobe.getByRole('button', { name: 'Cap', exact: true }).click()
        assert.equal(page.url(), swapped)
        await copies('#wardrobe .btn', base + '?look=v1.csc6.awu0&from=smoke')
        if (engine === chromium) {
          assert.equal(await page.locator('.sr-only[role=status]').textContent(), 'Link copied')
          assert.equal(page.url(), swapped)
        }

        await openDress(base + '?look=nonsense')
        await checkDress('Courier', courier)
        await checkDress('Attendant', attendant)
        await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
        await link.click()
        assert.equal(page.url(), base + '?look=v1.awu0.csc7')
        assert.equal(
          await page.locator('.sr-only[role=status]').textContent(),
          'Copy unavailable. The link is in the address bar.',
        )
        assert.deepEqual(errors, [])
        await page.setViewportSize({ width, height: width > 500 ? 850 : 640 })
      }
      if (engine === chromium) {
        await page.addInitScript(() => Reflect.deleteProperty(window, 'AudioContext'))
        await page.goto(base)
        assert(await page.evaluate(() => !window.AudioContext))
        await page.locator('#record button').click()
        const stop = page.locator('#record button[data-active]')
        await stop.waitFor()
        await page.waitForTimeout(750)
        await stop.click()
        await page.waitForFunction(() => document.querySelector('dialog video')?.readyState >= 2)
        const tracks = await page.locator('dialog video').evaluate((video) =>
          video
            .captureStream()
            .getTracks()
            .map((track) => track.kind),
        )
        assert.deepEqual(tracks, ['video'])
        await page.keyboard.press('Escape')
      }
      await page.route('**/models/ken.glb', (route) => route.abort())
      await page.goto(base)
      await page.locator('#stage-error').waitFor({ timeout: 8000 })
      assert(await page.locator('#cast').evaluate((img) => img.naturalWidth > 0 && !img.hidden))
      assert(await page.locator('.scenery svg').isVisible())
      assert(await page.locator('#make').isVisible())
      assert.equal(await page.locator('[data-verb]:disabled').count(), 5)
      assert(await fits())
      assert.deepEqual(errors, [])
      await checkKit(browser, width)
      console.log(engine.name(), width, live ? 'live and fallback' : 'fallback only', 'passed')
    } finally {
      await browser.close()
    }
  }
} finally {
  await server.close()
}
