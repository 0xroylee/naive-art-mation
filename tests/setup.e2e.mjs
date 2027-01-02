import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { delimiter, join, resolve } from 'node:path'
import test from 'node:test'
import { json, temp } from './helpers.mjs'

test('npx creates a self-contained Studio without global Bun and preserves the first puppet on retry', (t) => {
  const cwd = temp(t)
  const env = {
    ...process.env,
    PATH: process.env.PATH.split(delimiter)
      .filter((dir) => !existsSync(join(dir, 'bun')))
      .join(delimiter),
  }
  const install = () =>
    execFileSync('npx', ['--yes', resolve('.')], { cwd, env, stdio: 'pipe', encoding: 'utf8' })
  install()
  const project = join(cwd, 'mypuppet')
  for (const client of ['.agents', '.claude']) {
    assert.ok(existsSync(join(project, client, 'skills/naiveit/SKILL.md')))
  }
  const inspect = execFileSync(
    'npm',
    ['run', '--silent', 'naiveit', '--', 'character', 'inspect', 'mypuppet'],
    {
      cwd: project,
      env,
      encoding: 'utf8',
    },
  )
  assert.equal(JSON.parse(inspect).recipe.id, 'mypuppet')
  const path = join(project, 'src/recipe.json')
  const recipe = JSON.stringify({ ...json(path), cap: false })
  writeFileSync(path, recipe)
  assert.throws(install, /Already exists/)
  assert.equal(readFileSync(path, 'utf8'), recipe)
  assert.deepEqual(readdirSync(cwd), ['mypuppet'])
})
