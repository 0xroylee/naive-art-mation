// Compare the packed SDK in a standalone Vite app. Run from the checkout root.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { requireTime } from './bench/budget.ts'
import { digest, pack, prepare } from './bench/build.ts'
import { capacity, type Path } from './bench/metrics.ts'
import { capture, trial, type Config } from './bench/play.ts'
import { phoneReport } from './bench/phone-report.ts'
import { report } from './bench/report.ts'

const {
  values: v,
  positionals: [task, ...extra],
} = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: {
    base: { type: 'string' },
    count: { type: 'string' },
    'lod-fps': { type: 'string' },
    'shared-poses': { type: 'string' },
    max: { type: 'string' },
    cycles: { type: 'string' },
    seconds: { type: 'string' },
    pairs: { type: 'string' },
    seed: { type: 'string' },
    model: { type: 'string' },
    'memory-mib': { type: 'string' },
    confirm: { type: 'boolean' },
    check: { type: 'boolean' },
    rig: { type: 'boolean' },
    batch: { type: 'boolean' },
    shadows: { type: 'boolean' },
  },
})
if (v.shadows && (v.rig || !['crowd', 'compare'].includes(task)))
  throw Error('Use --shadows with crowd or compare without --rig.')
if (task === 'phone-report' && extra.length === 1) {
  const result = phoneReport(await Bun.file(extra[0]).json())
  console.log(JSON.stringify(result, null, 2))
  if (result.stalled || result.contextLost) process.exitCode = 1
  process.exit(process.exitCode ?? 0)
}
if (task === 'report' && extra.length === 1) {
  report(extra[0])
  console.log(join(extra[0], 'report.md'))
  process.exit(0)
}
if (
  !['rig', 'crowd', 'lifecycle', 'compare', 'capacity', 'target', 'smoke', 'phone', 'mobile-test'].includes(
    task,
  ) ||
  extra.length
)
  throw Error(
    'Usage: bun run bench rig|crowd|lifecycle|compare|capacity|target|smoke|phone|mobile-test [options] or bench report <folder> or bench phone-report <export.json>',
  )
function integer(value: string | undefined, fallback: number, limit = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return fallback
  const n = Number(value)
  if (!Number.isSafeInteger(n) || n < 1 || n > limit)
    throw Error('Expected a positive integer up to ' + limit)
  return n
}
const seconds = integer(
  v.seconds,
  task === 'target' ? 180 : task === 'smoke' ? 5 : task === 'capacity' ? 10 : 30,
)
if (seconds % 5 || (v.model && !['biped', 'stout'].includes(v.model)))
  throw Error('Expected a multiple of 5 seconds and model biped or stout')
if (v.confirm)
  throw Error(
    'Long confirmation exceeds the 15-minute limit. Use bench target --count N --check for two fixed loads.',
  )
if (
  (v.rig && task !== 'compare') ||
  (v.batch && task !== 'compare' && task !== 'crowd') ||
  (v.rig && v.batch) ||
  (v.base && !['compare', 'capacity', 'target'].includes(task))
)
  throw Error(
    'Use --rig for compare, --batch for crowd or compare and --base for compare, target or capacity.',
  )
const rig = task === 'rig' || v.rig
const count = integer(v.count, rig ? 8 : task === 'smoke' ? 4 : 64, 8192)
if (task === 'target' && (v.count === undefined || count * 10 > 8192 || seconds < 10))
  throw Error('Use target --count 1..819 and at least 10 seconds per load.')
const shared = integer(v['shared-poses'], 0, count - 1)
if (shared && !v.batch) throw Error('Use --shared-poses with compare --batch or crowd --batch.')
const lodFps = integer(v['lod-fps'], 0, 30)
if (lodFps && (!v.batch || shared || count < 2))
  throw Error('Use --lod-fps with compare --batch or crowd --batch, at least two actors and no shared poses.')
