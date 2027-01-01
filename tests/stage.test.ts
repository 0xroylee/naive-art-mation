import { expect, spyOn, test } from 'bun:test'
import * as T from 'three'
import {
  applyCue,
  bindBones,
  eyeBoxes,
  microLife,
  offAxis,
  overlay,
  pictureInPicture,
  rigActor,
  sampleCue,
} from '@naive-art-mation/stage'
import { decodeCueSheet, decodeStagePlan } from '@naive-art-mation/stage/schema'

function bone(parent: T.Object3D, name: string, x = 0, y = 0) {
  const node = new T.Bone()
  node.name = name
  node.position.set(x, y, 0)
  parent.add(node)
  return node
}

function rig() {
  const model = new T.Group()
  const head = bone(bone(model, 'neck_01', 0, 1), 'head', 0, 0.1)
  for (const side of ['l', 'r']) {
    const sign = side === 'l' ? 1 : -1
    bone(head, 'gaze_' + side, sign * 0.03)
    const shoulder = bone(model, 'upperarm_' + side, sign * 0.12, 1)
    bone(bone(shoulder, 'lowerarm_' + side, 0, 0.22), 'hand_' + side, 0, 0.2)
  }
  const face = new T.SkinnedMesh()
  face.morphTargetDictionary = { eyeWideLeft: 0, mouthSmileLeft: 1, jawOpen: 2 }
  face.morphTargetInfluences = [0, 0, 0]
  model.add(face)
  return { model, weights: face.morphTargetInfluences }
}

const first = { at: 0, yaw: 0, pitch: 0, roll: 0, smile: 0, blink: 0 }
const last = { ...first, at: 2, yaw: 0.4, smile: 1 }
const cues = [first, last]
const target = new T.Vector3(0, 1.1, 1)

test('plans validate ordered seconds, finite rotations, weights and perspective', () => {
  const plan = { actor: 'mei.glb', cues, camera: { fov: 42, distance: 1 } }
  expect(decodeStagePlan(plan)).toEqual(plan)
  for (const invalid of [
    [],
    [first, first],
    [last, first],
    [{ ...first, yaw: Infinity }],
    [{ ...first, blink: 1.1 }],
  ]) {
    expect(() => decodeCueSheet(invalid)).toThrow()
  }
  expect(() => decodeStagePlan({ ...plan, camera: { fov: 180, distance: 0 } })).toThrow()
})

test('cue sampling clamps, interpolates, and reuses caller output across seeks', () => {
  const out = { ...first }
  expect(sampleCue(cues, 3, out)).toBe(out)
  expect(out).toEqual(last)
  expect(sampleCue(cues, 1, out)).toEqual({ ...first, at: 1, yaw: 0.2, smile: 0.5 })
  expect(sampleCue(cues, -1)).toEqual(first)
  expect(sampleCue([last], 0)).toEqual(last)
  expect(() => sampleCue([], 0)).toThrow()
  const life = microLife(2)
  expect(life.blink).toBeCloseTo(1)
  expect(microLife(3.36, true, life)).toBe(life)
  expect(life.blink).toBeCloseTo(1)
})

test('actor binding reports missing bones and hand-only models can bind independently', () => {
  const { model } = rig()
  model.getObjectByName('gaze_l')!.removeFromParent()
  expect(() => rigActor(model)).toThrow(/gaze_l/)
  expect(bindBones(model).bone('hand_r').name).toBe('hand_r')
})

test('bone names can match inherited object properties', () => {
  const { model } = rig()
  const joint = bone(model, 'constructor')
  expect(bindBones(model).bone('constructor')).toBe(joint)
})

test('only explicit morph weights contribute to overrides, presets and alert blends', () => {
  const { model } = rig()
  const face = new T.SkinnedMesh()
  const names = Object.getOwnPropertyNames(Object.prototype)
  face.morphTargetDictionary = Object.fromEntries(names.map((name, i) => [name, i]))
  face.morphTargetInfluences = names.map(() => 0)
  model.add(face)
  const actor = rigActor(model)
  actor.expression('relaxed', Object.fromEntries(names.map((name) => [name, 0.5])), 1)
  expect(face.morphTargetInfluences).toEqual(names.map(() => 0.5))
  actor.expression('watchful')
  expect(face.morphTargetInfluences).toEqual(names.map(() => 0))
})

