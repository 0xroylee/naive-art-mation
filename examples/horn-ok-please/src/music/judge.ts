import type { ChartNote, Lane } from './songpack'
export interface Verdict extends ChartNote {
  index: number
  grade: 'excellent' | 'good' | 'miss'
  atMs: number
  wrong?: Lane
}
export type Score = (index: number) => ChartNote | undefined
export function judge(noteAt: Score) {
  let cursor = 0
  function advance(ms: number, limit = Infinity): Verdict[] {
    if (!Number.isFinite(ms)) throw RangeError('Invalid clock')
    const results: Verdict[] = []
    while (results.length < limit) {
      const note = noteAt(cursor)
      if (!note || ms <= note.ms + 110) break
      results.push({ ...note, index: cursor++, grade: 'miss', atMs: note.ms + 110 })
    }
    return results
  }
  function press(lane: Lane, ms: number) {
    const results = advance(ms)
    const note = noteAt(cursor)
    if (note && Math.abs(ms - note.ms) <= 110) {
      results.push({
        ...note,
        index: cursor++,
        atMs: ms,
        wrong: lane === note.lane ? undefined : lane,
        grade: lane !== note.lane ? 'miss' : Math.abs(ms - note.ms) <= 65 ? 'excellent' : 'good',
      })
    }
    return results
  }
  return { advance, press }
}
