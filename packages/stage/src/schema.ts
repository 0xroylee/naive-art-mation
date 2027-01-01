import * as S from 'effect/Schema'

const unit = S.Finite.check(S.isGreaterThanOrEqualTo(0), S.isLessThanOrEqualTo(1))
export const Cue = S.Struct({
  at: S.Finite.check(S.isGreaterThanOrEqualTo(0)),
  yaw: S.Finite,
  pitch: S.Finite,
  roll: S.Finite,
  smile: unit,
  blink: unit,
})
export const CueSheet = S.Array(Cue).check(
  S.isMinLength(1),
  S.makeFilter(
    (keys) => keys.every((key, i) => i === 0 || key.at > keys[i - 1].at) || 'Cue times must increase',
  ),
)
export const StagePlan = S.Struct({
  actor: S.NonEmptyString,
  cues: CueSheet,
  camera: S.Struct({
    fov: S.Finite.check(S.isGreaterThan(0), S.isLessThan(180)),
    distance: S.Finite.check(S.isGreaterThan(0)),
  }),
})
export type Cue = typeof Cue.Type
export type CueSheet = typeof CueSheet.Type
export type StagePlan = typeof StagePlan.Type
export const decodeCueSheet = S.decodeUnknownSync(CueSheet)
export const decodeStagePlan = S.decodeUnknownSync(StagePlan)
