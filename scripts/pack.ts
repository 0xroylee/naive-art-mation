import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { templateFiles } from '../packages/cli/src/nam/project.ts'
import manifest from '../packages/cli/package.json'

// Ship the CLI and editable game together without workspace links or build output.
const stage = mkdtempSync(join(tmpdir(), 'naivemation-pack-'))
try {
  const { version, license, type, engines } = manifest
  const name = 'naivemation'
  const dependencies = Object.fromEntries(
    Object.entries(manifest.dependencies).filter(([, spec]) => !spec.startsWith('workspace:')),
  )
  const pkg = {
    name,
    version,
    license,
    type,
    engines,
    dependencies,
    bin: { [name]: './bin/' + name, nam: './packages/cli/src/index.ts' },
  }
  writeFileSync(join(stage, 'package.json'), JSON.stringify(pkg, null, 2))
  const generated = new Set(
    [
      'examples/skit/public/models',
      'examples/flair/public/models',
      'examples/studio/public/models',
      'examples/elevator/public/models',
      'examples/show/public/models',
      'examples/episode/public/models',
      'examples/episode/public/fonts',
      'examples/humanoid/public/models/stamp.glb',
    ].map((path) => resolve(path)),
  )
  for (const path of [
    'bin',
    'packages/cli/src',
    'packages/cli/art',
    'packages/engine',
    'packages/stage',
    'tsconfig.json',
    ...templateFiles.map((file) => join('games/freeze', file)),
    'packages/game',
    'skills',
    'examples',
    'README.md',
    'ASSETS.md',
    'LICENSE',
  ]) {
    cpSync(path, join(stage, path), {
      recursive: true,
      filter: (file) =>
        !generated.has(resolve(file)) &&
        !['node_modules', 'dist', '.scratch', '.DS_Store', 'bun.lock'].includes(basename(file)) &&
        !/^\.env(?:\.|$)/.test(basename(file)),
    })
  }
  writeFileSync(
    join(stage, 'packages/cli/package.json'),
    JSON.stringify({ ...manifest, dependencies }, null, 2),
  )
  const result = Bun.spawnSync([process.execPath, 'pm', 'pack', '--destination', process.cwd()], {
    cwd: stage,
    stdout: 'inherit',
    stderr: 'inherit',
  })
  process.exitCode = result.exitCode
} finally {
  rmSync(stage, { recursive: true, force: true })
}
