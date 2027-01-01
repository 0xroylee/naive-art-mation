import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const reference = 'docs/cast-review.webp'
const candidate = '.scratch/cast-review.webp'
const studio = { ken: 'ken', courier: 'biped', attendant: 'attendant' }
const elevator = ['clerk', 'rider', 'ken', 'dog', 'guard']

// Keep the reference and live lineup alongside the actual phone poses. Never update
// the checked-in sheet from a test. Artistic review precedes accepting a new baseline.
export async function reviewCast(browser, base) {
  const { cast } = JSON.parse(readFileSync('examples/studio/src/manifest.json', 'utf8'))
  for (const { id, archetype } of cast) {
    if (id === 'inspector' && archetype === 'skinned-human') continue
    assert.ok(Object.hasOwn(studio, id) || elevator.includes(id), 'Add a comparison view for ' + id)
  }
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } })
  page.setDefaultTimeout(10000)
  const shots = []
  let sheet
  async function pose(path, beat) {
    if (path) {
      await page.goto(base + path)
      await page.waitForFunction(() => !!window.naivemationStory)
    }
    await page.evaluate((name) => window.naivemationStory.inspect(name), beat)
    shots.push(await page.screenshot({ clip: { x: 0, y: 72, width: 320, height: 392 } }))
  }
  try {
    await page.goto(base + 'elevator/?lineup')
    await page.waitForSelector('[data-phase="lineup"]')
    const lineup = await page.screenshot()
    await page.setViewportSize({ width: 320, height: 568 })
    await pose('skit/?naivemation=critique#v1.vermilion.normal', 'tell')
    await pose(null, 'handoff')
    await pose(null, 'spill')
    for (const actor of Object.values(studio)) {
      await pose('studio/?naivemation=critique&actor=' + actor, 'glance')
      assert.equal(await page.inputValue('#actor'), actor)
    }

    const original = await sharp('examples/studio/art/reference.png').resize(480, 270).png().toBuffer()
    mkdirSync('.scratch', { recursive: true })
    sheet = await sharp({
      create: {
        width: 960,
        height: 270 + 392 * Math.ceil(shots.length / 3),
        channels: 3,
        background: '#182325',
      },
    })
      .composite([
        { input: original, left: 0, top: 0 },
        { input: lineup, left: 480, top: 0 },
        ...shots.map((input, i) => ({ input, left: (i % 3) * 320, top: 270 + Math.floor(i / 3) * 392 })),
      ])
      .webp({ quality: 95 })
      .toBuffer()
    writeFileSync(candidate, sheet)
  } finally {
    await page.close()
  }

  // Compare small areas independently. A change to one face should not be
  // averaged away by a large static set. Downsample to tolerate antialiasing.
  const scale = 5
  const width = 960 / scale
  const stride = width * 3
  const tile = 16
  const pixels = (image) => sharp(image).resize({ width }).removeAlpha().raw().toBuffer()
  const [before, after] = await Promise.all([pixels(readFileSync(reference)), pixels(sheet)])
  const message =
    'Inspect ' + candidate + ' against ' + reference + ' before integrating. See docs/art-direction.md'
  assert.equal(before.length, after.length, message)
  for (let y = 0; y < after.length / stride; y += tile) {
    for (let x = 0; x < width; x += tile) {
      let sum = 0
      let count = 0
      for (let row = y; row < y + tile && row * stride < after.length; row++) {
        const start = (row * width + x) * 3
        for (let i = start; i < start + tile * 3; i++) {
          sum += Math.abs(before[i] - after[i])
          count++
        }
      }
      assert.ok(sum / count < 12, message + ' (region ' + x * scale + ', ' + y * scale + ')')
    }
  }
}