const max = integer(v.max, 256, 8192)
const pairs = integer(v.pairs, 3)
const settings: Config = {
  mode: rig ? 'rig' : 'crowd',
  path: v.batch ? 'batch' : 'ordinary',
  count,
  seconds,
  cycles: integer(v.cycles, task === 'smoke' ? 10 : 100),
  model: v.model === 'stout' ? 'stout' : 'biped',
  seed: integer(v.seed, 9717),
  warmup: task === 'smoke' ? 2 : 5,
  shared,
  shadows: !!v.shadows,
  lodFps,
  lod: task === 'crowd' && lodFps > 0,
  reuse: task === 'crowd' && shared > 0,
  ceilingMiB: integer(v['memory-mib'], 128),
}
const loadSeconds = settings.seconds + settings.warmup
const loads =
  task === 'compare' ? 2 * pairs : task === 'target' || task === 'capacity' ? 2 : task === 'smoke' ? 3 : 1
if (!['lifecycle', 'phone', 'mobile-test'].includes(task)) requireTime(loadSeconds * loads)
const out = join('.scratch/bench', String(Date.now()))
mkdirSync(out, { recursive: true })
console.log('Reports in ' + out)
const save = (name: string, data: unknown) =>
  writeFileSync(join(out, name), JSON.stringify(data, null, 2) + '\n')
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const sources = git(
  'ls-files',
  '-co',
  '--exclude-standard',
  '--',
  'packages/cli/src/browser.ts',
  'packages/cli/src/story-browser.ts',
  'packages/cli/src/timing.ts',
  'packages/puppet/src',
  'packages/stage/src',
  'packages/puppet/package.json',
  'scripts/bench',
  'scripts/benchmark.ts',
  'scripts/soak-gates.ts',
  'scripts/soak-monitor.ts',
  'bun.lock',
).split('\n')
const files = Object.fromEntries(sources.filter(Boolean).map((f) => [f, digest(f)]))
const candidate = await prepare(pack(out), join(out, 'candidate'))
const baseline = v.base ? await prepare(v.base, join(out, 'base')) : candidate
save('manifest.json', {
  task,
  settings,
  options: v,
  bun: Bun.version,
  revision: git('rev-parse', 'HEAD'),
  sourceHash: createHash('sha256').update(JSON.stringify(files)).digest('hex'),
  files,
  baseline,
  candidate,
})
if (task === 'mobile-test') {
  const { verifyPhone } = await import('./bench/verify-phone.ts')
  await verifyPhone(candidate.dir, (data, engine) => {
    save('phone-' + engine + '.json', data)
    save('phone-' + engine + '-summary.json', phoneReport(data))
  })
  console.log('Chromium and WebKit passed touch playback, export and freeze checks')
  process.exit(0)
}
if (task === 'phone') {
  console.log('Static phone build in ' + join(candidate.dir, 'dist') + ' (open with ?phone=1)')
  process.exit(0)
}

const browser = await chromium.launch({
  channel: 'chromium',
  args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-gpu'],
})
let serial = 0
async function run(label: string, config: Config, useBase = false) {
  if (config.mode !== 'lifecycle') requireTime(config.seconds + config.warmup)
  const log = String(++serial).padStart(3, '0') + '-' + label + '.jsonl'
  const result = await trial(
    browser,
    useBase ? baseline : candidate,
    config,
    join(out, log),
    task === 'capacity' || task === 'target',
  )
  const playable = 'frames' in result
  const pacing = !playable || result.pacing
  const pass = !result.failures.length && pacing
  console.log(
    log,
    playable ? result.fps.toFixed(1) + ' FPS, ' + result.maxCalls + ' peak draws' : result.cycles + ' cycles',
    result.failures,
    pacing ? '' : 'slow',
    playable && result.stoppedEarly ? 'stopped after ' + result.measuredSeconds.toFixed(1) + 's' : '',
  )
  // An expected saturation point is data, not a failed benchmark command.
  if (task !== 'capacity' && (result.failures.length || (v.check && !pacing))) process.exitCode = 1
  if (
    task === 'capacity' &&
    result.failures.some((f) => !['memory ceiling', 'retained heap', 'retained backing storage'].includes(f))
  )
    throw Error(result.failures.join(', '))
  return pass
}

