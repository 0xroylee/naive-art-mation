import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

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
    if ((manifest.naivemation ?? manifest.wgl)?.project === 'story') {
      const prepare = typeof manifest.scripts?.assets === 'string' ? ['run', 'assets'] : ['art/build.ts']
      return { kind: 'story', prepare, hasCheck: typeof manifest.scripts?.check === 'string' }
    }
  }
  throw Error('Run inside a naivemation game project. Start with naivemation create <directory>.')
}

export function installSkill(dir: string) {
  const files = [
    'web-game-lab/SKILL.md',
    'character-direction/SKILL.md',
    'naive-art-mation/SKILL.md',
    'naive-art-mation/references/workshop.md',
    'naive-art-mation/references/performance.md',
  ].flatMap((path) => {
    const content = readFileSync(join(root, 'skills', path))
    return ['.agents', '.claude'].map((client) => {
      const target = join(dir, client, 'skills', path)
      const folder = dirname(target)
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

export function create(path: string, mode: 'skit' | 'flair' | LegacyMode, install: boolean) {
  const dir = resolve(path)
  if (existsSync(dir) && readdirSync(dir).length) throw Error('Choose an empty directory for the game.')
  const story = mode === 'skit' || mode === 'flair'
  const template = story ? join(root, 'examples', mode) : join(root, 'packages/game')
  const models = join(template, 'public/models')
  cpSync(template, dir, {
    recursive: true,
    filter: (source) =>
      (!story || source !== models) &&
      !['node_modules', 'dist', '.scratch', '.DS_Store', 'bun.lock'].includes(basename(source)) &&
      !basename(source).startsWith('.env'),
  })
  if (!story) writeFileSync(join(dir, 'src/settings.json'), JSON.stringify({ mode }) + '\n')
  const generatedArt = story ? '/public/models/\n' : ''
  writeFileSync(join(dir, '.gitignore'), generatedArt + 'node_modules/\ndist/\n.scratch/\n.env*\n')
  cpSync(join(root, 'LICENSE'), join(dir, 'LICENSE'))
  installSkill(dir)
  if (install) runBun(['install'], dir)
  return {
    directory: dir,
    mode,
    next: install ? 'naivemation dev --lan' : 'bun install && naivemation dev --lan',
  }
}

export function runBun(args: string[], cwd = process.cwd()) {
  execFileSync(process.execPath, args, { cwd, stdio: ['ignore', 2, 2] })
}
