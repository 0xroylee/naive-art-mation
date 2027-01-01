import { test, expect } from 'bun:test'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { budget, create } from '../packages/cli/src/nam/project.ts'
import { stops, luminance } from '../packages/cli/src/nam/mobile.ts'

test('create preserves existing projects, budget counts all files', () => {
  const root = mkdtempSync(join(tmpdir(), 'nam-check-'))
  try {
    writeFileSync(join(root, 'index.html'), 'kept')
    expect(() => create(root)).toThrow('empty')
    expect(budget(root).raw).toBe(4)
    writeFileSync(join(root, 'extra.bin'), randomBytes(505000))
    expect(() => budget(root)).toThrow('budget')
  } finally {
    rmSync(root, { recursive: true })
  }
})
test('stop measurement rejects empty boxes and keeps true black finite', async () => {
  expect(stops(0, 0)).toBe(0)
  expect(stops(0.8, 0.1)).toBe(3)
  await expect(luminance(Buffer.alloc(0), { x: 0, y: 0, width: 0, height: 10 })).rejects.toThrow(
    'Invalid region',
  )
})
