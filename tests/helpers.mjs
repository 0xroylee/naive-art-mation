import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
export const bin = resolve('bin/naivemation')
export function temp(t) {
  const p = mkdtempSync(join(tmpdir(), 'naivemation-'))
  t.after(() => rmSync(p, { recursive: true, force: true }))
  return p
}
export function run(cwd, ...args) {
  return execFileSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8', stdio: 'pipe' })
}
export const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
