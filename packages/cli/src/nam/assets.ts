import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { Context, Effect, Layer, Schema } from 'effect'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const fileSchema = Schema.Struct({
  joints: Schema.Int.check(Schema.isGreaterThan(0)),
  bytes: Schema.Int.check(Schema.isGreaterThan(0)),
  sha256: Schema.String.check(Schema.isPattern(/^[a-f0-9]{64}$/)),
})
const receiptSchema = Schema.Struct({ version: Schema.Literal(1), mei: fileSchema, hand: fileSchema })
const members = ['mei', 'hand'] as const
type Member = (typeof members)[number]
const blender =
  process.env.BLENDER || Bun.which('blender') || '/Applications/Blender.app/Contents/MacOS/Blender'
const extensions = join(homedir(), 'Library/Application Support/Blender/5.3/extensions')
const data = process.env.MPFB_DATA || join(extensions, '.user/user_default/mpfb/data')

function installed(name: string) {
  try {
    return existsSync(require.resolve(name))
  } catch {
    return false
  }
}

function tools() {
  const files = [
    'hair/long01/long01.mhclo',
    'clothes/female_casualsuit01/female_casualsuit01.mhclo',
    'eyes/high-poly/high-poly.mhclo',
    'eyebrows/eyebrow001/eyebrow001.mhclo',
    'teeth/teeth_base/teeth_base.mhclo',
    'tongue/tongue01/tongue01.mhclo',
    'skins/onlytheghosts_young_eurasian_female/onlytheghosts_young_eurasian_female.mhmat',
    'skins/young_asian_male/young_asian_male.mhmat',
    'targets/faceunits/eyeBlinkLeft.target',
  ]
  return {
    blender: existsSync(blender),
    mpfb: existsSync(join(extensions, 'user_default/mpfb/blender_manifest.toml')),
    missingData: files.filter((file) => !existsSync(join(data, file))),
    ffmpeg: !!Bun.which('ffmpeg'),
    gltfpack: installed('gltfpack/cli.js'),
    sharp: installed('sharp'),
  }
}

function cast(root: string, args: string[]) {
  assert(
    args.length === 0 || (args.length === 1 && (args[0] === 'mei' || args[0] === 'hand')),
    'Usage: cast [mei|hand]',
  )
  assert(existsSync(blender), 'Install Blender 5.3 with MPFB 2.0.18 or set BLENDER')
  const dir = resolve(root, '.scratch/cast')
  mkdirSync(dir, { recursive: true })
  const selected = members.filter((name) => !args.length || args[0] === name)
  for (const name of selected) {
    const script = join(import.meta.dir, '../../art', name === 'mei' ? 'cast.py' : 'hand.py')
    const output = join(dir, name + '.glb')
    execFileSync(blender, ['--background', '--python-exit-code', '1', '--python', script, '--', output], {
      stdio: ['ignore', 2, 2],
    })
    assert(existsSync(output), 'Blender failed to export ' + output)
  }
  return { dir, selected }
}
type Operation = (root: string) => Promise<unknown>
class Doctor extends Context.Service<Doctor, { run: Operation }>()('nam/Doctor') {}
class Pack extends Context.Service<Pack, { run: Operation }>()('nam/Pack') {}
export function assets(command: 'doctor' | 'pack' | 'cast', root: string, args: string[]) {
  if (command === 'cast') return Effect.try({ try: () => cast(root, args), catch: (error) => error })
  return Effect.gen(function* () {
    const service = command === 'doctor' ? yield* Doctor : yield* Pack
    return yield* Effect.tryPromise({ try: () => service.run(root), catch: (error) => error })
  }).pipe(
    Effect.provide(Layer.merge(Layer.succeed(Doctor, { run: doctor }), Layer.succeed(Pack, { run: pack }))),
  )
}

