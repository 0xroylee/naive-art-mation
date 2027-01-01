// Run after bun run pack:cli. Keep the generated project outside the npm install tree.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { json, temp } from './helpers.mjs'

test('installed CLI generates independent story and portrait projects', (t) => {
  const cwd = temp(t)
  const tools = join(cwd, 'tools')
  const game = join(cwd, 'freeze')
  mkdirSync(tools)
  const archive = resolve('naivemation-' + json('packages/cli/package.json').version + '.tgz')
  assert(statSync(archive).size < 2500000)
  execFileSync('npm', ['install', '--no-fund', '--no-audit', archive], { cwd: tools })
  const cli = (dir, bin, ...args) =>
    execFileSync(join(tools, 'node_modules/.bin', bin), args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
  assert.equal(cli(cwd, 'naivemation', 'portrait', '--help'), cli(cwd, 'nam', '--help'))
  for (const route of [['nam'], ['naivemation', 'portrait']]) {
    for (const [command, expected] of [
      ['unknown', /nam create/],
      ['build', /Run inside a portrait project/],
    ]) {
      assert.throws(
        () => cli(cwd, ...route, command),
        (error) => {
          assert.equal(error.status, 1)
          assert.equal(error.stdout, '')
          assert.match(error.stderr, expected)
          return true
        },
      )
    }
  }
  assert.equal(JSON.parse(cli(cwd, 'naivemation', 'create', 'story', '--no-install')).mode, 'skit')
  assert.equal(JSON.parse(cli(cwd, 'naivemation', 'portrait', 'create', game)).next, 'bun run dev')
  for (const path of [
    'examples',
    'skills',
    'packages/game',
    'packages/puppet',
    'packages/cli/src/cli.ts',
    'packages/cli/src/project.ts',
  ]) {
    assert(!existsSync(join(game, path)), path)
  }
  assert(!('sculta-3d' in json(join(game, 'packages/cli/package.json')).dependencies))
  execFileSync(process.execPath, ['run', 'typecheck'], { cwd: game })
  const report = JSON.parse(cli(game, 'naivemation', 'portrait', 'verify'))
  assert(report.build.gzip < 500000)
  assert.equal(JSON.parse(cli(game, 'nam', 'bake', '4', '1000')).frames, 4)
  assert(statSync(join(game, '.scratch/reel.mp4')).size > 0)
  const independent = execFileSync(process.execPath, ['run', 'nam', 'doctor'], {
    cwd: game,
    encoding: 'utf8',
  })
  assert.deepEqual(JSON.parse(independent), report.doctor)
})
