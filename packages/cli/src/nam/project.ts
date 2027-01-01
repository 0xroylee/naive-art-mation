import { cpSync, existsSync, mkdirSync, statSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import cli from '../../package.json'
import assert from 'node:assert/strict'

export const templateFiles = ['src', 'index.html', 'studio.html', 'public', 'receipt.json', 'playtest.ts']

const workspace = resolve(import.meta.dir, '../../../..')
export const root = existsSync('src/plan.json') ? process.cwd() : join(workspace, 'games/freeze')

// The installed template has no workspace links. Only build or edit a real project.
export function projectRoot() {
  assert(
    existsSync(join(root, 'package.json')),
    'Run inside a portrait project. Start with nam create <directory>.',
  )
  return root
}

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
      filter: (path) => !['node_modules', '.scratch', 'dist', '.git', '.DS_Store'].includes(basename(path)),
    })
  // Keep the editable portrait tools independent of story templates and their dependencies.
  for (const item of [
    'packages/engine',
    'packages/stage',
    'packages/cli/src/index.ts',
    'packages/cli/src/nam',
    'packages/cli/art',
    'tsconfig.json',
    'LICENSE',
  ])
    copy(workspace, item)
  writeFileSync(join(target, '.gitignore'), 'node_modules/\ndist/\n.scratch/\n.env*\n*.tsbuildinfo\n')
  const { effect, gltfpack, playwright, sharp, three, vite } = cli.dependencies
  const tools = {
    name: cli.name,
    private: true,
    type: cli.type,
    bin: { nam: 'src/index.ts' },
    dependencies: { effect, gltfpack, playwright, sharp, three, vite },
    devDependencies: {
      '@types/bun': cli.devDependencies['@types/bun'],
      '@types/three': cli.devDependencies['@types/three'],
      typescript: cli.devDependencies.typescript,
    },
  }
  writeFileSync(join(target, 'packages/cli/package.json'), JSON.stringify(tools, null, 2) + '\n')
  for (const item of templateFiles) copy(template, item)
  const scripts: Record<string, string> = { nam: 'bun packages/cli/src/index.ts', typecheck: 'tsc --noEmit' }
  for (const key of ['dev', 'studio', 'build', 'playtest', 'doctor', 'values', 'bake'])
    scripts[key] = 'bun run nam ' + key
  scripts.verify = 'bun run typecheck && bun run nam verify'
  const manifest = {
    name: 'nam-game',
    private: true,
    type: 'module',
    license: 'MIT',
    packageManager: 'bun@' + Bun.version,
    workspaces: ['packages/*'],
    dependencies: {
      '@naive-art-mation/engine': 'workspace:*',
      '@naive-art-mation/stage': 'workspace:*',
      three,
    },
    devDependencies: { ...tools.devDependencies, effect, playwright, vite },
    scripts,
  }
  writeFileSync(join(target, 'package.json'), JSON.stringify(manifest, null, 2) + '\n')
  execFileSync(process.execPath, ['install'], { cwd: target, stdio: ['ignore', 2, 2] })
  return { target, next: 'bun run dev' }
}

async function validate() {
  const { decodeStagePlan } = await import('../../../stage/src/schema.ts')
  return decodeStagePlan(JSON.parse(readFileSync(join(projectRoot(), 'src/plan.json'), 'utf8')))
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
  await validate()
  const { build } = await import('vite')
  await build({ root, base: './', logLevel: 'error', configFile: false, build: { outDir: 'dist' } })
  return budget(join(root, 'dist'))
}
export async function serve(studio: boolean, headless = false) {
  await validate()
  const { createServer } = await import('vite')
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
