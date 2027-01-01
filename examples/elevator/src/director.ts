export type Decision = 'hide' | 'sleep'
export type Ending = 'treat' | 'sneeze' | 'nap'
export type Route = { choice?: Decision; ending?: Ending }
export const gates = [12000, 21000] as const
export const duration = 36000
export const takes: Record<Ending, Route> = {
  treat: { choice: 'hide', ending: 'treat' },
  sneeze: { choice: 'hide', ending: 'sneeze' },
  nap: { choice: 'sleep', ending: 'nap' },
}

export function decide(route: Route, action: Decision | 'share' | 'wait'): Route {
  if (route.ending) throw Error('The ride has ended')
  if (!route.choice) {
    if (action === 'share' || action === 'wait') throw Error('Choose a disguise first')
    return { choice: action }
  }
  if (action === 'hide' || action === 'sleep') throw Error('Disguise already chosen')
  return { ...route, ending: action === 'share' ? 'treat' : route.choice === 'hide' ? 'sneeze' : 'nap' }
}

export function limit(route: Route) {
  return route.ending ? duration : route.choice ? gates[1] : gates[0]
}

export const beats = {
  entrance: 1500,
  sniff: 7600,
  warning: 12000,
  feint: 16300,
  release: 21000,
  handoff: 24600,
  sneeze: 26800,
  nap: 28400,
  arrival: 33000,
}
export function atBeat(beat: keyof typeof beats) {
  const ending = beat === 'nap' ? 'nap' : beat === 'sneeze' ? 'sneeze' : 'treat'
  const ms = beats[beat]
  const route = ms <= gates[0] ? {} : ms <= gates[1] ? { choice: takes[ending].choice } : takes[ending]
  return { ms, route }
}

const cuts = [
  [29.8, 'wide'],
  [25.45, 'pair'],
  [22, 'sniff'],
  [19, 'pair'],
  [15, 'ken'],
  [12, 'pair'],
  [9.4, 'ken'],
  [5.6, 'sniff'],
] as const

// Sample all tracks in story seconds so cuts and seeks produce the same pose.
export function sample(ms: number, route: Route) {
  const t = ms / 1000
  const move = (a: number, b: number) => {
    const p = Math.max(0, Math.min(1, (t - a) / (b - a)))
    return p * p * (3 - 2 * p)
  }
  const hold = (a: number, b: number, c: number, d: number) => move(a, b) - move(c, d)
  const phase = (speed: number) => (t * speed) % 1
  const blink = (at: number) => hold(at, at + 0.09, at + 0.14, at + 0.24)
  const treat = route.ending === 'treat'
  const mishap = route.ending === 'sneeze'
  const nap = route.ending === 'nap'
  const disguise = hold(12, 13, 21, 22.5)
  const walk = move(0.55, 3.3)
  const investigate = move(5, 7.3)
  const shock = mishap ? hold(25.5, 26.6, 28, 29.2) : nap ? hold(28, 29, 29.7, 30.4) : 0
  const sneeze = mishap ? hold(25.8, 26.35, 26.46, 27) : 0
  const crooked = mishap ? move(25.9, 26.55) : 0
  const sit = move(27.7, 29.6)
  const pass = treat ? move(23.95, 24.65) : 0
  const reach = treat ? hold(21.2, 23.6, 24.7, 26.9) : 0
  const sniff = investigate * (1 - move(22, 24)) * (0.83 + 0.17 * Math.sin(t * 7))
  const glance = hold(9.45, 10, 19.4, 20.3)
  const turn = hold(10.6, 11.85, 15.1, 16.2) + hold(17, 17.7, 19.4, 20.4)
  const open = 1 - move(3.4, 5) + move(30, 31.7)
  const shot = cuts.find(([start]) => start <= t)?.[1] ?? 'wide'
  return {
    t,
    shot,
    pass,
    walk,
    investigate,
    room: {
      open,
      arrival: t >= 15 ? 1 : 0,
      floor: 1 + Math.floor(11 * move(4, 30)),
      bow: hold(1, 1.7, 2, 3) + hold(32, 33, 33.45, 34.5),
    },
    ken: {
      look: glance + hold(25, 26.3, 29.5, 31),
      turn: turn + 0.48 * hold(25, 26.2, 29.6, 30.8),
      shrug: hold(10.25, 11.3, 19.65, 20.7),
      sneeze,
      inhale: mishap ? hold(24.6, 25.6, 25.7, 26.4) : 0,
      crooked,
      blink: blink(4) + blink(17.3) + (mishap ? hold(25.45, 25.9, 26.6, 27.15) : blink(27)),
      bow: hold(32.5, 33.5, 34, 35.4),
    },
    rider: {
      walk: walk % 1,
      look: hold(4.9, 6.3, 11.5, 12.6) + hold(21.2, 22.6, 28.2, 30.2),
      sleep: route.choice === 'sleep' ? (nap ? hold(12, 13, 28, 28.9) : disguise) : 0,
      hide: route.choice === 'hide' ? disguise : 0,
      reach,
      shock,
      crooked: nap ? move(26.2, 28) : 0,
      blink: blink(3.6) + blink(9.1) + blink(30.3),
    },
    dog: {
      sniff,
      walk: investigate % 1,
      sit,
      beg: hold(7.5, 9, 10, 11.5) + hold(21.2, 23.4, 25, 27),
      wag: phase(treat && t >= 24 ? 3 : 1.25),
      tilt: hold(13, 14.2, 18, 20) + hold(27.6, 28.5, 30, 31),
    },
  }
}
