import { chromium } from 'playwright'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'

const cwd = mkdtempSync(join(tmpdir(), 'nam-proof-'))
const start = performance.now()
execFileSync('bun', ['run', 'nam', 'create', cwd], { stdio: 'inherit' })
console.log('Generation including installation (ms)', Math.round(performance.now() - start))
for (const storyPath of [
  'examples',
  'skills',
  'packages/game',
  'packages/cli/src/cli.ts',
  'packages/cli/src/project.ts',
]) {
  assert(!existsSync(join(cwd, storyPath)), 'Unexpected Web Game Lab content: ' + storyPath)
}
const cli = await Bun.file(join(cwd, 'packages/cli/package.json')).json()
assert(!('sculta-3d' in cli.dependencies))
const plan = await Bun.file(join(cwd, 'src/plan.json')).json()
plan.cues[0].roll += 0.12
await Bun.write(join(cwd, 'src/plan.json'), JSON.stringify(plan))
const rules = join(cwd, 'src/rules.ts')
const source = await Bun.file(rules).text()
const changed = source.replace('[5200, null, 5950]', '[5100, null, 5950]')
assert.notEqual(source, changed)
await Bun.write(rules, changed)
const studio = Bun.spawn(['bun', 'packages/cli/src/index.ts', 'studio'], {
  cwd,
  stdout: 'pipe',
  stderr: 'inherit',
})
try {
  const reader = studio.stdout.getReader()
  let output = ''
  while (!output.includes('studio.html')) {
    const { value, done } = await reader.read()
    assert(!done, 'Studio closed during startup')
    output += new TextDecoder().decode(value)
  }
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 })
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    const url = output.trim()
    await page.goto(url)
    await page.waitForFunction(() => !!window.__REPLAY__)
    await page.locator('#scrub').fill('5150')
    const frame = page.frameLocator('iframe')
    assert.equal(await frame.locator('#game').getAttribute('data-cue'), 'warning')
    await page.locator('#scrub').fill('0')
    const sample = () => page.evaluate(() => window.__REPLAY__!.seek(3150))
    const first = await sample()
    const image = await frame.locator('#world').screenshot()
    await page.evaluate(() => window.__REPLAY__!.seek(2350))
    assert.deepEqual(await sample(), first)
    assert(image.equals(await frame.locator('#world').screenshot()), 'Reverse scrub changed pixels')
    await page.goto(url + '?render=1')
    await page.waitForFunction(() => !!window.__REPLAY__)
    await page.evaluate(() => window.__REPLAY__!.seek(0))
    await page.screenshot({ path: join(cwd, 'studio.png') })
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
} finally {
  studio.kill()
  await studio.exited
}
execFileSync('bun', ['run', 'bake', '4', '1000'], { cwd, stdio: 'inherit' })
function pixels(path: string) {
  return execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', path, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { cwd, maxBuffer: 1080 * 1920 * 4 },
  )
}
const still = pixels('studio.png'),
  movie = pixels('.scratch/reel.mp4')
assert.equal(movie.length, 1080 * 1920 * 3)
assert.equal(still.length, movie.length)
const mae = still.reduce((sum, x, i) => sum + Math.abs(x - movie[i]), 0) / still.length
assert(mae < 5, 'Baked frame differs from studio: ' + mae)
console.log('First frame mean absolute RGB error', mae)
execFileSync('bun', ['run', 'verify'], { cwd, stdio: 'inherit' })
console.log('Generated and checked in seconds', (performance.now() - start) / 1000, cwd)