test('gaze is independent, expressions reset unused weights, and seeks restore exact poses', () => {
  const { model, weights } = rig()
  const actor = rigActor(model)
  actor.lookAt(target, { from: new T.Vector3(-1, 1.1, 1), left: 0, right: 1 })
  expect(actor.bone('gaze_l').rotation.y).toBeLessThan(actor.bone('gaze_r').rotation.y)
  actor.expression('welcome', { eyeBlinkLeft: 1 })
  expect(weights).toEqual([0, 0, 0.13])
  applyCue(actor, target, last)
  const saved = actor.bone('gaze_l').quaternion.clone()
  applyCue(actor, target, first)
  applyCue(actor, target, last)
  expect(actor.bone('gaze_l').quaternion.equals(saved)).toBe(true)
  expect(weights).toEqual([0.46, 1, 0])
})

test('reach solves in world space including a parallel pole and unreachable wrist', () => {
  const actor = rigActor(rig().model)
  actor.model.position.z = 0.2
  const point = new T.Vector3(0.12, 1, 0.5)
  const wrist = actor.bone('hand_l')
  const pos = new T.Vector3()
  actor.reach('l', point, new T.Vector3(0, 0, 1))
  expect(wrist.getWorldPosition(pos).distanceTo(point)).toBeLessThan(1e-6)
  actor.reach('l', point.setZ(5))
  expect(wrist.getWorldPosition(pos).z).toBeCloseTo(0.62, 4)
  actor.reach('l', point.setZ(0.2))
  expect(wrist.getWorldPosition(pos).distanceTo(point)).toBeCloseTo(0.02, 4)
  const cup = new T.Group()
  actor.attach(cup, 'hand_l', target)
  expect(cup.parent).toBe(wrist)
  expect(cup.position.equals(target)).toBe(true)
})

test('off-axis projection preserves aspect and CSS eye dimensions through crop', () => {
  const actor = rigActor(rig().model)
  const camera = new T.PerspectiveCamera(90, 2)
  camera.position.copy(target)
  const bounds = { left: 20, top: 10, width: 800, height: 400 }
  const boxes = eyeBoxes(actor, camera, bounds)
  const before = boxes.gaze_l.x
  expect(boxes.gaze_l.width).toBeCloseTo(8.4)
  offAxis(camera, 0.2, 0.1)
  expect(camera.aspect).toBe(2)
  expect(eyeBoxes(actor, camera, bounds, boxes)).toBe(boxes)
  expect(boxes.gaze_l.x - before).toBeCloseTo(160)
  expect(boxes.gaze_r.y + boxes.gaze_r.height / 2).toBeCloseTo(170)
})

test('overlay occludes in metres and picture-in-picture restores nested render state on errors', () => {
  const layer = overlay(0.076, 0.156)
  layer.resize(-0.076, 0.039, 0.323, 0.234)
  expect(layer.camera.bottom).toBeCloseTo(-0.195)
  expect(layer.blocker.material.colorWrite).toBe(false)
  expect(layer.blocker.material.depthWrite).toBe(true)
  const pip = pictureInPicture(384, 216)
  const parent = new T.WebGLRenderTarget()
  let current = parent
  const renderer = {
    getRenderTarget: () => current,
    setRenderTarget: (next: T.WebGLRenderTarget) => {
      current = next
    },
    render() {
      expect(current).toBe(pip.target)
      expect(layer.blocker.visible).toBe(false)
      throw new Error('draw failed')
    },
  } as unknown as T.WebGLRenderer
  expect(() => pip.render(renderer, layer.scene, layer.camera, layer.blocker)).toThrow('draw failed')
  expect(current).toBe(parent)
  expect(layer.blocker.visible).toBe(true)
  pip.dispose()
  layer.dispose()
  parent.dispose()
})

test('repeated posing and seeking do not clone Three math objects or replace outputs', () => {
  const actor = rigActor(rig().model)
  const camera = new T.PerspectiveCamera(45, 1)
  camera.position.copy(target)
  const bounds = { left: 0, top: 0, width: 360, height: 360 }
  const boxes = eyeBoxes(actor, camera, bounds)
  const left = boxes.gaze_l,
    right = boxes.gaze_r
  const key = sampleCue(cues, 0)
  const life = microLife(0)
  const vectors = spyOn(T.Vector3.prototype, 'clone')
  const rotations = spyOn(T.Quaternion.prototype, 'clone')
  try {
    for (let i = 0; i < 500; i++) {
      const t = ((i * 37) % 201) / 100
      microLife(t, true, life)
      sampleCue(cues, t, key)
      key.blink = life.blink
      applyCue(actor, target, key)
      actor.reach('r', target)
      eyeBoxes(actor, camera, bounds, boxes)
    }
    expect(vectors).not.toHaveBeenCalled()
    expect(rotations).not.toHaveBeenCalled()
    expect(boxes.gaze_l).toBe(left)
    expect(boxes.gaze_r).toBe(right)
  } finally {
    vectors.mockRestore()
    rotations.mockRestore()
  }
})
