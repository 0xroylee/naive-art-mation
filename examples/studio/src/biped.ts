import { MathUtils, type Object3D, Quaternion, Vector3 } from 'three'
import { angleLimitsDeg, assertProportions, type Proportions } from './dimensions'
import { bindBody, bindLimb } from './rig'
import { poses } from './hands'
import { arc, handoffSpace, parabolicFlight, recoil } from './choreo'
import { debugRig } from './motion'
import { courierSkeleton } from './skeleton'
import { bindBuild } from './build'

export type Action = 'rest' | 'walk' | 'bow' | 'offer' | 'performance' | 'toss' | 'mishap'

export const capImpactMs = 830

type Controls = Proportions & {
  skeleton: boolean
  gaze: number
  action: Action
  build?: number
}

type Props = { cap: Object3D; satchel: Object3D; parcel: Object3D; hands?: Object3D }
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

export function bindBiped(model: Object3D, { cap, satchel, parcel, hands }: Props) {
  const { joint, pelvis, body: torso, head, sides: limbs } = bindBody(model, 'torso')
  const coat = torso.getObjectByName('coat')!
  const waist = pelvis.position.clone()
  const spine = torso.position.clone()
  const capMount = joint('capMount', head)
  const satchelMount = joint('satchelMount', torso)
  capMount.add(cap)
  satchelMount.add(satchel)
  torso.add(parcel)
  const sides = limbs.map(({ suffix: side, sign, eye, shoulder, elbow, hand, hip, knee, foot }) => {
    const pupil = joint('pupil' + side, head)
    const brow = joint('brow' + side, head)
    const grip = joint('grip' + side, hand)
    const contact = joint('contact' + side, parcel)
    joint('sole' + side, foot)
    const carved = sign > 0 ? hands : hands?.clone()
    if (carved) {
      carved.scale.x = sign
      hand.add(carved)
    }
    const select = carved && poses(hand, ['CloseHand', 'SoftHand', 'OfferHand'] as const)
    const oldPalm = joint('palm' + side, hand)
    const thumb = joint('thumb' + side, hand)
    return {
      sign,
      carved,
      select,
      oldPalm,
      thumb,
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
  const skeleton = courierSkeleton(model)
  let shape = bindBuild(model, sides[0].arm.length, coat.getObjectByName('courierCoat') ?? coat)
  function changeOutfit(mesh: Object3D, upper: Object3D) {
    shape.dispose()
    shape = bindBuild(model, sides[0].arm.length, mesh, upper)
  }
  const grasp = new Vector3()
  const edges = skeleton.links.flatMap(({ from, to }) => [from, to])
  const debug = debugRig(model, edges, 'Courier skeleton')
  const chest = sides[0].shoulderRest.clone().lerp(sides[1].shoulderRest, 0.5)
  const goal = new Vector3()
  const pole = new Vector3()
  const palm = new Quaternion()
  const offset = new Vector3()
  const launch = new Vector3()
  const landing = new Vector3()
  const capLift = new Vector3()
  const askew = new Vector3(0.034, 0.006, 0.012)
  const capRest = new Vector3()
  const capRoll = new Quaternion()
  const crooked = new Quaternion().setFromAxisAngle(forward, 0.34)
  function pose(ms: number, options: Controls) {
    assertProportions(options)
    const { action, shoulderScale, gaze } = options
    const { build = 0 } = options
    const body = shape.apply(build, options)
    const armScale = options.armScale * body.armLength
    const legScale = options.legScale * body.legLength
    const headScale = options.headScale * body.head
    const cue = cues(ms, action)
    const { march, progress, bow, offer } = cue
    const miss = action === 'mishap'
    const trick = miss || action === 'toss'
    const t = ms % 3600
    const release = miss ? 560 : 900
    const caught = miss ? 1180 : 1700
    const flight = (t - release) / (caught - release)
    const step = (a: number, b: number) => MathUtils.smoothstep(t, a, b)
    const reset = step(2850, 3260)
    const present = action !== 'toss' ? 0 : step(1920, 2440) - reset
    const startled = miss ? step(850, 1050) - reset : 0
    const rebound = trick ? recoil(t - caught) * (1 - reset) : 0
    const glance = trick ? step(90, 240) - 2 * step(release, caught) + step(caught + 260, 2290) : cue.glance
    const turn = trick
      ? 0.52 * (step(270, 510) - 2 * step(release + 100, caught + 120) + step(caught + 340, 2420))
      : cue.turn
    const blink = miss ? step(840, 900) - step(950, 1040) : cue.blink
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
    torso.rotation.x += 0.12 * rebound + 0.08 * present
    torso.rotation.z += 0.09 * rebound
    torso.position.copy(spine).applyQuaternion(torso.quaternion)
    head.scale.setScalar(headScale)
    head.rotation.set(0.16 * bow - 0.08 * offer, 0.11 * swing + 0.37 * turn, 0.055 * offer - 0.05 * turn)

    parcel.position.copy(chest)
    parcel.position.y -= arm * (0.43 - 0.34 * offer - body.carryLift * (1 - offer))
    parcel.position.z += arm * (0.48 + 0.38 * offer) + body.carryExtra * (1 - offer) + body.offerExtra * offer
    const mount = miss ? torso : capMount
    if (cap.parent !== mount) mount.add(cap)
    cap.scale.setScalar(miss ? headScale : 1)
    cap.position.set(0, 0, 0)
    parcel.rotation.z = 0
    cap.quaternion.identity()
    const windup = step(release - 320, release - 170) - step(release - 170, release)
    const launchLift = step(release - 170, release) - step(release, release + 350)
    const recover = step(3260, 3540)
    const wide = 0.15 + body.trickSpread
    const centred = (x: number) => body.trickExtra * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2))
    if (trick) {
      head.rotation.x += 0.13 * Math.abs(glance) - 0.27 * arc(flight) - 0.1 * startled
      head.rotation.z -= 0.13 * startled
      const hold = 0.58 * arm
      launch.set(wide, -0.02 + body.trickLift, hold).add(chest)
      landing.set(miss ? -0.045 : -wide, (miss ? -0.135 : -0.08) + body.trickLift, hold).add(chest)
      parabolicFlight(launch, landing, flight, miss ? 0.49 : 0.66, parcel.position)
      if (t <= release) parcel.position.y -= 0.1 * (1 - launchLift) + 0.055 * windup
      if (t >= caught) {
        parcel.position.y += 0.08 * present - 0.036 * rebound
        parcel.position.z += arm * 0.28 * present
        parcel.position.x += 0.09 * present
        // Bring both hands together, then let the left take the weight again.
        parcel.position.x = parcel.position.x * (1 - reset) + 0.15 * recover
        parcel.position.y = MathUtils.lerp(parcel.position.y, chest.y - 0.12 + body.trickLift, reset)
      }
      if (miss) {
        // Knock the cap free, then settle it crooked on the crown.
        const knock = (t - capImpactMs) / 410
        parcel.position.z -= arc(flight) * (hold - 0.12 * headScale)
        parcel.rotation.z = -0.57 * arc(flight)
        capLift.copy(head.position)
        capLift.y += headScale * capMount.position.y + 0.09 * arc(knock)
        capRest.copy(askew).multiplyScalar(startled)
        capRoll.slerpQuaternions(level, crooked, startled)
        const free = step(capImpactMs, 950) - step(970, 1240)
        handoffSpace(cap, capLift, level, capMount, capRest, capRoll, 1 - free)
      }
      parcel.position.z += centred(parcel.position.x) * (1 - arc(flight))
    }
    for (const side of sides) {
      const { sign, shoulder, shoulderRest, grip, contact, pupil, iris, eye, brow, browY } = side
      const phase = sign > 0 ? left : right
      const lift =
        action === 'walk'
          ? Math.max(0, sign * march) ** 2
          : Math.sin(Math.PI * phase * (sign > 0 ? 1 : 2)) ** 2
      goal.copy(side.ankle).sub(pelvis.position)
      goal.x += sign * body.stanceShift
      goal.z += action === 'walk' ? leg * (0.44 * lift - 0.22) : stride * (phase - 1)
      goal.y += leg * 0.11 * lift
      side.leg.solve(legScale, goal, forward, level)
      shoulder.position.copy(shoulderRest)
      shoulder.position.x *= shoulderScale
      side.oldPalm.visible = side.thumb.visible = !trick
      if (side.carved) {
        side.carved.visible = trick
        side.carved.scale.set(sign * body.hand, body.hand, body.hand)
      }
      if (trick) {
        if (!side.select) throw Error('Load the carved hands before posing a prop action')
        const isLeft = sign > 0
        const close = isLeft ? t <= release || t >= 3260 : t >= caught && t < 3260
        const name = !isLeft && present > 0.35 ? 'OfferHand' : close ? 'CloseHand' : 'SoftHand'
        const { socket, target } = side.select(name)
        const hold = isLeft ? 1 - step(release, release + 350) + reset : step(caught - 380, caught) - recover
        // Both wrists stay in torso space, independent of the airborne prop.
        goal.set(sign * (0.245 + body.trickSpread), -0.17, arm * 0.56).add(chest)
        offset.copy(isLeft ? launch : landing)
        if (flight <= 0 || flight >= 1) offset.copy(parcel.position)
        else offset.z += centred(offset.x)
        if (build === 0) offset.add(contact.position).sub(target).add(socket)
        else {
          grasp.copy(target).sub(socket).multiplyScalar(body.hand)
          grasp.y -= body.gripInset
          offset.add(contact.position).sub(grasp)
        }
        goal.lerp(offset, hold)
        palm.identity()
      } else {
        const carry = parcel.visible ? 1 : offer
        const swingAngle = 0.08 - 0.32 * sign * swing + 0.5 * bow
        palm.setFromAxisAngle(axisX, MathUtils.lerp(-0.21 - swingAngle, -Math.PI / 2, carry))
        goal
          .set(sign * body.splay, -Math.cos(swingAngle), Math.sin(swingAngle))
          .setLength(0.955 * arm)
          .add(shoulder.position)
        offset.copy(grip.position).applyQuaternion(palm).negate().add(parcel.position).add(contact.position)
        goal.lerp(offset, carry)
        const around = body.offerArc * 4 * carry * (1 - carry)
        goal.x += sign * around
        goal.z += around
      }
      const reach = trick ? 1 : parcel.visible ? 1 : offer
      pole.set(
        sign * arm * (0.65 + body.elbowOut * reach),
        shoulder.position.z - goal.z,
        goal.y - shoulder.position.y,
      )
      side.arm.solve(armScale, goal, pole, palm)
      const dx = 0.01 * MathUtils.clamp(gaze + glance, -1, 1)
      pupil.position.copy(iris)
      pupil.position.x += dx
      pupil.position.z -= sign * 0.4 * dx
      eye.scale.y = pupil.scale.y = 1 - 0.93 * blink
      pupil.visible = blink < 0.82
      brow.position.y =
        browY + (0.007 + sign * 0.004) * glance - 0.01 * blink + 0.004 * offer + 0.014 * startled
      brow.rotation.z = sign * (0.12 * blink - 0.14 * glance)
    }
    model.updateMatrixWorld(true)
    debug(options.skeleton)
    return { rebound, tilt: -0.25 * startled }
  }
  return { pose, changeOutfit, dispose: () => shape.dispose(), head, hand: sides[1].hand, skeleton }
}
