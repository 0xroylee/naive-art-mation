import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync, writeFileSync, readdirSync, mkdirSync, unlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import sharp from 'sharp'
import jsqr from 'jsqr'
import { temp, run, bin, json } from './helpers.mjs'

async function preview(t, cwd, ...flags) {
  let result = '',
    error = ''
  const child = spawn(process.execPath, [bin, 'dev', ...flags, '--port', '0'], {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(() => child.kill())
  child.stdout.on('data', (bytes) => (result += bytes))
  child.stderr.on('data', (bytes) => (error += bytes))
  for (let i = 0; i < 150 && !result.includes('}') && child.exitCode === null; i++) await sleep(120)
  assert.ok(result.includes('}'), error)
  return JSON.parse(result)
}

test('default skit installs, previews generated models, and plays both endings', {
  timeout: 180000,
}, async (t) => {
  const dir = temp(t)
  assert.equal(JSON.parse(run(dir, 'create', '.')).mode, 'skit')
  assert.ok(existsSync(join(dir, 'bun.lock')))
  assert.ok(!existsSync(join(dir, 'public/models')))

  const { url } = await preview(t, dir)
  assert.match(url, /^http:\/\/127\.0\.0\.1:/)
  const clerk = await fetch(new URL('models/clerk.glb', url))
  assert.equal(clerk.status, 200)
  assert.equal(Buffer.from(await clerk.arrayBuffer()).toString('ascii', 0, 4), 'glTF')

  assert.match(run(dir, 'check'), /grip, spill and reset passed/)
  assert.equal(JSON.parse(run(dir, 'build')).directory, 'dist')
  assert.ok(existsSync(join(dir, 'dist/models/cup.glb')))
  assert.ok(!existsSync(join(dir, 'dist/art/clerk.sculta')))

  const { folder, runs } = JSON.parse(run(dir, 'playtest'))
  assert.deepEqual(runs, [
    { browser: 'chromium', input: 'touch' },
    { browser: 'webkit', input: 'pointer' },
  ])
  assert.ok(existsSync(join(dir, folder, 'result.json')))
  const critique = JSON.parse(run(dir, 'critique', '--beat', 'tell'))
  assert.equal(critique.checkedBeats, 2)
  assert.ok(existsSync(join(dir, critique.result)))
})

for (const mode of ['2d', '3d']) {
  test(mode + ' game from empty folder to phone preview', { timeout: 180000 }, async (t) => {
    const dir = temp(t)
    run(dir, 'create', '.', '--' + mode)
    assert.ok(existsSync(join(dir, 'bun.lock')))
    assert.ok(!existsSync(join(dir, 'package-lock.json')))
    const stats = JSON.parse(run(dir, 'check'))
    assert.ok(
      [30, 60, 120].every((hz) =>
        stats.report.some((r) => r.hz === hz && r.strategy === 'cue' && r.wins > 0),
      ),
    )
    run(dir, 'model', resolve('examples/bumble.sculta'), '--out', 'bee.glb')
    run(dir, 'sprites', 'bee.glb', '--size', '128', '--out', 'bee.png')
    const { data, info } = await sharp(join(dir, 'bee.png')).raw().toBuffer({ resolveWithObject: true })
    assert.equal(info.width, 1024)
    assert.ok(data.some((v, i) => i % 4 === 3 && v === 255))
    assert.ok(data.some((v, i) => i % 4 === 3 && v === 0))
    if (mode === '2d') {
      run(dir, 'asset', 'import', 'bee.glb')
      assert.equal(json(join(dir, 'src/player.json')).kind, 'image')
      run(dir, 'asset', 'import', resolve('examples/buddy.svg'))
    } else run(dir, 'asset', 'import', 'bee.glb')
    const report = JSON.parse(run(dir, 'playtest'))
    assert.deepEqual(
      report.runs.map((r) => r.browser),
      ['chromium', 'webkit'],
    )
    assert.ok(report.runs.every((r) => r.won && r.lost && r.retry))
    const html = readFileSync(join(dir, 'dist/index.html'), 'utf8')
    const license = html.match(/rel="license" href="([^"]+)"/)?.[1]
    assert.ok(license && existsSync(join(dir, 'dist', license)), 'Missing exported font license')
    assert.equal(readdirSync(join(dir, 'dist/assets')).filter((p) => p.startsWith('player-')).length, 1)
    writeFileSync(join(dir, 'original.txt'), 'unpublished')
    let result = '',
      error = ''
    const child = spawn(process.execPath, [bin, 'dev', '--lan', '--port', '0'], {
      cwd: dir,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    child.stdout.on('data', (b) => (result += b))
    child.stderr.on('data', (b) => (error += b))
    try {
      for (let i = 0; i < 150 && !result.includes('qr.png') && child.exitCode === null; i++) await sleep(120)
      assert.ok(result.includes('qr.png'), error)
      const { url } = JSON.parse(result)
      const qr = await sharp(join(dir, '.scratch/qr.png'))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })
      assert.equal(jsqr(new Uint8ClampedArray(qr.data), qr.info.width, qr.info.height)?.data, url)
      assert.equal((await fetch(url)).status, 200)
      assert.equal((await fetch(new URL('original.txt', url))).status, 404)
    } finally {
      child.kill()
    }
    if (mode === '2d') {
      // Fail after the listener starts. A leaked server would keep the CLI alive.
      const qrPath = join(dir, '.scratch/qr.png')
      unlinkSync(qrPath)
      mkdirSync(qrPath)
      const failedPreview = spawnSync(process.execPath, [bin, 'dev', '--lan', '--port', '0'], {
        cwd: dir,
        encoding: 'utf8',
        timeout: 8000,
      })
      assert.ifError(failedPreview.error)
      assert.equal(failedPreview.status, 1)
      assert.match(failedPreview.stderr, /qr\.png/)

      // A broken player must produce independent evidence for both browser runs.
      const player = join(dir, 'src/player.json')
      const valid = readFileSync(player)
      writeFileSync(player, JSON.stringify({ kind: 'image', url: './missing.png' }))
      assert.throws(
        () => run(dir, 'playtest'),
        (failure) => {
          assert.match(failure.stderr, /chromium run:/)
          assert.match(failure.stderr, /webkit run:/)
          return true
        },
      )
      const results = join(dir, '.scratch/playtest')
      const failed = json(join(results, readdirSync(results).toSorted().at(-1), 'result.json'))
      assert.deepEqual(
        failed.map((row) => row.status),
        ['rejected', 'rejected'],
      )
      writeFileSync(player, valid)
    }
    const source = join(dir, 'src/rules.ts')
    writeFileSync(source, readFileSync(source, 'utf8').replace(/const speed = [\d.]+/, 'const speed = 0'))
    assert.throws(() => run(dir, 'check'))
  })
}

test('critique rejects a missing asset requested during the last sampled beat', (t) => {
  const dir = temp(t)
  const dist = join(dir, 'dist')
  mkdirSync(dist)
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { build: 'echo ready' } }))
  writeFileSync(
    join(dist, 'index.html'),
    `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <script>
      window.naiveitStory = {
        beats: ['handoff'],
        inspect() {
          if (innerWidth === 320) void fetch('/missing-cup.png')
          return { targets: [], masks: [] }
        }
      }
    </script>`,
  )
  assert.throws(
    () => run(dir, 'critique'),
    (failure) => {
      assert.match(failure.stderr, /webkit run:.*404 http:\/\/game\.local\/missing-cup\.png/s)
      return true
    },
  )
  const reports = join(dir, '.scratch/critique')
  assert(readdirSync(reports).every((folder) => !existsSync(join(reports, folder, 'result.json'))))
})

