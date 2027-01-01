import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

export const root = resolve(import.meta.dir, '../../..')
type LegacyMode = '2d' | '3d'
type Project = { kind: 'chomp'; mode: LegacyMode } | { kind: 'story'; prepare: string[]; hasCheck: boolean }

export function project(): Project {
  const settings = 'src/settings.json'
  if (existsSync(settings) && existsSync('src/player.json')) {
    const mode = JSON.parse(readFileSync(settings, 'utf8')).mode
    if (mode !== '2d' && mode !== '3d') throw Error('Expected mode 2d or 3d in src/settings.json')
    return { kind: 'chomp', mode }
  }
  if (existsSync('package.json') && existsSync('art/build.ts')) {
    const manifest = JSON.parse(readFileSync('package.json', 'utf8'))
    if (manifest.wgl?.project === 'story') {
      const prepare = typeof manifest.scripts?.assets === 'string' ? ['run', 'assets'] : ['art/build.ts']
      return { kind: 'story', prepare, hasCheck: typeof manifest.scripts?.check === 'string' }
    }
  }
  throw Error('Run inside a wgl game project. Start with wgl create <directory>.')
}

export function installSkill(dir: string) {
  const files = ['web-game-lab', 'character-direction'].flatMap((name) => {
    const content = readFileSync(join(root, 'skills', name, 'SKILL.md'))
    return ['.agents', '.claude'].map((client) => {
      const folder = join(dir, client, 'skills', name)
      const target = join(folder, 'SKILL.md')
      const exists = existsSync(target)
      if (exists && !readFileSync(target).equals(content)) {
        throw Error('Existing skill differs. Keep it or move it first: ' + target)
      }
      return { folder, target, content, exists }
    })
  })
  for (const { folder, target, content, exists } of files) {
    if (exists) continue
    mkdirSync(folder, { recursive: true })
    writeFileSync(target, content, { flag: 'wx' })
  }
}

export function create(path: string, mode: 'skit' | LegacyMode, install: boolean) {
  const dir = resolve(path)
  if (existsSync(dir) && readdirSync(dir).length) throw Error('Choose an empty directory for the game.')
  const template = join(root, mode === 'skit' ? 'examples/skit' : 'packages/game')
  const models = join(template, 'public/models')
  cpSync(template, dir, {
    recursive: true,
    filter: (source) =>
      (mode !== 'skit' || source !== models) &&
      !['node_modules', 'dist', '.scratch', '.DS_Store', 'bun.lock'].includes(basename(source)) &&
      !/^\.env(?:\.|$)/.test(basename(source)),
  })
  if (mode !== 'skit') writeFileSync(join(dir, 'src/settings.json'), JSON.stringify({ mode }) + '\n')
  const generatedArt = mode === 'skit' ? '/public/models/\n' : ''
  writeFileSync(join(dir, '.gitignore'), generatedArt + 'node_modules/\ndist/\n.scratch/\n.env*\n')
  cpSync(join(root, 'LICENSE'), join(dir, 'LICENSE'))
  installSkill(dir)
  if (install) runBun(['install'], dir)
  return { directory: dir, mode, next: install ? 'wgl dev --lan' : 'bun install && wgl dev --lan' }
}

export function runBun(args: string[], cwd = process.cwd()) {
  execFileSync(process.execPath, args, { cwd, stdio: ['ignore', 2, 2] })
}
