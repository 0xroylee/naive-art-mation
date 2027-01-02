import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { temp, run, json } from './helpers.mjs'

// Local only. Assert the observed scene and usable evidence, never a machine-specific frame rate.
test('a built starter can be measured on the live clock and inspected without editing the game', (t) => {
  const dir = temp(t)
  run(dir, 'create', '.')
  run(dir, 'build')
  for (const mode of ['benchmark', 'inspect']) {
    const report = JSON.parse(
      run(
        dir,
        mode,
        '--ready',
        '#play:enabled',
        '--start',
        '#play',
        '--width',
        '390',
        '--height',
        '844',
        '--seconds',
        '2',
      ),
    )
    const path = join(dir, report.folder)
    assert.equal(report.phaseAtStart, 'playing')
    assert.equal(report.phaseAtEnd, 'playing')
    assert.ok(report.callbacks.frames > 0)
    assert.ok(report.three.frames > 0)
    assert.ok(report.three.meanTriangles > 0)
    if (mode === 'inspect') assert.ok(report.three.meanShadowTriangles > 0)
    else assert.equal(report.three.meanShadowTriangles, null)
    assert.ok(existsSync(join(path, 'end.jpg')))
    assert.deepEqual(json(join(path, 'summary.json')), report)
    assert.deepEqual(json(join(path, 'raw.json')).errors, [])
  }
})
