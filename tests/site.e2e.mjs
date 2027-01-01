import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, webkit } from 'playwright'
import { findVisualFindings } from '../packages/cli/src/critique.ts'
import { assembleSite } from '../scripts/site.ts'
import { temp } from './helpers.mjs'
import { reviewCast } from './cast-review.mjs'

test('failed staging leaves the last bundle intact', (t) => {
  const root = temp(t)
  const source = join(root, 'examples/skit/dist')
  cpSync('examples/skit/dist', source, { recursive: true })
  unlinkSync(join(source, 'models/cup.glb'))
  mkdirSync(join(root, 'dist'))
  const previous = join(root, 'dist/index.html')
  writeFileSync(previous, 'previous release')
  assert.throws(() => assembleSite(root), /Missing site asset: .*cup\.glb/)
  assert.equal(readFileSync(previous, 'utf8'), 'previous release')
})

const idle = () => document.querySelector('#flair')?.dataset.phase === 'idle'
const ready = () => document.querySelector('#skit')?.dataset.phase === 'idle'

async function visit(page, url, condition) {
  const deadline = Date.now() + 15000
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 })
  await page.waitForFunction(condition, null, { timeout: Math.max(1, deadline - Date.now()) })
}

async function checkClipboard(page, recipe) {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window.copied = text
        },
      },
    })
  })
  await page.click('#copy-recipe')
  assert.deepEqual(JSON.parse(await page.evaluate(() => window.copied)), recipe)
  assert.match(await page.textContent('#feedback'), /copied/i)
  await page.evaluate(() => {
    navigator.clipboard.writeText = () =>
      new Promise((resolve) => {
        window.finishCopy = resolve
      })
  })
  await page.click('#copy-link')
  assert.ok(await page.isDisabled('#copy-recipe'))
  await page.selectOption('#cue', 'early')
  await page.evaluate(() => window.finishCopy())
  await page.waitForSelector('#copy-link:enabled')
  assert.equal(await page.textContent('#feedback'), '')
  // Let a second request time out. The visible value must belong to the latest draft.
  await page.click('#copy-recipe')
  await page.waitForSelector('#manual')
  assert.deepEqual(JSON.parse(await page.inputValue('#manual')), { ...recipe, cue: 'early' })
  await page.selectOption('#cue', 'late')
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('denied'))
  })
  await page.click('#copy-link')
  await page.waitForSelector('#manual')
  return page.inputValue('#manual')
}

async function playFlair(page, base, touch) {
  const errors = []
  const record = (message) => {
    if (message.type() === 'error') errors.push(message.text())
  }
  page.on('console', record)
  const press = (locator) => (touch ? locator.tap() : locator.click())
  const button = (name) => page.getByRole('button', { name, exact: true })
  const wait = (state) => page.waitForSelector(`body[data-state="${state}"]`, { timeout: 15000 })
  await press(page.getByRole('link', { name: 'The Flair Booth' }))
  await wait('ready')
  assert.equal(page.url(), base + 'flair/')
  const challenge = base + 'flair/#v1.burgundy.olive.late'
  await visit(page, challenge, idle)
  await press(button('Start'))
  await press(button('Serve'))
  await wait('mishap')
  const saved = page.waitForEvent('download', { timeout: 15000 })
  await press(button('Save still'))
  const still = await saved
  assert.equal(still.suggestedFilename(), 'the-flair-booth.png')
  const png = readFileSync(await still.path())
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920])
  await press(button('Remix'))
  const recipe = { v: 1, vest: 'burgundy', garnish: 'olive', cue: 'late' }
  for (const field of ['vest', 'garnish', 'cue']) {
    assert.equal(await page.inputValue('#' + field), recipe[field])
  }
  const link = await checkClipboard(page, recipe)
  assert.equal(link, challenge)
  assert.ok(await page.locator('#editor').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await page.reload()
  await page.waitForFunction(idle)
  await press(button('Start'))
  await wait('cue')
  await press(button('Serve'))
  await wait('serve')
  page.off('console', record)
  assert.deepEqual(errors, [])
}

