export const beats = { tell: 1100, handoff: 1650, spill: 380 } as const

type Take = { at: number; kind: 'handoff' | 'spill' }
type Key = readonly [ms: number, value: number]

function track(time: number, keys: readonly Key[]) {
  for (let i = 1; i < keys.length; i++) {
    const [end, to] = keys[i]
    if (time > end) continue
    const [start, from] = keys[i - 1]
    const t = Math.max(0, (time - start) / (end - start))
    return from + (to - from) * t * t * (3 - 2 * t)
  }
  return keys[keys.length - 1][1]
}

export function pass(at: number): Take {
  return { at, kind: at >= beats.handoff ? 'handoff' : 'spill' }
}

export function sample(time: number, take: Take | null) {
  const reaction = take ? Math.max(0, time - take.at) : 0
  const early = take?.kind === 'spill'
  const late = take?.kind === 'handoff'
  const lead = early ? Math.min(time, take.at) : time
  return {
    gaze: track(lead, [
      [beats.tell, 0],
      [beats.tell + 180, 1],
    ]),
    head: track(lead, [
      [beats.tell + 200, 0],
      [beats.handoff, 1],
    ]),
    shoulder: track(lead, [
      [beats.tell + 280, 0],
      [beats.handoff, 1],
    ]),
    grip: late
      ? track(reaction, [
          [0, 0],
          [270, 1],
        ])
      : 0,
    flinch: early
      ? track(reaction, [
          [0, 0],
          [170, 1],
          [520, 0.2],
        ])
      : 0,
    spill: early
      ? track(reaction, [
          [0, 0],
          [beats.spill, 1],
        ])
      : 0,
    blink: early && reaction >= 95 && reaction < 200,
    wet: early && reaction >= beats.spill,
    finished: Boolean(take && reaction >= 620),
  }
}
