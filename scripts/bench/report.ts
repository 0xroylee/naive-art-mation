import { regressions, type Pair } from './metrics.ts'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Config, Result } from './play.ts'

const decimal = (n: number | null) => (n === null ? '—' : n.toFixed(2))
const mib = (n: number) => decimal(n / 1048576)
export function report(dir: string) {
  const lines = [
    '# Packed Puppet SDK measurements',
    '',
    'Each row uses a fresh browser page. Memory values are in MiB after collection. Browser task, pose and IK times are in milliseconds per frame. Pose time includes IK. Canvas dimensions are backing pixels. Draws include all passes. Triangle counts are per frame, split by camera and shadow map. See the JSON Lines files for per-window samples and the run manifest for build identities.',
    '',
    '| Trial | Canvas | Actors | FPS | Worst 10 s | p95 ms | Draws | Camera triangles | Shadow triangles | Tasks | Pose | IK | JS heap | Backing | Heap change | Checks |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
  ]
  const trials = []
  for (const file of readdirSync(dir)
    .filter((n) => n.endsWith('.jsonl'))
    .toSorted()) {
    const rows = readFileSync(join(dir, file), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    const config: Config = rows[0].config
    const result: Result | undefined = rows.at(-1)?.result
    const label = '[' + file.slice(0, -6) + '](' + file + ')'
    if (!result) {
      lines.push('| ' + label + ' | ' + '— | '.repeat(14) + 'Incomplete |')
      continue
    }
    trials.push({ file, config, result })
    const { end, base, failures } = result
    const values =
      'frames' in result
        ? [
            config.count,
            ...[
              result.fps,
              result.lowest10sFps,
              result.p95,
              result.meanCalls,
              result.triangles - (result.shadowTriangles ?? 0),
              result.shadowTriangles ?? 0,
              result.taskMsPerFrame ?? null,
              result.poseMs,
              result.ikMs,
            ].map(decimal),
          ]
        : [result.cycles + ' cycles', ...Array(9).fill('—')]
    const checks = [...failures]
    if ('pacing' in result && !result.pacing) checks.push('frame pacing')
    if ('stoppedEarly' in result && result.stoppedEarly)
      checks.push('stopped after ' + decimal(result.measuredSeconds) + ' s of ' + config.seconds + ' s')
    lines.push(
      '| ' +
        [
          label,
          result.device.width + ' × ' + result.device.height,
          ...values,
          mib(end.heap),
          mib(end.buffers),
          mib(end.heap - base.heap),
          checks.join(', ') || 'Pass',
        ].join(' | ') +
        ' |',
    )
  }
  if (trials.some(({ file }) => file.includes('-target-'))) {
    lines.push(
      '',
      'This check measures two fixed loads. The larger load has ten times as many actors. Maximum sustained capacity is unverified.',
    )
  }
  const shared = trials.find(({ config }) => config.shared)?.config.shared
  if (shared)
    lines.push(
      '',
      'This workload repeats ' +
        shared +
        ' authored pose phases. Only the candidate reuses snapshots. It is separate from independent-motion capacity.',
    )
  for (const { file, config, result } of trials) {
    if (!config.lod || !result || !('frames' in result)) continue
    const held = (100 * result.heldPoses) / (config.count * result.frames)
    lines.push(
      '',
      file +
        ' · Animation LOD at ' +
        config.lodFps +
        ' Hz for the back three quarters. ' +
        decimal(held) +
        '% of all actor poses held. Every actor still renders each frame. Matched images use exact seeks.',
    )
  }
  const pairs: Pair[] = []
  for (const a of trials) {
    const id = a.file.match(/-pair-(\d+)-(?:reference|ordinary)\.jsonl$/)?.[1]
    if (!id) continue
    const b = trials.find((t) => t.file.endsWith('-pair-' + id + '-candidate.jsonl'))
    if (!b || !('frames' in b.result) || !('frames' in a.result)) continue
    const { result: reference } = a,
      { result: candidate } = b
    if (a.config.path === b.config.path) pairs.push({ reference, candidate })
    lines.push(
      '',
      'Pair ' +
        id +
        ' · ' +
        (a.config.reuse ? 'reused poses' : a.config.path) +
        ' → ' +
        (b.config.lod ? 'animation LOD' : b.config.reuse ? 'reused poses' : b.config.path) +
        ' · Draws ' +
        decimal(reference.meanCalls) +
        ' → ' +
        decimal(candidate.meanCalls) +
        ', JS heap ' +
        mib(reference.end.heap) +
        ' → ' +
        mib(candidate.end.heap) +
        ' MiB.',
    )
  }
  const failures = regressions(pairs)
  if (failures.length) lines.push('', 'Regressions on the same path include ' + failures.join(', ') + '.')
  writeFileSync(join(dir, 'report.md'), lines.join('\n') + '\n')
  return failures
}
