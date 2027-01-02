import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { build } from 'vite'
import manifest from '../../package.json'

function run(cwd: string, ...args: string[]) {
  return execFileSync(process.execPath, args, { cwd, encoding: 'utf8' }).trim()
}

export function digest(file: string) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

export function pack(out: string) {
  const cwd = resolve('packages/puppet')
  run(cwd, 'run', 'build')
  const archive = resolve(out, 'candidate.tgz')
  run(cwd, 'pm', 'pack', '--ignore-scripts', '--filename', archive, '--quiet')
  return archive
}

// Keep the consumer entirely outside the checkout, including during resolution.
// Use the same consumer sources and the same Three.js version for both archives.
export async function prepare(archive: string, out: string) {
  const root = mkdtempSync(join(tmpdir(), 'naiveit-sdk-bench-'))
  try {
    cpSync('scripts/bench/consumer', root, { recursive: true })
    const consumer = createHash('sha256')
    for (const name of readdirSync(root).toSorted()) consumer.update(name).update(digest(join(root, name)))
    cpSync(archive, join(root, 'sdk.tgz'))
    const dependencies = { three: manifest.devDependencies.three, '@naiveit/puppet': 'file:./sdk.tgz' }
    writeFileSync(join(root, 'package.json'), JSON.stringify({ private: true, type: 'module', dependencies }))
    run(root, 'install', '--ignore-scripts', '--lockfile-only')
    run(root, 'install', '--ignore-scripts', '--frozen-lockfile')
    const modules = realpathSync(join(root, 'node_modules')) + sep
    for (const name of Object.keys(dependencies)) {
      if (!realpathSync(Bun.resolveSync(name, root)).startsWith(modules))
        throw Error('Non-local import: ' + name)
    }
    const identity = { archive: digest(archive), three: dependencies.three, consumer: consumer.digest('hex') }
    await build({
      define: { __BENCH_BUILD__: JSON.stringify(identity) },
      root,
      base: './',
      configFile: false,
      publicDir: false,
      logLevel: 'error',
      build: { outDir: resolve(out, 'dist'), emptyOutDir: true },
    })
    return { dir: out, name: archive.split(sep).at(-1), ...identity }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

export type Build = Awaited<ReturnType<typeof prepare>>
