import { defaultRecipe, type Recipe } from './recipe'
import { beatsFor, pass, sample } from './script'

export function performanceFor(recipe: Recipe) {
  const beats = beatsFor(recipe)
  const handoffAt = beats.handoff + 100
  const takes = [
    { id: 'handoff', durationMs: handoffAt + 1150, inputAt: handoffAt },
    { id: 'spill', durationMs: 1550, inputAt: 240 },
  ]
  const storyBeats = {
    tell: { timeMs: beats.tell + 180 },
    handoff: { take: 'handoff', timeMs: handoffAt + 700 },
    spill: { take: 'spill', timeMs: 940 },
  } as const

  function at(takeId: string, timeMs: number) {
    const take = takes.find(({ id }) => id === takeId)
    if (!take) throw Error('Unknown take: ' + takeId)
    return sample(timeMs, timeMs >= take.inputAt ? pass(take.inputAt, recipe) : null, recipe)
  }

  return { takes, storyBeats, at }
}

type Pose = ReturnType<typeof sample>
type Bounds = { id: string; x: number; y: number; width: number; height: number }

export function storyTools(
  stage: { inspect(pose: Pose): Bounds[]; capture(pose: Pose, restore: boolean): string },
  ui: readonly (readonly [string, HTMLElement])[],
  showBeat: (beat: keyof ReturnType<typeof performanceFor>['storyBeats']) => void,
  recipe = defaultRecipe,
) {
  const { takes, storyBeats, at } = performanceFor(recipe)

  const story = {
    beats: Object.keys(storyBeats),
    takes: takes.map(({ id, durationMs }) => ({ id, durationMs })),
    inspect(id: string) {
      if (!Object.hasOwn(storyBeats, id)) throw Error('Unknown beat: ' + id)
      const name = id as keyof typeof storyBeats
      const beat = storyBeats[name]
      showBeat(name)
      const pose = 'take' in beat ? at(beat.take, beat.timeMs) : sample(beat.timeMs, null, recipe)
      const masks = ui
        .filter(([, element]) => !element.hidden)
        .map(([maskId, element]) => {
          const { x, y, width, height } = element.getBoundingClientRect()
          return { id: maskId, kind: 'ui' as const, x, y, width, height }
        })
      return {
        targets: stage.inspect(pose),
        masks: [
          ...masks,
          {
            id: 'right-thumb',
            kind: 'thumb' as const,
            x: innerWidth * 0.74,
            y: innerHeight * 0.8,
            width: innerWidth * 0.26,
            height: innerHeight * 0.2,
          },
        ],
      }
    },
    render(take: string, timeMs: number) {
      return stage.capture(at(take, timeMs), false)
    },
  }
  Object.assign(window, { naivemationStory: story })
}