type Stream = {
  byteOffset: number
  byteLength: number
  byteStride: number
  count: number
  mode: string
  filter?: string
}
type Model = {
  extensionsRequired?: string[]
  bufferViews: { byteOffset: number; byteLength: number; extensions?: { EXT_meshopt_compression?: Stream } }[]
  buffers: { byteLength: number }[]
  images: { name: string; bufferView: number; mimeType: string }[]
  meshes: {
    name: string
    extras?: { targetNames?: string[] }
    primitives: { material: number; targets?: unknown[] }[]
  }[]
  materials: { name: string }[]
  nodes: { name: string }[]
  skins: { joints: number[] }[]
}
function parse(file: Buffer) {
  assert(
    file.length >= 28 &&
      file.toString('ascii', 0, 4) === 'glTF' &&
      file.readUInt32LE(4) === 2 &&
      file.readUInt32LE(8) === file.length,
    'Invalid GLB header',
  )
  const end = 20 + file.readUInt32LE(12)
  assert(
    file.toString('ascii', 16, 20) === 'JSON' &&
      file.toString('ascii', end + 4, end + 8) === 'BIN\0' &&
      file.readUInt32LE(end) === file.length - end - 8,
    'Invalid GLB chunks',
  )
  const doc: Model = JSON.parse(file.toString('utf8', 20, end))
  return { doc, bin: file.subarray(end + 8), end }
}

const joints = ['Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']
for (const side of ['l', 'r']) {
  for (const bone of ['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball'])
    joints.push(bone + '_' + side)
  for (const finger of ['index', 'middle', 'pinky', 'ring', 'thumb'])
    for (const segment of ['01', '02', '03']) joints.push([finger, segment, side].join('_'))
}
const face = [
  'browInnerUp',
  'eyeBlinkLeft',
  'eyeBlinkRight',
  'eyeWideLeft',
  'eyeWideRight',
  'jawOpen',
  'mouthSmileLeft',
  'mouthSmileRight',
  'mouthUpperUpLeft',
  'mouthUpperUpRight',
]
function inspect(name: Member, file: Buffer) {
  const { doc, bin } = parse(file)
  assert(
    doc.extensionsRequired?.includes('EXT_meshopt_compression'),
    'Missing Meshopt compression in ' + name,
  )
  let decoded = 0
  for (const view of doc.bufferViews) {
    const s = view.extensions?.EXT_meshopt_compression
    if (!s) continue
    assert(
      s.byteOffset >= 0 &&
        s.byteOffset + s.byteLength <= bin.length &&
        s.count * s.byteStride === view.byteLength &&
        view.byteLength <= 16 * 1024 * 1024,
      'Invalid Meshopt stream in ' + name,
    )
    MeshoptDecoder.decodeGltfBuffer(
      new Uint8Array(view.byteLength),
      s.count,
      s.byteStride,
      bin.subarray(s.byteOffset, s.byteOffset + s.byteLength),
      s.mode,
      s.filter,
    )
    decoded++
  }
  assert(decoded, 'Missing Meshopt streams in ' + name)
  const bones = doc.skins[0].joints.map((i) => doc.nodes[i].name)
  const expected = name === 'mei' ? [...joints, 'gaze_l', 'gaze_r'] : [...joints]
  assert.deepEqual(bones.toSorted(), expected.toSorted())
  if (name === 'mei') {
    for (const label of ['base', 'teeth_base', 'tongue01']) {
      const mesh = doc.meshes.find((m) => m.name === label)
      assert(mesh, 'Missing mesh ' + label)
      const targets = label === 'base' ? face : ['jawOpen']
      assert.deepEqual(mesh.extras?.targetNames, targets)
      assert.equal(mesh.primitives[0].targets?.length, targets.length)
    }
  }
  return { joints: bones.length, bytes: file.length, sha256: createHash('sha256').update(file).digest('hex') }
}

