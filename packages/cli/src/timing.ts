export function timing(intervals: number[], elapsedMs: number) {
  const sorted = intervals.toSorted((a, b) => a - b)
  const frames = sorted.length
  const percentile = (p: number) => sorted[Math.ceil(frames * p) - 1] ?? null
  return {
    frames,
    fps: (frames * 1000) / elapsedMs,
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    over25ms: sorted.filter((ms) => ms > 25).length,
  }
}