const pixels = (img: Buffer) => sharp(img).removeAlpha().raw().toBuffer()
async function match() {
  const records = []
  for (const ms of [0, 913, 2447]) {
    const config = {
      ...settings,
      count:
        task === 'capacity' ? Math.min(16, max) : task === 'target' ? Math.min(count, 16) : settings.count,
    }
    const a = await capture(browser, baseline, config, ms)
    const b = await capture(
      browser,
      candidate,
      { ...config, path: rig ? 'ordinary' : 'batch', reuse: shared > 0, lod: lodFps > 0 },
      ms,
    )
    const x = await pixels(a.image),
      y = await pixels(b.image)
    let changed = 0
    for (let i = 0; i < x.length; i += 3)
      if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 15)
        changed++
    for (const [side, frame] of [
      ['base', a],
      ['candidate', b],
    ] as const)
      writeFileSync(join(out, side + '-' + ms + '.png'), frame.image)
    const fraction = changed / (x.length / 3)
    records.push({ ms, fraction, base: a.pose, candidate: b.pose })
    save('poses.json', records)
    if (!rig && !v.batch && b.pose.calls >= a.pose.calls) throw Error('Batch did not reduce draw calls')
    if (
      a.pose.poseHash !== b.pose.poseHash ||
      !a.pose.triangles ||
      a.pose.triangles !== b.pose.triangles ||
      a.pose.width !== b.pose.width ||
      a.pose.height !== b.pose.height ||
      fraction > 0.001
    )
      throw Error('Matched pose or geometry differs at ' + ms + 'ms')
  }
  if (new Set(records.map((r) => r.base.poseHash)).size < 2) throw Error('No change across sampled poses')
}

try {
  if (task === 'compare' || task === 'smoke' || task === 'capacity' || task === 'target') await match()
  if (task === 'target') {
    const ordinary = await run('target-ordinary', settings, true)
    const batch = await run('target-batch', { ...settings, path: 'batch', count: count * 10 })
    const result = {
      ordinary: { count, passed: ordinary },
      batch: { count: count * 10, passed: batch },
      seconds,
      confirmed: false,
    }
    save('target.json', result)
    console.log('Fixed loads only. Sustained capacity is unverified.', result)
  }
  if (task === 'lifecycle' || task === 'smoke')
    await run('lifecycle', { ...settings, mode: 'lifecycle', count: 2 })
  if (task === 'crowd') await run('crowd-' + settings.path, settings)
  if (task === 'rig' || task === 'smoke') await run('rig', { ...settings, mode: 'rig' })
  if (task === 'compare' || task === 'smoke') {
    for (let i = 1; i <= (task === 'smoke' ? 1 : pairs); i++) {
      for (const isBase of i % 2 ? [true, false] : [false, true]) {
        await run(
          'pair-' + i + '-' + (isBase ? 'reference' : 'candidate'),
          {
            ...settings,
            path: isBase ? settings.path : rig ? 'ordinary' : 'batch',
            lod: !isBase && lodFps > 0,
            reuse: !isBase && shared > 0,
          },
          isBase,
        )
      }
    }
  }
  if (task === 'capacity') {
    const sweep = async (path: Path) =>
      capacity(max, (actors) =>
        run(path + '-probe-' + actors, { ...settings, count: actors, path }, path === 'ordinary'),
      )
    const ordinary = await sweep('ordinary')
    const batch = await sweep('batch')
    const ratio =
      ordinary.capped || batch.capped || !ordinary.count || !batch.count ? null : batch.count / ordinary.count
    const result = { ordinary, batch, ratio }
    console.log(result)
    save('capacity.json', result)
    if (v.check && (!ordinary.count || !batch.count || batch.count < ordinary.count)) process.exitCode = 1
  }
} finally {
  await browser.close()
  const regressions = report(out)
  if (regressions.length) {
    console.warn('Regressions against the reference archive', regressions)
    if (v.check) process.exitCode = 1
  }
}
