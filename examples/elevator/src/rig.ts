import { type Object3D, Quaternion, Vector3 } from 'three'
import { type Bounds, twoBone } from './two-bone'

// Sculta can export an already nested hierarchy or flat named pivots.
export function bindTorso(model: Object3D, name: 'body' | 'torso', base = model) {
  function joint(id: string, parent = model) {
    const node = model.getObjectByName(id)
    if (!node) throw Error('Missing pivot ' + id)
    if (node.parent !== parent) parent.attach(node)
    return node
  }
  const body = joint(name, base)
  return { joint, body, head: joint('head', body) }
}

export function bindBody(model: Object3D, name: 'body' | 'torso' = 'body') {
  const pelvis = name === 'torso' ? model.getObjectByName('pelvis') : model
  if (!pelvis) throw Error('Missing pivot pelvis')
  const { joint, body, head } = bindTorso(model, name, pelvis)
  const sides = (['L', 'R'] as const).map((suffix) => {
    const shoulder = joint('shoulder' + suffix, body)
    const elbow = joint('elbow' + suffix, shoulder)
    const hand = joint('hand' + suffix, elbow)
    const hip = joint('hip' + suffix, pelvis)
    const knee = joint('knee' + suffix, hip)
    const foot = joint('foot' + suffix, knee)
    const eye = joint('eye' + suffix, head)
    // Some sculpts name the viewer's left, others the actor's left.
    const sign = Math.sign(shoulder.position.x)
    return { suffix, sign, shoulder, elbow, hand, hip, knee, foot, eye }
  })
  return { joint, pelvis, body, head, sides }
}

export function bindKenBody(model: Object3D) {
  const { joint, body, head, sides } = bindBody(model)
  const features = sides.map((limbs) => {
    const { suffix, eye, shoulder } = limbs
    const pupil = joint('pupil' + suffix, head)
    const brow = joint('brow' + suffix, head)
    const whisker = joint('moustache' + suffix, head)
    return {
      ...limbs,
      pupil,
      brow,
      whisker,
      shoulderY: shoulder.position.y,
      eyeHeight: eye.scale.y,
      pupilHeight: pupil.scale.y,
      browY: brow.position.y,
      root: whisker.position.clone(),
    }
  })
  const centre = features[0].root.clone().lerp(features[1].root, 0.5)
  return { body, head, sides: features, centre }
}

// Cancel limb scaling at the hand/shoe so grips and soles keep their offsets.
// The endpoint rotation, like the goal, is expressed in the parent's frame.
export function bindLimb(start: Object3D, hinge: Object3D, end: Object3D, bounds?: Bounds) {
  const chain = twoBone(hinge.position.length(), end.position.length(), bounds)
  const upper = hinge.position.clone().normalize()
  const lower = end.position.clone().normalize()
  const inverse = new Quaternion()
  function solve(scale: number, goal: Vector3, pole: Vector3, rotation: Quaternion) {
    start.scale.setScalar(scale)
    end.scale.setScalar(1 / scale)
    chain.solve(start.position, goal, pole, scale)
    start.quaternion.setFromUnitVectors(upper, chain.upper.normalize())
    hinge.quaternion.setFromUnitVectors(lower, chain.lower.normalize())
    end.quaternion.copy(hinge.quaternion).invert().multiply(rotation)
    hinge.quaternion.premultiply(inverse.copy(start.quaternion).invert())
  }
  return { length: chain.length, solve }
}