async function verifyFlairTools(page, base) {
  for (const [cue, shift] of [
    ['early', -300],
    ['normal', 0],
    ['late', 300],
  ]) {
    for (const vest of ['emerald', 'burgundy']) {
      for (const garnish of ['cherry', 'olive']) {
        const hash = '#v1.' + vest + '.' + garnish + '.' + cue
        const expectedTakes = [
          { id: 'serve', durationMs: 5100 + shift },
          { id: 'mishap', durationMs: 4950 + shift },
        ]
        await visit(page, base + '?naivemation=critique' + hash, () => !!window.naivemationStory)
        const story = await page.evaluate(() => {
          const { beats, inspect, takes } = window.naivemationStory
          return { takes, frames: beats.map((id) => [id, inspect(id)]) }
        })
        assert.deepEqual(story.takes, expectedTakes)
        assert.deepEqual(
          story.frames.map(([id]) => id),
          ['setup', 'pour', 'cap', 'tell', 'pass', 'catch', 'serve', 'spill', 'flinch', 'mishap'],
        )
        for (const [id, frame] of story.frames) {
          assert.deepEqual(findVisualFindings(frame, page.viewportSize()), [], hash + ' ' + id)
          if (id === 'serve' || id === 'mishap') {
            for (const mask of ['save', 'remix']) assert.ok(frame.masks.some((m) => m.id === mask))
          }
        }
        await visit(page, base + '?naivemation=film' + hash, () => !!window.naivemationStory)
        const film = await page.evaluate(() => {
          const { render, takes } = window.naivemationStory
          return { takes, png: render('mishap', takes[1].durationMs).startsWith('data:image/png;base64,') }
        })
        assert.deepEqual(film, { takes: expectedTakes, png: true })
      }
    }
  }
}

async function verifyTools(page, base) {
  for (const [cue, duration] of [
    ['early', 2650],
    ['normal', 2900],
    ['late', 3150],
  ]) {
    for (const tie of ['vermilion', 'indigo']) {
      const hash = '#v1.' + tie + '.' + cue
      await visit(page, base + '?naivemation=critique' + hash, () => !!window.naivemationStory)
      const frames = await page.evaluate(() =>
        ['tell', 'spill', 'handoff'].map((id) => window.naivemationStory.inspect(id)),
      )
      for (const frame of frames) assert.deepEqual(findVisualFindings(frame, page.viewportSize()), [])
      assert.ok(frames[1].masks.some((m) => m.id === 'remix'))
      await visit(page, base + '?naivemation=film' + hash, () => !!window.naivemationStory)
      const take = await page.evaluate(() => {
        const { takes, render } = window.naivemationStory
        return { takes, png: render('spill', 940).startsWith('data:image/png;base64,') }
      })
      assert.equal(take.png, true)
      assert.deepEqual(take.takes, [
        { id: 'handoff', durationMs: duration },
        { id: 'spill', durationMs: 1550 },
      ])
    }
  }
}

