import { cpSync, existsSync, mkdirSync, statSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { decodeStagePlan } from '@naive-art-mation/stage/schema'
import { build, createServer } from 'vite'
import assert from 'node:assert/strict'

const workspace = resolve(import.meta.dir, '../../../..')
export const root = existsSync('src/plan.json') ? process.cwd() : join(workspace, 'games/freeze')
export function create(directory: string) {
  assert(directory, 'Usage: nam create <directory>')
  const target = resolve(directory)
  assert(!existsSync(target) || readdirSync(target).length === 0, 'Choose an empty directory')
  const template = existsSync(join(workspace, 'src/plan.json')) ? workspace : join(workspace, 'games/freeze')
  assert(
    !target.startsWith(template + '/') && !target.startsWith(workspace + '/packages/'),
    'Choose a directory outside the template and packages',
  )
  mkdirSync(target, { recursive: true })
  const copy = (from: string, name: string) =>
    cpSync(join(from, name), join(target, name), {
      recursive: true,
      filter: (path) => !['node_modules', '.scratch', 'dist', '.git'].includes(basename(path)),
    })
  // Copy the portrait authoring tools only. The sibling CLI owns a separate distribution.
  for (const item of [
    'packages/engine',
    'packages/stage',
    'packages/cli/src/index.ts',
    'packages/cli/src/nam',
    'packages/cli/art',
    'tsconfig.json',
    '.gitignore',
    'LICENSE',
  ])
    copy(workspace, item)
  const cli = JSON.parse(readFileSync(join(workspace, 'packages/cli/package.json'), 'utf8'))
  for (const name of ['gltf-validator', 'sculta-3d', 'qrcode']) delete cli.dependencies[name]
  delete cli.scripts
  delete cli.devDependencies
  writeFileSync(join(target, 'packages/cli/package.json'), JSON.stringify(cli, null, 2) + '\n')
  for (const item of ['src', 'index.html', 'studio.html', 'public', 'receipt.json', 'playtest.ts'])
    copy(template, item)
  const manifest = JSON.parse(readFileSync(join(workspace, 'package.json'), 'utf8'))
  manifest.name = 'nam-game'
  for (const key of ['@biomejs/biome', 'oxlint', '@oxlint/plugins', 'sharp', 'jsqr'])
    delete manifest.devDependencies[key]
  manifest.workspaces = ['packages/*']
  manifest.dependencies = {
    '@naive-art-mation/engine': 'workspace:*',
    '@naive-art-mation/stage': 'workspace:*',
    three: manifest.devDependencies.three ?? manifest.dependencies.three,
  }
  for (const key of Object.keys(manifest.dependencies)) delete manifest.devDependencies[key]
  manifest.scripts = { nam: 'bun packages/cli/src/index.ts', typecheck: 'tsc --noEmit' }
  for (const key of ['dev', 'studio', 'build', 'playtest', 'doctor', 'values', 'bake'])
    manifest.scripts[key] = 'bun run nam ' + key
  manifest.scripts.verify = 'bun run typecheck && bun run nam verify'
  writeFileSync(join(target, 'package.json'), JSON.stringify(manifest, null, 2) + '\n')
  const install = Bun.spawnSync(['bun', 'install'], { cwd: target, stdout: 'inherit', stderr: 'inherit' })
  assert.equal(install.exitCode, 0, 'Run bun install in ' + target)
  return { target, next: 'bun run dev' }
}

export function validate() {
  return decodeStagePlan(JSON.parse(readFileSync(join(root, 'src/plan.json'), 'utf8')))
}

export function budget(dir: string) {
  let raw = 0,
    gzip = 0
  const files = []
  for (const name of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    const path = join(dir, name)
    if (!statSync(path).isFile()) continue
    const data = readFileSync(path)
    const bytes = gzipSync(data, { level: 9 }).length
    files.push({ name, raw: data.length, gzip: bytes })
    raw += data.length
    gzip += bytes
  }
  assert(
    files.some((f) => f.name === 'index.html'),
    'Missing entry',
  )
  assert(gzip < 500000, 'Static gzip budget exceeded: ' + gzip + ' bytes')
  return { raw, gzip, files }
}
export async function production() {
  validate()
  await build({ root, base: './', logLevel: 'error', configFile: false, build: { outDir: 'dist' } })
  return budget(join(root, 'dist'))
}
export async function serve(studio: boolean, headless = false) {
  validate()
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'error',
    server: { host: '127.0.0.1', port: headless ? 0 : 5173 },
  })
  await server.listen()
  const url = server.resolvedUrls!.local[0] + (studio ? 'studio.html' : '')
  return { server, url }
}
