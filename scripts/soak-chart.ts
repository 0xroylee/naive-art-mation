// Plot a completed playback log without running the benchmark again.
import { readFileSync, writeFileSync } from 'node:fs'
import { mib } from './soak-gates.ts'

export function playbackChart(log: string) {
  const [run, warm, ...rows] = log
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  const result = rows.pop()
  const windows = rows.filter((row) => 'elapsedMs' in row)
  if (
    !result?.summary ||
    !Number.isFinite(warm?.warmupSeconds) ||
    warm.warmupSeconds <= 0 ||
    !windows.length ||
    windows.length * 5 !== run.workloadSeconds ||
    windows.at(-1).elapsedMs !== result.summary.elapsedMs ||
    windows.reduce((n, w) => n + w.frames, 0) !== result.summary.frames
  )
    throw Error('Expected a complete playback log with five-second samples and a final summary')

  // TaskDuration is cumulative. Subtract the preceding reading, including the warm-up baseline.
  const data = windows.map((w, i) => {
    const previous = windows[i - 1] ?? warm
    if (w.frames <= 0 || w.elapsedMs <= (previous.elapsedMs ?? 0) || w.taskSeconds < previous.taskSeconds)
      throw Error('Missing or unordered playback samples')
    return {
      playback_s: warm.warmupSeconds + w.elapsedMs / 1000,
      frames: w.frames,
      fps: w.fps,
      p95_ms: w.p95,
      over_25_ms: w.over25ms,
      task_ms_per_frame: (1000 * (w.taskSeconds - previous.taskSeconds)) / w.frames,
      heap_mib: w.heap / mib,
      buffers_mib: w.buffers / mib,
      peak_draw_calls: w.maxCalls,
    }
  })
  if (data.some((row) => !Object.values(row).every(Number.isFinite))) throw Error('Invalid playback sample')
  const csv =
    [
      Object.keys(data[0]).join(','),
      ...data.map((row) =>
        Object.values(row)
          .map((n) => +n.toFixed(5))
          .join(','),
      ),
    ].join('\n') + '\n'

  const duration = data.at(-1)!.playback_s
  const step = [10, 30, 60, 120, 180].find((s) => s * 6 >= duration) ?? 180
  const end = Math.ceil(duration / step) * step
  const ticks = Array.from({ length: end / step + 1 }, (_, i) => i * step)
  const x = (s: number) => 66 + (730 * s) / end
  const panels = [
    { name: 'Frame rate', unit: 'FPS', key: 'fps', color: '#2F8F5B', floor: 55 },
    { name: 'Browser work', unit: 'ms/frame', key: 'task_ms_per_frame', color: '#1E2B4F', floor: 0 },
    { name: 'JavaScript heap', unit: 'MiB', key: 'heap_mib', color: '#C4301A', floor: 6 },
  ] as const
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 562" role="img" aria-labelledby="title desc">
<title id="title">Playback performance over time</title>
<desc id="desc">${warm.warmupSeconds} seconds of warm-up in yellow, followed by ${data.length} five-second samples. The lines stop at ${duration.toFixed(1)} seconds. Heap readings precede the final garbage collection.</desc>
<rect width="840" height="562" rx="18" fill="#FFF6E0"/>
<g font-family="Arial, sans-serif" font-size="18" fill="#1E2B4F">
${panels
  .map(({ name, unit, key, color, floor }, i) => {
    const values = data.map((row) => row[key])
    const low = Math.min(...values)
    const high = Math.max(...values)
    const bottom = Math.min(floor, Math.floor(low))
    const top = Math.max(bottom + 1, Math.ceil(high))
    const y = (n: number) => 131 - (75 * (n - bottom)) / (top - bottom)
    const points = values.map((value, j) => `${x(data[j].playback_s).toFixed(2)},${y(value).toFixed(2)}`)
    return `<g transform="translate(0 ${12 + i * 155})">
<circle cx="37" cy="21" r="8" fill="${color}"/>
<text x="56" y="29" font-size="23" font-weight="bold">${name}</text>
<text x="796" y="28" font-size="21" text-anchor="end">${low.toFixed(2)}–${high.toFixed(2)} ${unit}</text>
<rect x="66" y="46" width="${(x(warm.warmupSeconds) - 66).toFixed(2)}" height="95" fill="#FFC62E" opacity=".7"/>
<path stroke="#1E2B4F" opacity=".18" d="${ticks.map((t) => `M${x(t).toFixed(2)} 46v95`).join('')}M66 56h730M66 131h730"/>
<g text-anchor="end"><text x="55" y="62">${top}</text><text x="55" y="137">${bottom}</text></g>
<polyline fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${points.join(' ')}"/>
</g>`
  })
  .join('\n')}
<g text-anchor="middle">${ticks.map((t) => `<text x="${x(t).toFixed(2)}" y="491">${step >= 60 ? t / 60 : t}</text>`).join('')}</g>
<rect x="66" y="521" width="19" height="19" fill="#FFC62E" opacity=".7"/>
<text x="95" y="537">${warm.warmupSeconds} s warm-up</text>
<text x="796" y="537" text-anchor="end">Playback time (${step >= 60 ? 'minutes' : 'seconds'})</text>
</g>
</svg>
`
  return { csv, svg }
}

if (import.meta.main) {
  const file = Bun.argv[2]
  if (!file?.endsWith('.jsonl')) throw Error('Usage: bun scripts/soak-chart.ts path/to/flock.jsonl')
  const { csv, svg } = playbackChart(readFileSync(file, 'utf8'))
  writeFileSync(file.replace(/\.jsonl$/, '.csv'), csv)
  writeFileSync(file.replace(/\.jsonl$/, '.svg'), svg)
}
