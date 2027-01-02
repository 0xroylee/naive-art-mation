import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'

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

async function sheepPoint(page, key = 'pip') {
  return page.locator('canvas').evaluate((canvas, name) => {
    const [x, y] = canvas.dataset[name].split(',').map(Number)
    const box = canvas.getBoundingClientRect()
    return { x: box.left + x * box.width, y: box.top + y * box.height }
  }, key)
}

async function liftPip(page) {
  await page.locator('canvas').scrollIntoViewIfNeeded()
  const { x, y } = await sheepPoint(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y - 120, { steps: 6 })
}

async function checkWave(browser) {
  const page = await browser.newPage({ reducedMotion: 'no-preference' })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  // Hold a single airborne frame while Playwright reads the position and presses it.
  await page.clock.install({ time: new Date('2027-01-02T12:00:00Z') })
  await page.clock.pauseAt(new Date('2027-01-02T12:00:10Z'))
  await page.goto(base)
  const canvas = page.locator('canvas')
  const hint = page.locator('#play-hint')
  const poke = page.getByRole('button', { name: 'Poke the flock' })
  await poke.waitFor()
  await poke.press('Enter')
  assert.equal(await canvas.getAttribute('data-flock'), 'jumping', 'keyboard poke did not start a wave')
  const pokeCaption = 'They jumped. Press and hold one to pick it up.'
  assert.equal(await hint.textContent(), pokeCaption)
  // Start the frame clock, then skip straight to the end of the wave.
  await page.clock.fastForward(32)
  await page.clock.fastForward(1800)
  assert.equal(await canvas.getAttribute('data-flock'), 'awake')
  const history = await canvas.evaluateHandle((source) => {
    const states = { sheep: [], flock: [], landings: [] }
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        const key = record.attributeName.slice(5)
        states[key].push(source.dataset[key])
        if (key === 'sheep' && source.dataset.sheep === 'walking') {
          states.landings.push(Number(source.dataset.sheepAt.split(',')[1]))
        }
      }
    })
    observer.observe(source, { attributeFilter: ['data-sheep', 'data-flock'] })
    return states
  })
  // Pause on touchdown before the walk home. A flat drag plane lets the
  // sheep rise, but pulling down then leaves it stuck in its original row.
  await canvas.scrollIntoViewIfNeeded()
  const box = await canvas.boundingBox()
  const home = await sheepPoint(page)
  const homeY = (home.y - box.y) / box.height
  for (const dy of [0.36, -0.3]) {
    await page.mouse.move(home.x, home.y)
    await page.mouse.down()
    await page.clock.fastForward(160)
    await page.clock.fastForward(180)
    await page.mouse.move(home.x, home.y + box.height * dy)
    await page.clock.fastForward(800)
    if (dy > 0) {
      const held = await sheepPoint(page, 'sheepAt')
      assert.ok(held.y > home.y + box.height * 0.12, 'Dragging down did not bring Pip to the front')
    }
    await page.mouse.up()
    await page.clock.fastForward(330)
    const landingY = await history.evaluate(({ landings }) => landings.at(-1))
    if (dy > 0) assert.ok(landingY > homeY + 0.12, 'Pip snapped back to the original row at release')
    else assert.ok(landingY < homeY, `Upward drag landed at y=${landingY}, expected above Pip at y=${homeY}`)
    await page.clock.fastForward(5500)
    assert.equal(await canvas.getAttribute('data-sheep'), 'home')
    await history.evaluate(({ sheep }) => sheep.splice(0))
  }

  await liftPip(page)
  await page.clock.fastForward(180)
  assert.equal(await canvas.getAttribute('data-sheep'), 'held')
  assert.equal(await hint.textContent(), 'Got one. Still asleep.')
  await page.mouse.up()
  await page.clock.fastForward(64)
  assert.equal(await canvas.getAttribute('data-sheep'), 'flying')
  assert.equal(await hint.textContent(), 'It flies. Still asleep.')
  const at = await sheepPoint(page, 'sheepAt')
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  assert.equal(await canvas.getAttribute('data-sheep'), 'held')
  assert.equal(await hint.textContent(), 'Caught it. Still asleep.')
  // Drop Pip on the right and tap a foreground sheep on the left during the walk.
  await page.mouse.move(box.x + 0.75 * box.width, box.y + 0.22 * box.height)
  await page.clock.fastForward(350)
  await page.mouse.up()
  await page.clock.fastForward(1000)
  assert.equal(await hint.textContent(), 'Walking back. Still asleep.')
  await page.mouse.click(box.x + 0.24 * box.width, box.y + 0.818 * box.height)
  assert.equal(await canvas.getAttribute('data-sheep'), 'walking')
  assert.equal(await canvas.getAttribute('data-flock'), 'jumping')
  assert.equal(await hint.textContent(), pokeCaption)
  await page.clock.resume()
  await page.waitForFunction(({ sheep }) => sheep.at(-1) === 'home', history, { timeout: 15000 })
  assert.deepEqual(await history.evaluate(({ sheep }) => sheep), [
    'held',
    'flying',
    'held',
    'flying',
    'walking',
    'home',
  ])
  assert.equal(await canvas.getAttribute('data-sheep'), 'home')
  assert.equal(await canvas.getAttribute('data-sheep-at'), null)
  assert.equal(await hint.textContent(), 'Sixty-seven staff. All asleep on the job.')

  await page.locator('canvas[data-flock=awake]').waitFor()
  await history.evaluate(({ flock }) => flock.splice(0))
  const pip = await sheepPoint(page)
  await page.mouse.click(pip.x, pip.y)
  await page.waitForFunction(({ flock }) => flock.includes('jumping') && flock.at(-1) === 'awake', history, {
    timeout: 30000,
  })
  assert.equal(await hint.textContent(), pokeCaption)
  await page.locator('[data-time=moon]').click()
  await page.locator('canvas[data-flock=asleep]').waitFor({ timeout: 10000 })
  await page.mouse.click(pip.x, pip.y)
  assert.equal(await canvas.getAttribute('data-flock'), 'asleep')
  assert.deepEqual(errors, [])
  await page.close()
}

