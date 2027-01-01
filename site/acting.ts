import { MathUtils, type Object3D } from 'three'

import type { Body } from './play'

const { clamp, smoothstep } = MathUtils

// Save only the joints touched by the extra performance. The regular timeline
// still owns the base pose, including IK, and can resume at any frame.
export function bindActing(cast: Object3D[]) {
  const actors = cast.map((model, index) => {
    const courier = index === 1
    const boss = index === 2
    const snapshots: Array<{ save(): void; restore(): void }> = []
    function track(node: Object3D) {
      const position = node.position.clone()
      const rotation = node.quaternion.clone()
      const scale = node.scale.clone()
      snapshots.push({
        save() {
          position.copy(node.position)
          rotation.copy(node.quaternion)
          scale.copy(node.scale)
        },
        restore() {
          node.position.copy(position)
          node.quaternion.copy(rotation)
          node.scale.copy(scale)
        },
      })
      return node
    }
    const joint = (name: string) => track(model.getObjectByName(name)!)
    const torso = joint(boss ? 'body' : 'torso')
    const hips = boss ? torso : joint('pelvis')
    const head = joint('head')
    const cap = courier && joint('capMount')
    const satchel = courier && joint('satchelMount')
    const parcel = courier && track(model.getObjectByName('contactL')!.parent!)
    const sides = ['L', 'R'].map((side) => {
      const shoulder = joint('shoulder' + side)
      return {
        sign: Math.sign(shoulder.position.x),
        shoulder,
        elbow: joint('elbow' + side),
        hip: joint('hip' + side),
        knee: joint('knee' + side),
        foot: joint('foot' + side),
        brow: joint('brow' + side),
        pupil: joint('pupil' + side),
        eye: joint('eye' + side),
        whisker: boss && joint('moustache' + side),
      }
    })
    let posing = false
    function restore() {
      if (posing) for (const saved of snapshots) saved.restore()
      posing = false
    }

    function pose(state: Body, target: Body | undefined, time: number) {
      const { lift, hit, tap, recover, walk, angle, perched, hanging } = state
      const watch = target && target !== state ? target : undefined
      if (!(watch || lift || hit || tap || recover || walk || perched || hanging || state.airborne)) return
      for (const saved of snapshots) saved.save()
      posing = true

      const flinch = state.headTap ? tap : 0
      const jab = tap - flinch
      const jolt = Math.max(hit, flinch, jab)
      const swing = clamp(angle * 0.65 + state.vx * 0.055, -0.6, 0.6)
      // Match the stance foot's backward motion to the distance covered.
      const phase = (state.stride * Math.PI) / 0.43
      const bob = Math.sin(phase)
      const gaze = watch ? clamp(watch.x - state.x, -1, 1) : 0
      const up = watch ? clamp(watch.y - state.y, -0.6, 1) : 0
      const follow = watch ? Math.max(watch.lift, watch.recover, watch.hit, watch.perched ? 1 : 0) : 0
      const land = smoothstep(recover, 0.67, 1)
      const bow = index === 0 ? Math.sin(Math.PI * recover) : 0
      const sitting =
        boss && state.seated ? smoothstep(1.65 - state.wait, 0, 0.16) * smoothstep(state.wait, 0, 0.22) : 0
      const crouch = 0.34 * land + 0.19 * hit + (perched && !hanging ? 0.2 : 0)
      const depth = sides[0].hip.scale.y * (sides[0].knee.position.length() + sides[0].foot.position.length())
      // Bent legs shorten their vertical reach. Drop the waist with them.
      const flex = -sides[0].hip.rotation.x
      const drop =
        depth * (Math.cos(flex + crouch) - Math.cos(flex)) - sitting * (sides[0].hip.position.y - 0.055)
      hips.position.y += drop
      torso.rotation.x += 0.49 * bow - 0.31 * jab + 0.34 * land + 0.15 * hit
      torso.rotation.z += lift * swing * 0.23 + 0.055 * bob * walk
      head.rotation.y += 0.55 * gaze * follow
      head.rotation.x +=
        0.27 * flinch - 0.28 * up * follow - 0.22 * lift + 0.12 * bow + (courier ? 0.32 * recover : 0)
      head.rotation.z +=
        -0.45 * (state.duration ? 0 : clamp(angle, -0.8, 0.8)) + 0.18 * jolt + (perched ? -0.1 : 0)

      // Both grips and the parcel share torso space. Pull them in together.
      const shrug = 0.038 * lift + 0.023 * jolt
      if (parcel) {
        parcel.position.y += shrug
        parcel.position.z -= 0.025 * lift
      }
      if (cap && satchel) {
        cap.rotation.z += 0.24 * Math.max(recover, hit, flinch) + 0.16 * swing * lift
        satchel.rotation.z -= 0.7 * swing * lift + 0.14 * bob * walk
        satchel.rotation.x += 0.28 * Math.sin(time * 11) * lift
      }

      for (const { sign, shoulder, elbow, hip, knee, foot, brow, pupil, eye, whisker } of sides) {
        const blink = smoothstep(Math.max(flinch, hit, land), 0.65, 0.88)
        eye.scale.y *= 1 - 0.94 * blink
        pupil.scale.y *= 1 - 0.98 * blink
        pupil.position.x += 0.006 * gaze * follow
        pupil.position.y += 0.004 * (up * follow + lift)
        brow.position.y += (sign > 0 ? 0.016 : 0.006) * (lift + follow + jab) - 0.009 * blink
        if (whisker) {
          const crooked = smoothstep(Math.max(recover, hit, tap), 0, 0.25)
          whisker.rotation.z +=
            0.23 * sign * Math.sin(32 * time) * (jolt + lift) + (sign < 0 ? 0.43 * crooked : 0)
        }
        shoulder.position.y += shrug
        if (courier && hanging && sign > 0) {
          // One hand grabs the rail. The other keeps the parcel against the coat.
          shoulder.rotation.set(0, 0, 2.87)
          elbow.rotation.set(0, 0, 0.54)
        } else if (courier) shoulder.position.z -= 0.025 * lift
        else if (hanging) {
          shoulder.rotation.z += sign * 3.23
          elbow.rotation.z += sign * 0.41
        } else {
          shoulder.rotation.z += sign * (0.58 * hit + 0.3 * jab + 0.26 * land + 0.09 * lift)
          shoulder.rotation.x += 0.29 * sign * Math.cos(phase) * walk - 0.24 * jab
          elbow.rotation.x -= lift * (boss ? 0.32 : 0.06)
        }
        const step = Math.max(0, sign * bob) * walk
        const kick = courier ? (0.5 + 0.46 * sign * Math.sin(17 * time)) * lift : 0
        const bend = crouch + 0.42 * step + kick * 0.5 + (boss ? 0.15 : 0.04) * lift
        if (boss) hip.position.y += drop
        const reach = sign * Math.cos(phase) * walk * 0.32
        hip.rotation.x += reach - bend - kick * 0.32 - sitting * 1.36
        knee.rotation.x += 2 * bend + sitting * 1.19
        foot.rotation.x += 0.36 * lift - bend - reach
        hip.rotation.z += sign * (0.035 * step + (courier ? 0.19 : 0.04) * lift) + 0.26 * swing * lift
      }
    }
    return { restore, pose }
  })
  return {
    restore() {
      for (const actor of actors) actor.restore()
    },
    pose(bodies: readonly Body[], timeSeconds: number) {
      const target = bodies.find((body) => body.held) ?? bodies.find((body) => body.airborne || body.perched)
      actors.forEach((actor, i) => actor.pose(bodies[i], target, timeSeconds))
    },
  }
}
