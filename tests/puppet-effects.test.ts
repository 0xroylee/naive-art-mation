import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Mesh, Scene } from 'three'
import { effect } from '../packages/puppet/src/effect.ts'
import { lighting } from '../packages/puppet/src/lighting.ts'

test('seeking a cue backwards restores its appearance without leaving particles on the actor', () => {
  const socket = new Group()
  for (const kind of [
    'impact',
    'dust',
    'steam',
    'splash',
    'sweat',
    'surprise',
    'glint',
    'breath',
    'particles',
    'streak',
    'trail',
  ] as const) {
    const cue = effect(socket, kind)
    function frame(age: number) {
      cue.sample(age)
      socket.updateMatrixWorld()
      const visible: number[][] = []
      socket.traverseVisible((node) => {
        if (node instanceof Mesh && node.material.opacity > 0 && node.matrixWorld.determinant() > 0) {
          visible.push([...node.matrixWorld.elements, node.material.opacity])
        }
      })
      return visible
    }
    const start = frame(100)
    assert(start.length, kind)
    assert.notDeepEqual(frame(180), start, kind)
    assert.deepEqual(frame(-1), [], kind)
    assert.deepEqual(frame(100), start, kind)
    if (kind === 'impact') assert.deepEqual(frame(2000), [])
    cue.dispose()
    assert.equal(socket.children.length, 0)
  }
})

test('changing a lighting preset releases its shadow and preserves existing scene objects', () => {
  const scene = new Scene()
  const actor = new Group()
  scene.add(actor)
  for (const preset of ['studio', 'theatre', 'daylight'] as const) {
    const rig = lighting(scene, preset)
    const { shadow } = rig
    assert.equal(scene.getObjectById(shadow.id), shadow)
    let releases = 0
    for (const resource of [shadow.geometry, shadow.material]) {
      resource.addEventListener('dispose', () => releases++)
    }
    rig.dispose()
    assert.equal(releases, 2)
    assert.deepEqual(scene.children, [actor])
  }
})
