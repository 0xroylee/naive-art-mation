import { execFileSync } from 'node:child_process'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createCharacter } from '../packages/cli/src/character.ts'
import { root } from '../packages/cli/src/project.ts'
import manifest from '../packages/cli/package.json'

function setup(name: string) {
  // Complete setup off to the side so a failed install leaves no half-built project.
  const target = resolve(name)
  const parent = process.cwd()
  const stage = mkdtempSync(join(parent, '.naiveit-setup-'))
  try {
    if (lstatSync(target, { throwIfNoEntry: false }))
      throw Error('Choose a new folder. Already exists: ' + target)
    process.chdir(stage)
    const { directory } = createCharacter(name, 'courier', false)
    const vendor = join(directory, 'vendor')
    mkdirSync(vendor)
    execFileSync(process.execPath, ['scripts/pack.ts', vendor], { cwd: root, stdio: 'pipe' })
    const path = join(directory, 'package.json')
    const pkg = JSON.parse(readFileSync(path, 'utf8'))
    pkg.scripts.naiveit = 'naiveit'
    pkg.devDependencies.naiveit = 'file:vendor/naiveit-' + manifest.version + '.tgz'
    pkg.devDependencies.bun = Bun.version
    pkg.trustedDependencies = ['bun']
    writeFileSync(path, JSON.stringify(pkg, null, 2) + '\n')
    execFileSync(process.execPath, ['install'], { cwd: directory, stdio: 'inherit' })
    const localBun = join(directory, 'node_modules/bun/bin/bun.exe')
    execFileSync(localBun, ['node_modules/naiveit/bin/naiveit', 'character', 'inspect', name], {
      cwd: directory,
    })
    renameSync(directory, target)
    console.log('Your puppet is ready in ' + target)
    console.log(
      'Open that folder in Codex or Claude Code. To preview your puppet, run\n  cd ' +
        name +
        '\n  npm run dev',
    )
  } finally {
    process.chdir(parent)
    rmSync(stage, { recursive: true, force: true })
  }
}

try {
  setup(process.argv[2] ?? 'mypuppet')
} catch (error) {
  console.error('naiveit:', error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
