import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, move, round, warning, duration } from '../packages/game/src/rules.ts'
import { performancePose } from '../packages/game/src/art.ts'
import { fitModel } from '../packages/game/src/scene.ts'
const T = await import(
  import.meta.resolve('three', new URL('../packages/game/package.json', import.meta.url).href)
)

test('the monster commits to the marked lane, snaps, recoils and resets', () => {
  const g = round(42)
  move(g, 0)
  advance(g, g.next)
  const target = g.x
  move(g, 1)
  advance(g, warning - 0.05)
  assert(g.x > 0.8)
  const snap = performancePose(g)
  assert.equal(snap.gaze, target)
  assert(snap.extension > 0 && snap.extension < 1)
  advance(g, 0.06)
  const miss = performancePose(g)
  assert.equal(miss.gaze, target)
  assert.equal(miss.extension, 1)
  assert.equal(miss.beat, 'miss')
  advance(g, 0.18)
  assert(performancePose(g).recoil > 0.8)
  assert(performancePose(g).extension < 1)
  advance(g, 0.22)
  assert.equal(performancePose(g).beat, 'chase')
  advance(g, duration)
  assert.equal(performancePose(g).beat, 'caught')
  assert.equal(performancePose(g).extension, 1)
  const retry = round(42)
  assert.deepEqual(performancePose(retry), { beat: 'chase', gaze: 0.5, extension: 0, recoil: 0, windup: 0 })
  while (retry.phase === 'playing') {
    if (retry.target !== null) move(retry, 1 - Math.round(retry.target))
    advance(retry, 0.1)
  }
  assert.equal(performancePose(retry).beat, 'safe')
  assert.equal(performancePose(retry).extension, 0)
})

test('fit different actor proportions at the feet and play an available stride independently', () => {
  for (const animated of [false, true]) {
    const actor = new T.Group()
    const model = new T.Group()
    model.add(new T.Mesh(new T.BoxGeometry(animated ? 3 : 1, 2, 1)))
    const clip = new T.AnimationClip('run', 1, [new T.NumberKeyframeTrack('.rotation[z]', [0, 1], [0, 1])])
    const run = fitModel(actor, model, animated ? [new T.AnimationClip('idle', 1, []), clip] : [])
    const box = new T.Box3().setFromObject(actor)
    assert.equal(box.min.y, 0)
    assert(box.max.y <= 100 && box.max.x <= 40)
    run(0.5)
    assert.equal(model.rotation.z, animated ? 0.5 : 0)
    run(0)
    assert.equal(model.rotation.z, 0)
  }
})
