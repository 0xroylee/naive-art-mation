export type Bounds = {
  left: number
  right: number
  bottom: number
  top: number
  platforms: { left: number; right: number; y: number; kind?: 'hang' | 'seat' }[]
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi))
const gravity = 17
const collar = 1.14
const edge = 1.42

function puppet(home: number, mass: number, initialFacing: number) {
  return {
    home,
    initialFacing,
    facing: initialFacing,
    turning: false,
    stride: 0,
    mass,
    x: home,
    y: 0,
    angle: 0,
    vx: 0,
    vy: 0,
    held: false,
    airborne: false,
    perched: false,
    hanging: false,
    seated: false,
    hit: 0,
    lift: 0,
    recover: 0,
    walk: 0,
    tap: 0,
    headTap: false,
    spin: 0,
    wait: 0,
    cooldown: 0,
    // One signed revolution about the torso. A zero duration means no tumble.
    turn: 0,
    duration: 0,
    elapsed: 0,
  }
}

export type Body = ReturnType<typeof puppet>

export function createPlay() {
  const bodies = [puppet(-0.81, 0.78, 0.32), puppet(0, 1, -0.09), puppet(0.83, 1.52, -0.32)]
  let held: Body | undefined
  let page: Bounds | undefined
  let dx = 0,
    dy = 0,
    targetX = 0,
    targetY = 0

  let clock = 0,
    lastMove = 0,
    flickX = 0,
    flickY = 0

  function grab(index: number, x: number, y: number, nowMs = clock) {
    lastMove = nowMs
    flickX = flickY = 0
    if (held) release(true)
    const b = bodies[index]
    held = b
    if (b.duration) {
      b.angle = Math.atan2(Math.sin(b.angle), Math.cos(b.angle))
      b.duration = 0
    }
    b.turning = false
    b.stride = 0
    b.held = true
    b.airborne = b.perched = b.hanging = b.seated = false
    b.walk = b.wait = b.tap = b.recover = b.hit = 0
    b.vx = b.vy = b.spin = 0
    // Preserve where the pointer landed, even when catching a swinging figure.
    targetX = b.x - collar * Math.sin(b.angle)
    targetY = b.y + collar * Math.cos(b.angle) + 0.09
    dx = targetX - x
    dy = targetY - y
  }

  function move(x: number, y: number, nowMs = clock) {
    const dt = Math.max(4, nowMs - lastMove)
    const keep = Math.exp(-dt / 48)
    // A still pointer produces no events. The first flick after a long hold
    // should use the recent sampling window, not the full time spent waiting.
    const sample = Math.min(dt, 56)
    flickX = keep * flickX + ((1 - keep) * (x + dx - targetX) * 1000) / sample
    flickY = keep * flickY + ((1 - keep) * (y + dy - targetY) * 1000) / sample
    lastMove = nowMs
    targetX = x + dx
    targetY = y + dy
  }

  function release(cancel = false, nowMs = clock) {
    if (!held) return
    const b = held
    held = undefined
    b.held = false
    b.airborne = true
    // Include the last pointer sample, even if it fell between animation frames.
    const impulse = cancel ? 0 : Math.exp(-Math.max(0, nowMs - lastMove) / 70) / Math.sqrt(b.mass)
    b.vx = clamp((0.58 * flickX + 0.42 * b.vx) * impulse, -9, 9)
    b.vy = clamp((0.58 * flickY + 0.42 * b.vy) * impulse, -7, 6)
    b.spin = cancel ? 0 : clamp(b.spin * 0.35 - b.vx * 0.45, -5, 5)
    if (!page || cancel) return
    // A deliberate drop on the button or lettering helps the puppet hop onto it.
    if (Math.hypot(b.vx, b.vy) < 1) {
      const perch = page.platforms.find(
        (p) =>
          p.kind !== 'hang' &&
          b.x >= p.left &&
          b.x <= p.right &&
          Math.abs(targetY - dy - p.y) < 0.39 &&
          p.y <= page!.top - 1.55 &&
          p.y > b.y,
      )
      if (perch) {
        b.vx = 0
        b.vy = Math.sqrt(2 * gravity * (perch.y - b.y + 0.045))
      }
    }
    // Allow one somersault only when there is room to finish before landing.
    if (
      Math.abs(b.vx) > 4.4 &&
      b.y > 0.65 &&
      b.vy > -0.5 &&
      b.x > page.left + 0.9 &&
      b.x < page.right - 0.9
    ) {
      b.turn = -Math.sign(b.vx) * Math.PI * 2
      b.duration = 0.24
      b.elapsed = 0
    }
  }

  function tap(index: number, head: boolean) {
    const b = bodies[index]
    b.tap = 1
    b.headTap = head
    b.spin = head ? -0.8 : 1.4
  }

  function suspend(b: Body, dt: number, bounds: Bounds, ceiling: number) {
    const x = b.x - collar * Math.sin(b.angle)
    const y = b.y + collar * Math.cos(b.angle)
    const tx = clamp(targetX, bounds.left + 0.3, bounds.right - 0.3)
    const ty = clamp(targetY, collar + (Math.abs(tx) < edge ? 0.06 : bounds.bottom), collar + ceiling)
    const rate = 50 / Math.sqrt(b.mass)
    const ax = rate * (rate * (tx - x) - 1.88 * b.vx)
    b.vx += ax * dt
    b.vy += rate * (rate * (ty - y) - 1.88 * b.vy) * dt
    // The wood stays rigid. Acceleration at the coat swings the feet behind it.
    b.spin += (-140 * Math.sin(b.angle) - 7 * b.spin - 0.66 * ax * Math.cos(b.angle)) * dt
    b.spin = clamp(b.spin, -10, 10)
    b.angle = clamp(b.angle + b.spin * dt, -0.86, 0.86)
    b.x = x + b.vx * dt + collar * Math.sin(b.angle)
    b.y = y + b.vy * dt - collar * Math.cos(b.angle)
    b.lift = Math.min(1, b.lift + dt * 10)
  }

  function fly(b: Body, dt: number, bounds: Bounds, ceiling: number) {
    // Undo the previous visual offset before integrating the centre trajectory.
    if (b.duration && b.elapsed) {
      b.x -= 0.76 * Math.sin(b.angle)
      b.y -= 0.76 * (1 - Math.cos(b.angle))
    }
    b.x += b.vx * dt
    const margin = b.duration ? 0.91 : 0.25
    const left = bounds.left + margin,
      right = bounds.right - margin
    if (b.x < left || b.x > right) {
      b.x = clamp(b.x, left, right)
      b.vx *= -0.35
      b.hit = 0.8
    }
    const oldY = b.y
    b.vy -= gravity * dt
    b.y += b.vy * dt
    if (b.y > ceiling && b.vy > 0) {
      b.y = ceiling
      b.vy *= -0.25
    }
    let floor = bounds.bottom
    const onStage = Math.abs(b.x) <= edge && oldY >= -0.015
    if (onStage) floor = 0
    for (const platform of bounds.platforms) {
      if (platform.kind === 'hang') {
        const grip = platform.y - 1.42
        if (
          grip >= bounds.bottom &&
          grip <= bounds.top - 1.42 &&
          b.x >= platform.left &&
          b.x <= platform.right &&
          Math.min(oldY, b.y) <= grip + 0.16 &&
          Math.max(oldY, b.y) >= grip - 0.16
        ) {
          b.x = (platform.left + platform.right) / 2
          b.y = grip
          b.angle = b.spin = b.duration = 0
          b.hanging = b.perched = true
          b.airborne = false
          b.vx = b.vy = 0
          b.wait = 1.6
          b.lift = 1
          return
        }
        continue
      }
      if (
        platform.y <= oldY + 0.01 &&
        platform.y <= ceiling &&
        b.x >= platform.left &&
        b.x <= platform.right
      ) {
        floor = Math.max(floor, platform.y)
      }
    }
    if (b.y > floor || b.vy > 0) {
      if (b.duration) {
        b.elapsed += dt
        if (b.elapsed < b.duration) {
          b.angle = (b.turn * b.elapsed) / b.duration
          b.x += 0.76 * Math.sin(b.angle)
          b.y += 0.76 * (1 - Math.cos(b.angle))
        } else b.angle = b.spin = b.duration = 0
      }
      return
    }
    if (b.duration) b.angle = b.spin = b.duration = 0
    b.y = floor
    b.recover = Math.min(1, -b.vy / 3)
    if (b.vy < -2.8) {
      b.vy *= -0.24 / Math.sqrt(b.mass)
      b.vx *= 0.56
      b.spin *= -0.4
    } else {
      b.airborne = false
      b.perched = !onStage || floor !== 0
      b.seated =
        b.perched &&
        bounds.platforms.some((p) => p.kind === 'seat' && p.y === floor && b.x >= p.left && b.x <= p.right)
      b.wait = b.perched ? 1.65 : 0.62
      b.vx = b.vy = 0
    }
  }

  // Local +Z faces the audience. Positive yaw sends the nose toward screen right.
  function face(b: Body, target: number, dt: number) {
    const delta = Math.atan2(Math.sin(target - b.facing), Math.cos(target - b.facing))
    const limit = (dt * 8) / Math.sqrt(b.mass)
    if (Math.abs(delta) <= limit) {
      b.facing = target
      return true
    }
    b.facing += Math.sign(delta) * limit
    return false
  }

  function advance(b: Body, dt: number, bounds: Bounds) {
    const ceiling = Math.max(0.1, bounds.top - 1.55)
    b.cooldown = Math.max(0, b.cooldown - dt)
    b.hit = Math.max(0, b.hit - dt * 1.9)
    b.recover = Math.max(0, b.recover - dt * 1.7)
    b.tap = Math.max(0, b.tap - dt * 1.8)
    if (b.held) return suspend(b, dt, bounds, ceiling)
    if (b.airborne) {
      fly(b, dt, bounds, ceiling)
      if (b.duration) return
    } else if (b.wait > 0) b.wait = Math.max(0, b.wait - dt)
    else if (b.perched || b.x !== b.home || b.y !== 0) {
      // Returning figures pass behind their neighbours rather than shoving them.
      b.perched = b.hanging = b.seated = false
      const toMark = b.home - b.x
      const distance = Math.hypot(toMark, b.y)
      const heading = Math.atan2(toMark, b.y)
      const step = Math.min(distance, (1.9 * dt) / Math.sqrt(b.mass))
      b.turning = true
      if (distance < 0.025) {
        b.x = b.home
        b.y = b.walk = 0
      } else if (face(b, heading, dt)) {
        b.stride += step
        b.walk = Math.min(1, b.stride * 6, distance * 6)
        b.x += (toMark * step) / distance
        b.y -= (b.y * step) / distance
        if (step === distance) {
          b.x = b.home
          b.y = b.walk = 0
        }
      }
    } else if (b.turning && face(b, 0, dt)) {
      b.turning = false
      b.stride = 0
    }
    if (!b.hanging) b.lift = Math.max(0, b.lift - dt * (b.airborne ? 1.1 : 7))
    b.spin -= (b.angle * (b.airborne ? 16 : 145) + b.spin * (b.airborne ? 2 : 14)) * dt
    b.angle = clamp(b.angle + b.spin * dt, -1.1, 1.1)
    if (Math.abs(b.angle) + Math.abs(b.spin) < 0.001) b.angle = b.spin = 0
  }

  function collide(a: Body, b: Body) {
    if ((!a.airborne && !a.held) || b.held || b.cooldown || b.turning) return
    const gap = b.x - 0.84 * Math.sin(b.angle) - (a.x - 0.84 * Math.sin(a.angle))
    const height = a.y + 0.84 * Math.cos(a.angle) - (b.y + 0.84 * Math.cos(b.angle))
    if (Math.abs(gap) > 0.46 || Math.abs(height) > 0.82) return
    const side = Math.sign(gap) || Math.sign(a.vx) || 1
    const speed = Math.max((a.vx - b.vx) * side, height > 0 ? -a.vy * 0.6 : 0)
    if (speed < 0.78) return
    const kick = (Math.min(speed, 7) * 1.32 * a.mass) / (a.mass + b.mass)
    b.vx += side * kick
    b.vy = Math.max(b.vy, Math.min(2.5, 0.75 + kick * 0.33))
    b.spin = -side * Math.min(5, kick)
    b.airborne = true
    b.perched = b.hanging = b.seated = false
    b.hit = 1
    b.cooldown = 0.25
    if (!a.held) {
      a.vx -= (side * kick * b.mass) / a.mass
      a.vy = Math.max(a.vy, 0.65)
      a.hit = 0.85
      a.cooldown = 0.25
    }
  }

  return {
    bodies,
    grab,
    move,
    release,
    tap,
    step(seconds: number, bounds: Bounds) {
      page = bounds
      clock += seconds * 1000
      const elapsed = Math.min(seconds, 0.1)
      const count = Math.ceil(elapsed * 120)
      for (let i = 0; i < count; i++) {
        for (const b of bodies) advance(b, elapsed / count, bounds)
        for (const a of bodies) for (const b of bodies) if (a !== b) collide(a, b)
      }
    },
    reset() {
      held = undefined
      for (const b of bodies) Object.assign(b, puppet(b.home, b.mass, b.initialFacing))
    },
    get active() {
      return bodies.some(
        (b) =>
          b.held ||
          b.airborne ||
          b.wait ||
          b.tap ||
          b.angle ||
          b.spin ||
          b.turning ||
          b.walk ||
          b.lift ||
          b.recover ||
          b.hit ||
          b.x !== b.home ||
          b.y !== 0,
      )
    },
  }
}
