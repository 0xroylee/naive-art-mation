import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { run, temp } from './helpers.mjs'

test('portrait routes before story flags and preserves nam help and errors', (t) => {
  const cwd = temp(t)
  const nam = (...args) =>
    execFileSync(process.execPath, [resolve('packages/cli/src/index.ts'), ...args], {
      cwd,
      encoding: 'utf8',
      stdio: 'pipe',
    })
  assert.match(run(cwd, '--help'), /naivemation portrait/)
  for (const args of [[], ['help'], ['--help']]) {
    assert.equal(run(cwd, 'portrait', ...args), nam(...args))
  }
  for (const [args, message] of [
    [['unknown'], /nam create/],
    [['create'], /Usage: nam create/],
    [['cast', 'list'], /Usage: cast/],
  ]) {
    for (const invoke of [nam, (...params) => run(cwd, 'portrait', ...params)]) {
      assert.throws(
        () => invoke(...args),
        (error) => {
          assert.equal(error.status, 1)
          assert.equal(error.stdout, '')
          assert.match(error.stderr, message)
          return true
        },
      )
    }
  }
})

test('portrait doctor reports the same JSON as nam', () => {
  const report = JSON.parse(run('.', 'portrait', 'doctor'))
  assert.deepEqual(
    report,
    JSON.parse(execFileSync(process.execPath, ['packages/cli/src/index.ts', 'doctor'], { encoding: 'utf8' })),
  )
})
