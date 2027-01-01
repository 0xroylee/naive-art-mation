import { MathUtils, type Object3D, Quaternion, Vector3 } from 'three'
import { angleLimitsDeg, assertProportions, type Proportions } from './dimensions'
import { bindBody, bindLimb } from './rig'
import { debugRig } from './motion'

export type Action = 'rest' | 'walk' | 'bow' | 'offer' | 'performance'

type Controls = Proportions & {
  skeleton: boolean
  gaze: number
  action: Action
}

type Props = { cap: Object3D; satchel: Object3D; parcel: Object3D }
const axisX = new Vector3(1, 0, 0)
const forward = new Vector3(0, 0, 1)
const level = new Quaternion()

// A held pose for the sheet at t=0. In preview a single action repeats.
// The full performance takes three steps, looks, bows and presents the mail.
function cues(ms: number, action: Action) {
  const t = ms / 1000
  const beat = (seconds: number) => 0.5 + 0.5 * Math.cos((2 * Math.PI * t) / seconds)
  const march = action === 'walk' ? Math.cos((2 * Math.PI * t) / 1.2) : 0
  const step = (a: number, b: number) => (action === 'performance' ? MathUtils.smoothstep(t, a, b) : 0)
  const pulse = (a: number, b: number, c: number, d: number) => step(a, b) - step(c, d)
  const progress = action === 'performance' ? step(0, 1.4) : 1
  const bow = action === 'bow' ? beat(3) : pulse(2.62, 3.16, 3.39, 4.04)
  const offer = action === 'offer' ? beat(3) : step(4.18, 4.95)
  const glance = pulse(1.81, 1.95, 2.34, 2.51)
  const turn = pulse(2, 2.23, 2.44, 2.63)
  const blink = pulse(1.53, 1.6, 1.63, 1.71) + pulse(2.95, 3.05, 3.32, 3.47) + pulse(4.03, 4.1, 4.13, 4.22)
  return { march, progress, bow, offer, glance, turn, blink }
}

