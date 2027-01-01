export const scenes = ['ferry', 'bridge', 'house'] as const
export type SceneId = (typeof scenes)[number]
export type Choice = 0 | 1
export type Outcome = 'waiting' | 'safe' | 'mishap'
export type Moment = { scene: SceneId; outcome: Outcome }
export type Checkpoint = { version: 1; choices: Choice[]; phase: 'choice' | 'result' | 'album' }

export const checkpointKey = 'last-lantern.checkpoint'
export const languageKey = 'last-lantern.language'
const safeChoices: Record<SceneId, Choice> = { ferry: 0, bridge: 1, house: 1 }

export function start(): Checkpoint {
  return { version: 1, choices: [], phase: 'choice' }
}

export function readCheckpoint(): Checkpoint {
  try {
    const value = JSON.parse(localStorage.getItem(checkpointKey) ?? 'null') as Partial<Checkpoint> | null
    if (!value || value.version !== 1 || !Array.isArray(value.choices)) return start()
    const length = value.choices.length
    if (
      !value.choices.every((choice) => choice === 0 || choice === 1) ||
      !(
        (value.phase === 'choice' && length < scenes.length) ||
        (value.phase === 'result' && length > 0 && length <= scenes.length) ||
        (value.phase === 'album' && length === scenes.length)
      )
    )
      return start()
    return { version: 1, choices: value.choices, phase: value.phase }
  } catch {
    return start()
  }
}

export function getStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // The story still works when browser storage is disabled.
  }
}

export function result(scene: SceneId, choice: Choice): Outcome {
  return safeChoices[scene] === choice ? 'safe' : 'mishap'
}

export function sceneMoment(checkpoint: Checkpoint): Moment {
  const { choices, phase } = checkpoint
  if (phase === 'album') return { scene: 'house', outcome: 'safe' }
  const index = phase === 'choice' ? choices.length : choices.length - 1
  const scene = scenes[index]
  return { scene, outcome: phase === 'choice' ? 'waiting' : result(scene, choices[index]) }
}

export function albumMoments({ choices }: Checkpoint): Moment[] {
  return scenes.flatMap((scene, index) =>
    choices[index] !== undefined && result(scene, choices[index]) === 'mishap'
      ? [{ scene, outcome: 'mishap' }]
      : [],
  )
}