// A browser that refuses the Clipboard API (in-app browsers, plain http) still copies the prompt.
async function checkRefusedClipboard(browser) {
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto(base)
  const label = page.locator('#copy-prompt span')
  await page.locator('[aria-controls=setup]').click()
  await page.locator('#copy-prompt').click()
  await page.waitForFunction(() => document.querySelector('#copy-prompt span').textContent === 'Copied!')
  await context.grantPermissions(['clipboard-read'])
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    (await page.locator('#setup').textContent()).trim(),
  )
  // When the copy command fails too, the button says how to copy the selected text.
  await page.evaluate(() => {
    document.execCommand = () => false
  })
  await page.locator('[aria-controls=hat]').click()
  await page.locator('#copy-prompt').click()
  await page.waitForFunction(() =>
    document.querySelector('#copy-prompt span').textContent.startsWith('Press'),
  )
  assert.equal(
    await page.evaluate(() => String(getSelection()).trim()),
    (await page.locator('#hat').textContent()).trim(),
  )
  assert.match(await label.textContent(), /^Press (⌘C|Ctrl\+C)$/)
  await context.close()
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
      const media = []
      page.on('request', (request) => {
        if (/\.(jpg|mp4)$/.test(request.url())) media.push(request.url())
      })
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.url())
      })
      if (engine === chromium) await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
      await page.goto(base)
      const canvas = page.locator('canvas')
      await page.locator('canvas[data-flock=awake]').waitFor({ timeout: 15000 })
      assert.deepEqual(media, [], 'offscreen examples compete with the flock on first load')
      assert(await page.locator('#cast').isHidden())
      assert(await page.locator('.poke').isHidden())
      assert.equal(await page.locator('.scene.live').count(), 0)
      await liftPip(page)
      assert.equal(await canvas.getAttribute('data-sheep'), 'home')
      await page.mouse.up()
      assert.equal(await canvas.getAttribute('data-sheep'), 'home')
      assert(
        await canvas.evaluate((source) => {
          const sample = document.createElement('canvas').getContext('2d')
          sample.drawImage(source, 0, 0, 30, 20)
          return sample.getImageData(0, 0, 30, 20).data.some((value, i) => i % 4 === 3 && value > 0)
        }),
        'blank flock',
      )
      const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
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
      const pose = () => canvas.evaluate((element) => element.toDataURL())
      const rest = await pose()
      let previous = rest
      for (const time of ['morning', 'sunset', 'moon']) {
        await page.locator('[data-time=' + time + ']').click()
        const next = await pose()
        assert(next !== previous && next !== rest, time)
        previous = next
        assert.equal(await page.evaluate(() => document.body.classList.contains('night')), time === 'moon')
        assert.equal(await canvas.getAttribute('data-flock'), time === 'moon' ? 'asleep' : 'awake')
      }
      await page.locator('[data-time=noon]').click()
      assert.equal(await canvas.getAttribute('data-flock'), 'awake')
      assert.equal((await pose()) === rest, true)
      const sun = page.locator('.sun')
      const before = await sun.getAttribute('aria-valuenow')
      await sun.focus()
      await page.keyboard.press('ArrowRight')
      assert.notEqual(await sun.getAttribute('aria-valuenow'), before)
      await page.locator('[data-time=noon]').click()

      async function prompts() {
        for (const id of ['terminal', 'setup', 'character', 'hat']) {
          await page.locator('[aria-controls=' + id + ']').click()
          assert(await page.locator('#' + id).isVisible())
          await copies('#copy-prompt', (await page.locator('#' + id).textContent()).trim())
        }
      }
      await page.locator('.hero a[href="#make"]').click()
      await page.waitForFunction(() => {
        const title = document.querySelector('#make-title').getBoundingClientRect()
        return title.top >= 0 && title.bottom <= innerHeight
      })
      await prompts()
      assert.equal(await page.locator('#brand-kit, a[href="#brand-kit"]').count(), 0)
      assert(await fits())
      await page.locator('nav a[href="#examples"]').focus()
      await page.keyboard.press('Enter')
      for (const [id, source, zip] of [
        ['meadow', 'meadow/src/hop.js', 'meadow.zip'],
        ['bartender', 'flair/src/shake.ts', 'shake.zip'],
      ]) {
        const example = page.locator('#' + id)
        const film = example.locator('video')
        await film.scrollIntoViewIfNeeded()
        await example.locator('video[poster]').waitFor()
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
      await page.route('**/models/flock.glb', (route) => route.abort())
      await page.goto(base)
      await page.locator('#stage-error').waitFor({ timeout: 8000 })
      assert(await page.locator('#cast').evaluate((img) => img.naturalWidth > 0 && !img.hidden))
      assert(await page.locator('.scenery svg').isVisible())
      assert(await page.locator('#make').isVisible())
      assert(await canvas.isHidden())
      assert(await page.locator('.poke').isHidden())
      assert(await page.locator('#play-hint').isHidden())
      await prompts()
      assert(await fits())
      assert.deepEqual(errors, [])
      await checkKit(browser, width)
      if (engine === chromium) await checkWave(browser)
      if (engine === chromium) await checkRefusedClipboard(browser)
      console.log(engine.name(), width, 'live and fallback', 'passed')
    } finally {
      await browser.close()
    }
  }
} finally {
  await server.close()
}