for (const [engine, width, height, prefix] of [
  [chromium, 390, 844, '/preview/'],
  [webkit, 320, 568, '/'],
]) {
  test('static arcade at ' + prefix + ' in ' + engine.name(), { timeout: 180000 }, async (t) => {
    let blockCompiler = false
    let compilerRequests = 0
    const server = Bun.serve({
      hostname: '127.0.0.1',
      port: 0,
      async fetch(request) {
        const { pathname } = new URL(request.url)
        if (pathname.endsWith('.wasm')) {
          compilerRequests++
          if (blockCompiler) return new Response('offline', { status: 503 })
        }
        if (pathname.startsWith(prefix)) {
          const file = Bun.file(
            'dist/' + pathname.slice(prefix.length) + (pathname.endsWith('/') ? 'index.html' : ''),
          )
          if (await file.exists()) return new Response(file)
        }
        return new Response(null, { status: 404 })
      },
    })
    t.after(() => server.stop(true))
    const base = server.url.origin + prefix
    const skit = base + 'skit/'
    const touch = engine === chromium
    const browser = await engine.launch(touch ? { args: ['--enable-unsafe-swiftshader'] } : {})
    t.after(() => browser.close())
    const errors = []
    const options = { viewport: { width, height }, hasTouch: touch, isMobile: touch }
    const page = await browser.newPage(options)
    page.setDefaultTimeout(5000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const requests = []
    page.on('request', (r) => requests.push(r.url()))
    const hash = '#v1.indigo.late'
    await visit(page, base + hash, ready)
    assert.equal(page.url(), skit + hash)
    await visit(page, skit + '?ignored=yes' + hash, ready)
    await page.click('#play')
    await page.click('#play')
    await page.click('#remix')
    assert.equal(await page.inputValue('#tie'), 'indigo')
    assert.equal(await page.inputValue('#cue'), 'late')
    const link = await checkClipboard(page, { v: 1, tie: 'indigo', cue: 'late' })
    assert.equal(link, skit + hash)
    const recipient = await browser.newPage(options)
    await visit(recipient, link, ready)
    await recipient.reload({ timeout: 15000 })
    await recipient.waitForFunction(ready)
    await recipient.close()
    assert.ok(
      await page
        .locator('#editor')
        .evaluate((el) => el.contains(document.activeElement) && el.scrollWidth <= el.clientWidth),
    )
    assert.equal(requests.filter((url) => /\/(studio|elevator|episode|show|flair)\//.test(url)).length, 0)
    const links = await page.locator('#arcade a').evaluateAll((anchors) => anchors.map((a) => a.href))
    const routes = ['studio', 'elevator', 'episode', 'show', 'flair']
    assert.deepEqual(
      links,
      routes.map((id) => base + id + '/'),
    )
    await playFlair(page, base, touch)
    for (const url of links) {
      if (url === base + 'flair/') continue
      await visit(
        page,
        url,
        () =>
          document.querySelector('#loading')?.hidden ||
          ['idle', 'choice'].includes(document.querySelector('main')?.dataset.phase),
      )
    }
    await verifyFlairTools(page, base + 'flair/')
    await visit(page, base + 'studio/?watch=1&actor=biped', () => document.querySelector('#loading')?.hidden)
    await visit(page, base + 'studio/?actor=biped', () => document.querySelector('#loading')?.hidden)
    assert.equal(compilerRequests, 0)
    assert(!requests.some((url) => /carve-worker|cap-editor/.test(url)))
    // Fail one compile in a separate browser context so a cached module cannot mask the fault.
    const editor = await browser.newPage(options)
    try {
      editor.setDefaultTimeout(15000)
      await visit(editor, base + 'studio/?actor=biped', () => document.querySelector('#loading')?.hidden)
      blockCompiler = true
      await editor.click('[data-panel=carve]')
      await editor.getByText('Kept the previous cap.', { exact: false }).waitFor()
      assert.ok(await editor.isDisabled('#download-glb'))
      blockCompiler = false
      await editor.locator('#brim').press('End')
      await editor.waitForSelector('#download-glb:enabled')
      assert.ok(compilerRequests >= 2)
      const original = await editor.locator('canvas').screenshot()
      await editor.locator('#crown').press('End')
      await editor.waitForSelector('#download-source:enabled')
      assert.ok(!(await editor.locator('canvas').screenshot()).equals(original))
      await editor.click('#restore-cap')
      await editor.waitForSelector('#download-glb:enabled')
      assert.equal(await editor.inputValue('#brim'), '100')
      assert.equal(await editor.inputValue('#crown'), '100')
    } finally {
      blockCompiler = false
      await editor.close()
    }
    await verifyTools(page, skit)
    if (engine === chromium) await reviewCast(browser, base)
    await visit(page, skit + '#invalid', ready)
    assert.ok(await page.isVisible('#notice'))
    assert.deepEqual(errors, [])
    await page.route('**/models/clerk.glb', (route) => route.fulfill({ status: 404 }))
    await visit(page, skit + '?missing', () => document.querySelector('#skit')?.dataset.phase === 'error')
    assert.deepEqual(errors, [skit + 'models/clerk.glb'])
    assert.ok(await page.isDisabled('#play'))
    assert.ok((await page.isHidden('#remix')) && (await page.isHidden('#save')))
  })
}