async function measure(mei: Buffer, hand: Buffer) {
  assert(mei.length + hand.length < 400000, 'GLB budget exceeded (400000 bytes)')
  await MeshoptDecoder.ready
  return { version: 1, mei: inspect('mei', mei), hand: inspect('hand', hand) }
}
async function doctor(root: string) {
  const expected = Schema.decodeUnknownSync(receiptSchema)(
    JSON.parse(readFileSync(join(root, 'receipt.json'), 'utf8')),
  )
  const read = (name: Member) => readFileSync(join(root, 'public', name + '.glb'))
  const receipt = await measure(read('mei'), read('hand'))
  for (const name of members) {
    assert.equal(receipt[name].joints, expected[name].joints, 'Joint count mismatch for ' + name)
    assert.equal(receipt[name].bytes, expected[name].bytes, 'Size mismatch for ' + name)
    assert.equal(receipt[name].sha256, expected[name].sha256, 'SHA-256 mismatch for ' + name)
  }
  return { bytes: receipt.mei.bytes + receipt.hand.bytes, receipt, tools: tools() }
}
const padding = (size: number, fill = 0) => Buffer.alloc((4 - (size % 4)) % 4, fill)

async function compress(dir: string, name: Member) {
  const input = join(dir, name + '.glb')
  const { doc: source } = parse(readFileSync(input))
  assert(!source.extensionsRequired?.includes('EXT_meshopt_compression'), 'Run cast first: ' + input)
  const sharp = (await import('sharp')).default
  const output = join(dir, name + '.packed.glb')
  const [precision, ratio] = name === 'mei' ? ['12', '0.85'] : ['13', '0.8']
  execFileSync(process.execPath, [
    require.resolve('gltfpack/cli.js'),
    '-i',
    input,
    '-o',
    output,
    '-cc',
    '-kn',
    '-km',
    '-ke',
    '-vp',
    precision,
    '-vt',
    '10',
    '-vn',
    '7',
    '-si',
    ratio,
  ])
  const glb = readFileSync(output)
  const { doc, bin, end } = parse(glb)
  // gltfpack keeps named nodes but drops the mesh labels.
  for (const mesh of doc.meshes) {
    const material = doc.materials[mesh.primitives[0].material].name
    const original = source.meshes.find((m) => source.materials[m.primitives[0].material].name === material)
    assert(original, 'Unknown material ' + material)
    mesh.name = original.name
    assert.deepEqual(mesh.extras?.targetNames, original.extras?.targetNames)
  }

  // This gltfpack version writes embedded JPEGs before the compressed streams.
  const textures = []
  let oldSize = 0
  let newSize = 0
  for (const image of doc.images) {
    const view = doc.bufferViews[image.bufferView]
    assert.equal(view.byteOffset, oldSize)
    assert.equal(image.mimeType, 'image/jpeg')
    const jpeg = bin.subarray(oldSize, oldSize + view.byteLength)
    oldSize += jpeg.length + padding(jpeg.length).length
    const width = /teeth|tongue/.test(image.name) ? 128 : /suit/.test(image.name) ? 320 : 512
    const bytes = await sharp(jpeg).resize({ width }).jpeg({ quality: 75, mozjpeg: true }).toBuffer()
    const pad = padding(bytes.length)
    textures.push(bytes, pad)
    view.byteOffset = newSize
    view.byteLength = bytes.length
    newSize += bytes.length + pad.length
  }
  for (const view of doc.bufferViews) {
    const stream = view.extensions?.EXT_meshopt_compression
    if (stream) stream.byteOffset += newSize - oldSize
  }
  const binary = Buffer.concat([...textures, bin.subarray(oldSize)])
  doc.buffers[0].byteLength = binary.length
  const metadata = Buffer.from(JSON.stringify(doc))
  const header = glb.subarray(0, 20)
  const binHeader = glb.subarray(end, end + 8)
  const pad = padding(metadata.length, 32)
  header.writeUInt32LE(metadata.length + pad.length, 12)
  binHeader.writeUInt32LE(binary.length)
  const result = Buffer.concat([header, metadata, pad, binHeader, binary])
  result.writeUInt32LE(result.length, 8)

  return result
}

async function pack(root: string) {
  const dir = join(root, '.scratch/cast')
  const mei = await compress(dir, 'mei')
  const hand = await compress(dir, 'hand')
  const receipt = await measure(mei, hand)
  mkdirSync(join(root, 'public'), { recursive: true })
  writeFileSync(join(root, 'public/mei.glb'), mei)
  writeFileSync(join(root, 'public/hand.glb'), hand)
  writeFileSync(join(root, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n')
  return receipt
}
