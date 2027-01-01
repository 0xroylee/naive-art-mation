import type { bindActor } from './actor'

const ease = (start: number, end: number, time: number) => {
  const t = Math.min(1, Math.max(0, (time - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

export const duration = 1860

export function perform(actor: ReturnType<typeof bindActor>, time: number) {
  const notice = ease(35, 230, time)
  const lift = ease(570, 1240, time)
  const appraisal = ease(1230, 1730, time)
  const blink = ease(1280, 1340, time) * (1 - ease(1340, 1460, time))

  actor.pose('body', 0.07 * lift, 0)
  actor.gaze(0.34 * notice - 0.39 * appraisal, 0.19 * notice - 0.2 * appraisal)
  actor.pose('head', 0.13 * ease(220, 620, time) - 0.18 * appraisal, 0.1 * notice - 0.14 * appraisal)
  actor.pose('upperArm', -0.19 * lift, -0.39 + 0.05 * lift)
  actor.pose('forearm', 0.51 * lift, -0.24 - 1.25 * lift)
  actor.pose('hand', -0.36 * lift, 0.62 + 0.96 * lift)
  actor.expression('blink', blink)
  actor.expression('doubt', 0.85 * notice - 0.37 * appraisal)
  actor.expression('press', 0.72 * appraisal)
}
