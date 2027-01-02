#!/usr/bin/env node
// npx runs this launcher from GitHub before the project has a local Bun.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 18)) {
  console.error('Naiveit needs Node.js 22.18 or later. Install Node.js 24 LTS and try again.')
  process.exit(1)
}
const name = process.argv[2] ?? 'mypuppet'
if (process.argv.length > 3 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
  console.error('Choose one folder name with lowercase letters, digits and single hyphens.')
  process.exit(1)
}
const { packageManager } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const entry = join(import.meta.dirname, 'setup.ts')
const run = process.env.npm_execpath
  ? [process.execPath, process.env.npm_execpath, 'exec', '--yes', '--package=' + packageManager, '--']
  : ['npx', '--yes', '--package=' + packageManager]
const result = spawnSync(run[0], [...run.slice(1), 'bun', entry, name], { stdio: 'inherit' })
if (result.error) console.error('Could not start npm. Install Node.js with npm and try again.')
process.exitCode = result.status ?? 1