test('existing standalone story projects still build and expose critique beats', (t) => {
  const dir = temp(t)
  const manifest = JSON.stringify({ wgl: { project: 'story' }, scripts: { build: 'echo ready' } })
  writeFileSync(join(dir, 'package.json'), manifest)
  mkdirSync(join(dir, 'art'))
  writeFileSync(join(dir, 'art/build.ts'), '')
  mkdirSync(join(dir, 'dist'))
  writeFileSync(
    join(dir, 'dist/index.html'),
    `<!doctype html><script>
    if (location.search === '?wgl=critique') {
      window.wglStory = { beats: ['tell'], inspect: () => ({ targets: [], masks: [] }) }
    }
  </script>`,
  )
  assert.equal(JSON.parse(run(dir, 'build')).directory, 'dist')
  assert.equal(JSON.parse(run(dir, 'critique')).checkedBeats, 2)
  assert.equal(readFileSync(join(dir, 'package.json'), 'utf8'), manifest)
})

test('film keeps both hits when mixing a take with local audio and rejects invalid soundtracks', {
  timeout: 180000,
}, async (t) => {
  const { encodeWav, mixFoley, soundtrackUrl } = await import('../packages/puppet/src/foley.ts')
  const dir = temp(t)
  mkdirSync(join(dir, 'dist'))
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { build: 'cp index.html dist/' } }))
  const audio = join(dir, 'second.wav')
  writeFileSync(audio, encodeWav(mixFoley([{ kind: 'clack', atMs: 230 }], 320)))
  const url = soundtrackUrl([{ kind: 'clack', atMs: 30 }], 150)
  writeFileSync(
    join(dir, 'index.html'),
    `<script>
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1920
    const png = canvas.toDataURL()
    window.naiveitStory = {
      takes: ['silent','hit','bad','huge'].map(id => ({id, durationMs:400})),
      render: () => png,
      async soundtrack(id) {
        if (id === 'bad') return 'data:audio/wav;base64,' + btoa('RIFF0000FAKE')
        if (id === 'huge') return 'data:audio/wav;base64,' + 'A'.repeat(90000000)
        return id === 'hit' ? '${url}' : ''
      }
    }
  </script>`,
  )
  for (const take of ['silent', 'hit']) {
    for (const addFile of [false, true]) {
      const path = join(dir, `${take}-${addFile}.mp4`)
      const result = JSON.parse(
        run(dir, 'film', '--take', take, '--out', path, ...(addFile ? ['--audio', audio] : [])),
      )
      assert.equal(result.soundtrack, take === 'hit' ? true : undefined)
      assert.equal(result.audio, addFile ? audio : undefined)
      const probe = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', path], {
        encoding: 'utf8',
      })
      assert.equal(probe.status, 0, probe.stderr)
      const streams = JSON.parse(probe.stdout).streams
      const audible = take === 'hit' || addFile
      assert.deepEqual(
        streams.map((s) => s.codec_name),
        audible ? ['h264', 'aac'] : ['h264'],
      )
      if (!audible) continue
      assert.ok(Math.abs(streams[0].duration - streams[1].duration) <= 1 / 30)
      const pcm = spawnSync('ffmpeg', [
        '-v',
        'error',
        '-i',
        path,
        '-map',
        '0:a',
        '-f',
        's16le',
        '-ac',
        '1',
        '-ar',
        '48000',
        '-',
      ])
      assert.equal(pcm.status, 0, pcm.stderr.toString())
      const hit = (ms) => {
        for (let i = ms * 96; i < (ms + 60) * 96; i += 2)
          if (Math.abs(pcm.stdout.readInt16LE(i)) > 4000) return true
        return false
      }
      assert.equal(hit(30), take === 'hit')
      assert.equal(hit(230), addFile)
    }
  }
  for (const take of ['bad', 'huge']) {
    const path = join(dir, take + '.mp4')
    const failure = spawnSync(process.execPath, [bin, 'film', '--take', take, '--out', path], {
      cwd: dir,
      encoding: 'utf8',
    })
    assert.equal(failure.status, 1)
    assert.match(failure.stderr, new RegExp('Take ' + take + ' soundtrack.*WAV'))
    assert.ok(!existsSync(path))
  }
  assert.ok(!readdirSync(dir).some((name) => name.startsWith('.naiveit-film-')))
})

test('a game can decode its own scorecard without exposing missing build files', async (t) => {
  const dir = temp(t)
  mkdirSync(join(dir, 'dist'))
  mkdirSync(join(dir, 'tests'))
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { build: 'bun build.ts' } }))
  writeFileSync(join(dir, 'build.ts'), "await Bun.write('dist/index.html', '<canvas></canvas>')")
  writeFileSync(
    join(dir, 'tests/playtest.ts'),
    `
    export default async function ({page}) {
      await page.evaluate(async () => {
        const canvas = document.querySelector('canvas')
        const image = new Image()
        image.src = URL.createObjectURL(await new Promise(resolve => canvas.toBlob(resolve)))
        await image.decode()
        URL.revokeObjectURL(image.src)
        if (image.width !== canvas.width) throw Error('Invalid card')
      })
    }
  `,
  )
  assert.equal(JSON.parse(run(dir, 'playtest')).runs.length, 2)
  writeFileSync(
    join(dir, 'build.ts'),
    "await Bun.write('dist/index.html', '<img src=/missing.png><canvas></canvas>')",
  )
  assert.throws(() => run(dir, 'playtest'), /404 .*missing.png/)
})
