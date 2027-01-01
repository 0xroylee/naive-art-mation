export const duration = 15
export const warning = 0.8
export const radius = 0.235
const speed = 1.25

function interval(seed: number) {
  return 0.42 + ((seed >>> 0) / 2 ** 32) * 0.52
}

function roll(seed: number) {
  return (Math.imul(seed, 1664525) + 1013904223) >>> 0
}

export function round(seed: number) {
  seed = roll(roll(seed))
  return {
    phase: 'playing' as 'playing' | 'won' | 'lost',
    strike: null as { x: number; time: number } | null,
    seed,
    time: 0,
    score: 0,
    x: 0.5,
    goal: 0.5,
    target: null as number | null,
    next: interval(seed),
  }
}
export type Round = ReturnType<typeof round>

export function move(g: Round, x: number) {
  g.goal = Math.max(0.115, Math.min(0.885, x))
}

// Split at every event so a late frame cannot skip a hit or alter its position.
export function advance(g: Round, seconds: number) {
  const end = Math.min(duration, g.time + seconds)
  while (g.phase === 'playing' && g.time < end) {
    const event = g.target === null ? g.next : g.next + warning
    const time = Math.min(end, event)
    const distance = (time - g.time) * speed
    g.x += Math.max(-distance, Math.min(distance, g.goal - g.x))
    g.time = time
    if (time === event) {
      if (g.target === null) {
        g.target = g.x
      } else {
        g.strike = { x: g.target, time }
        if (Math.abs(g.x - g.target) <= radius) {
          g.phase = 'lost'
          return
        }
        g.score++
        g.target = null
        g.seed = roll(g.seed)
        g.next = time + interval(g.seed)
        if (g.next + warning > duration) g.next = Infinity
      }
    }
    if (time === duration) g.phase = 'won'
  }
}