export function bindBiped(model: Object3D, { cap, satchel, parcel }: Props) {
  const { joint, pelvis, body: torso, head, sides: limbs } = bindBody(model, 'torso')
  const coat = torso.getObjectByName('coat')!
  const waist = pelvis.position.clone()
  const spine = torso.position.clone()
  const capMount = joint('capMount', head)
  const satchelMount = joint('satchelMount', torso)
  capMount.add(cap)
  satchelMount.add(satchel)
  torso.add(parcel)
  const edges = [pelvis, torso, torso, head, head, capMount, torso, satchelMount]
  const sides = limbs.map(({ suffix: side, sign, eye, shoulder, elbow, hand, hip, knee, foot }) => {
    const pupil = joint('pupil' + side, head)
    const brow = joint('brow' + side, head)
    const grip = joint('grip' + side, hand)
    const contact = joint('contact' + side, parcel)
    const sole = joint('sole' + side, foot)
    edges.push(head, eye, torso, shoulder, shoulder, elbow, elbow, hand, hand, grip)
    edges.push(pelvis, hip, hip, knee, knee, foot, foot, sole)
    return {
      sign,
      eye,
      pupil,
      brow,
      iris: pupil.position.clone(),
      browY: brow.position.y,
      shoulder,
      shoulderRest: shoulder.position.clone(),
      hand,
      grip,
      contact,
      arm: bindLimb(shoulder, elbow, hand, { angles: angleLimitsDeg.elbow }),
      leg: bindLimb(hip, knee, foot, { angles: angleLimitsDeg.knee }),
      ankle: hip.position.clone().add(knee.position).add(foot.position).add(waist),
    }
  })
  const debug = debugRig(model, edges, 'Courier skeleton')
  const chest = sides[0].shoulderRest.clone().lerp(sides[1].shoulderRest, 0.5)
  const goal = new Vector3()
  const pole = new Vector3()
  const palm = new Quaternion()
  const offset = new Vector3()
  function pose(ms: number, options: Controls) {
    assertProportions(options)
    const { action, armScale, legScale, shoulderScale, headScale, gaze } = options
    const { march, progress, bow, offer, glance, turn, blink } = cues(ms, action)
    const leg = sides[0].leg.length * legScale
    const arm = sides[0].arm.length * armScale
    // Between steps each sole has an absolute world-space destination.
    // Centre the hips over the stride, allowing enough flex for the longer reach.
    const left = MathUtils.smoothstep(progress, 0.25, 0.75)
    const right = 0.5 * (MathUtils.smoothstep(progress, 0, 0.25) + MathUtils.smoothstep(progress, 0.75, 1))
    const stride = leg * 0.96
    const swing = march - Math.sin(2 * Math.PI * progress)
    const spread = Math.max(Math.abs(left - progress), Math.abs(right - progress)) * stride
    const extension = Math.sqrt((leg * 0.99) ** 2 - spread ** 2)
    // A shoulder adjustment changes the yoke, while the hem stays over the hips.
    coat.scale.x = Math.max(1, shoulderScale)
    pelvis.position.copy(waist)
    pelvis.position.z += action === 'walk' ? leg * 0.22 * (march ** 2 - 1) : stride * (progress - 1)
    pelvis.position.y +=
      extension - sides[0].leg.length - leg * (0.04 * march ** 2 + 0.045 * bow + 0.025 * offer)
    torso.rotation.set(0.59 * bow + 0.085 * offer, -0.13 * swing, -0.035 * swing)
    torso.position.copy(spine).applyQuaternion(torso.quaternion)
    head.scale.setScalar(headScale)
    head.rotation.set(0.16 * bow - 0.08 * offer, 0.11 * swing + 0.37 * turn, 0.055 * offer - 0.05 * turn)

    parcel.position.copy(chest)
    parcel.position.y -= arm * (0.43 - 0.34 * offer)
    parcel.position.z += arm * (0.48 + 0.38 * offer)
    for (const side of sides) {
      const { sign, shoulder, shoulderRest, grip, contact, pupil, iris, eye, brow, browY } = side
      const phase = sign > 0 ? left : right
      const lift =
        action === 'walk'
          ? Math.max(0, sign * march) ** 2
          : Math.sin(Math.PI * phase * (sign > 0 ? 1 : 2)) ** 2
      goal.copy(side.ankle).sub(pelvis.position)
      goal.z += action === 'walk' ? leg * (0.44 * lift - 0.22) : stride * (phase - 1)
      goal.y += leg * 0.11 * lift
      side.leg.solve(legScale, goal, forward, level)
      shoulder.position.copy(shoulderRest)
      shoulder.position.x *= shoulderScale
      const carry = parcel.visible ? 1 : offer
      const swingAngle = 0.08 - 0.32 * sign * swing + 0.5 * bow
      palm.setFromAxisAngle(axisX, MathUtils.lerp(-0.21 - swingAngle, -Math.PI / 2, carry))
      goal
        .set(sign * 0.115, -Math.cos(swingAngle), Math.sin(swingAngle))
        .setLength(0.955 * arm)
        .add(shoulder.position)
      offset.copy(grip.position).applyQuaternion(palm).negate().add(parcel.position).add(contact.position)
      goal.lerp(offset, carry)
      pole.set(sign * arm * 0.65, shoulder.position.z - goal.z, goal.y - shoulder.position.y)
      side.arm.solve(armScale, goal, pole, palm)
      const dx = 0.01 * MathUtils.clamp(gaze + glance, -1, 1)
      pupil.position.copy(iris)
      pupil.position.x += dx
      pupil.position.z -= sign * 0.4 * dx
      eye.scale.y = pupil.scale.y = 1 - 0.93 * blink
      pupil.visible = blink < 0.82
      brow.position.y = browY + (0.007 + sign * 0.004) * glance - 0.01 * blink + 0.004 * offer
      brow.rotation.z = sign * (0.12 * blink - 0.14 * glance)
    }
    model.updateMatrixWorld(true)
    debug(options.skeleton)
  }
  return { pose, head, hand: sides[1].hand }
}
