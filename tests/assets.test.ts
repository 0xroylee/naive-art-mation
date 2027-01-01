import { expect, test } from 'bun:test'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Effect } from 'effect'
import { assets } from '../packages/cli/src/nam/assets.ts'

const fixture = join(import.meta.dir, '../games/freeze')
const run = (root: string, command: 'doctor' | 'pack' | 'cast' = 'doctor', args: string[] = []) =>
  Effect.runPromise(assets(command, root, args))

test('missing inputs and unknown cast members fail before touching public files', async () => {
  const root = mkdtempSync(join(tmpdir(), 'nam-assets-'))
  try {
    await expect(run(root)).rejects.toThrow('receipt.json')
    await expect(run(root, 'pack')).rejects.toThrow('mei.glb')
    await expect(run(root, 'cast', ['unknown'])).rejects.toThrow('mei')
  } finally {
    rmSync(root, { recursive: true })
  }
})

test('doctor decodes both packed rigs and catches rig and receipt drift', async () => {
  const root = mkdtempSync(join(tmpdir(), 'nam-assets-'))
  try {
    cpSync(join(fixture, 'public'), join(root, 'public'), { recursive: true })
    const receipt = join(root, 'receipt.json')
    cpSync(join(fixture, 'receipt.json'), receipt)
    await expect(run(root)).resolves.toMatchObject({ bytes: 385340 })
    const file = join(root, 'public/mei.glb')
    const bytes = readFileSync(file)
    writeFileSync(file, Buffer.from(bytes.toString('latin1').replace('gaze_l', 'gaze_x'), 'latin1'))
    await expect(run(root)).rejects.toThrow('gaze_l')
    writeFileSync(
      file,
      Buffer.from(bytes.toString('latin1').replace('eyeBlinkLeft', 'eyeBlinkLost'), 'latin1'),
    )
    await expect(run(root)).rejects.toThrow('eyeBlinkLeft')
    const damaged = Buffer.from(bytes)
    const end = 20 + bytes.readUInt32LE(12)
    const metadata = JSON.parse(bytes.toString('utf8', 20, end))
    const stream = metadata.bufferViews.find((view: { extensions?: unknown }) => view.extensions).extensions
      .EXT_meshopt_compression
    damaged[end + 8 + stream.byteOffset] = 0
    writeFileSync(file, damaged)
    await expect(run(root)).rejects.toThrow(/Malformed|buffer/i)
    writeFileSync(file, Buffer.alloc(400000))
    await expect(run(root)).rejects.toThrow('budget')
    writeFileSync(file, bytes)
    cpSync(join(root, 'public'), join(root, '.scratch/cast'), { recursive: true })
    await expect(run(root, 'pack')).rejects.toThrow('Run cast first')
    await expect(run(root)).resolves.toMatchObject({ bytes: 385340 })
    const data = JSON.parse(readFileSync(receipt, 'utf8'))
    data.mei.sha256 = '0'.repeat(64)
    writeFileSync(receipt, JSON.stringify(data))
    await expect(run(root)).rejects.toThrow('SHA-256')
    data.mei.sha256 = 'bad'
    writeFileSync(receipt, JSON.stringify(data))
    await expect(run(root)).rejects.toThrow('sha256')
  } finally {
    rmSync(root, { recursive: true })
  }
})
