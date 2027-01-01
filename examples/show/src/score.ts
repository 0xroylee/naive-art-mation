export const bpm = 80
const beatMs = 60_000 / bpm
const cues = { waiting: 0, offer: 1.75, handoff: 3, raise: 5.5, bow: 7.4 } as const
export type Beat = keyof typeof cues
export const beats = Object.keys(cues) as Beat[]
export const durationMs = 8 * beatMs
export const at = (beat: Beat) => cues[beat] * beatMs

function ease(time: number, from: number, to: number) {
  const t = Math.max(0, Math.min(1, (time - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

export function sample(timeMs: number) {
  const t = Math.max(0, Math.min(8, timeMs / beatMs))
  const offer = ease(t, 0.55, cues.offer)
  const meet = ease(t, 1.75, cues.handoff)
  const release = ease(t, 3.32, 4.3)
  const lift = ease(t, 4.05, cues.raise)
  const bow = ease(t, 6.65, 7.28) - ease(t, 7.4, 7.98)
  const x = -0.238 + offer * 0.238 + lift * 0.095
  const y = 0.754 + offer * 0.207 + lift * 0.422
  let beat: Beat = 'waiting'
  for (const cue of beats) if (t >= cues[cue]) beat = cue
  return { t, beat, meet, release, lift, bow, star: { x, y } }
}
