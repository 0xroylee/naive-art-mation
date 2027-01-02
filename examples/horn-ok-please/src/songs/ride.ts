import type { ChartNote, Lane, Song } from '../music/songpack'
export function rideSong(): Song {
  const step = 38376 // 2 beats at the measured tempo, in stereo frames
  const count = 74
  const beat = step / 96
  const gridMs = Array.from({ length: count * 2 }, (_, i) => 30 + i * beat)
  const notes: ChartNote[] = []
  function tap(i: number, lane: Lane, n = 1) {
    for (let k = 0; k < n; k++)
      notes.push({ ms: gridMs[i + 2 * k], lane, chain: n > 1 ? { step: k + 1, length: n } : undefined })
  }
  tap(0, 'right', 3)
  tap(6, 'left')
  tap(8, 'right')
  tap(10, 'left')
  tap(12, 'right')
  tap(14, 'horn')
  tap(16, 'left', 3)
  tap(22, 'horn')
  tap(24, 'right', 4)
  tap(32, 'left')
  tap(34, 'right')
  tap(36, 'left')
  tap(38, 'horn')
  // Four verse lines. Answer the two short calls with the horn.
  for (let verse = 0; verse < 4; verse++) {
    const i = 40 + 16 * verse
    const a = verse % 2 ? 'right' : 'left',
      b = verse % 2 ? 'left' : 'right'
    tap(i, a, 2)
    tap(i + 4, b)
    tap(i + 6, 'horn')
    tap(i + 8, a)
    tap(i + 10, 'horn')
    tap(i + 12, b, 2)
  }
  // Sustain through the break, then bring back the opening gesture.
  tap(104, 'left', 6)
  for (let j = 0; j < 4; j++) {
    const i = 116 + j * 8
    const a = j % 2 ? 'left' : 'right',
      b = j % 2 ? 'right' : 'left'
    if (j % 2 === 0) tap(i, a, 3)
    else {
      tap(i, a)
      tap(i + 2, b)
      tap(i + 4, a)
    }
    tap(i + 6, 'horn')
  }
  if (notes.length !== count || notes.some((n, i) => n.ms !== gridMs[2 * i]))
    throw Error('Chart is not on the section grid')
  return {
    wholeLoop: true,
    leadNotes: 3,
    matras: gridMs,
    gridMs,
    strokes: [],
    chart: notes,
    durationMs: (count * step) / 48,
  }
}
