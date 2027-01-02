import { BufferAttribute, BufferGeometry, Mesh, type Object3D, Vector3 } from 'three'

export type BuildSizes = { headScale: number; shoulderScale: number; armScale: number; legScale: number }

const endpoint = {
  width: 1.8, // torso half-width factor at the profile peak
  front: 2.8, // torso front depth factor at the peak
  back: 1.45, // torso back depth factor at the peak
  // Bulge profile: [bind height in metres, width weight, depth weight]. Linear between knots.
  profile: [
    [0.554, 0.68, 0.44],
    [0.601, 0.85, 0.65],
    [0.7, 1, 1],
    [0.796, 0.74, 0.77],
    [0.91, 0.22, 0.27],
    [0.964, 0, 0],
  ] as [number, number, number][],
  detail: 1.2, // uniform size of buttons, pocket flaps and badges, which keep their shape on the surface
  armGirth: 1.35, // cross-bone arm thickness, independent of arm length
  legGirth: 1.5, // cross-bone leg thickness, independent of leg length
  hand: 1.4,
  // Torso parts get a vertex row at least every 12 mm of height before the reshape.
  ringSpan: 0.012,
  foot: 1.5, // shoe width and length
  footHeight: 1.2, // shoe height
  head: 1.2,
  armLength: 1,
  legLength: 0.68,
  neckDrop: 0.04, // metres the head pivot sinks into the collar
  stanceGap: 0.006, // metres between the body centre line and the inner thigh or shoe
  splayGap: 0.015, // metres between belly side and cuff
  carryGap: 0.005, // metres between belly front and the parcel or the carrying cuff
  elbowOut: 3, // extra outward pole (arm lengths) when carrying, per unit of build
  carryLift: 0.15, // arm lengths the carried parcel rises toward the chest, at least
  trickGap: 0.005, // metres between belly side and the cuffs in Toss and Mishap
  offerTravel: 0.1, // metres the offered parcel moves forward from the carried place, at least
  offerArc: 0.03, // metres the free wrist swings around the belly on its way to the offer
}
// Sculpt radii in metres at scale 1.
const sculpt = {
  thigh: 0.054,
  shoe: 0.054,
  cuff: 0.036,
  cuffDepth: 0.038,
  hipX: 0.066,
  shoulderX: 0.184,
  shoulderY: 0.985,
  arm: 0.395,
  torsoY: 0.69,
  pelvisY: 0.575,
  contact: [0.081, -0.05, 0.03],
  grip: [0.008, 0.031, 0.012],
}

function table(rows: readonly (readonly number[])[], h: number, column: number, outside: number) {
  if (h < rows[0][0] || h > rows[rows.length - 1][0]) return outside
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1]
    const b = rows[i]
    if (h <= b[0]) return a[column] + ((b[column] - a[column]) * (h - a[0])) / (b[0] - a[0])
  }
  return outside
}

/** Bulge weight at a bind height. The hem weight holds below the hem, zero above the shoulder line. */
function profile(h: number, column: 1 | 2) {
  const knots = endpoint.profile
  if (h <= knots[0][0]) return knots[0][column]
  return table(knots, h, column, 0)
}

export function assertBuild(build: unknown): asserts build is number {
  if (typeof build !== 'number' || !Number.isFinite(build) || build < 0 || build > 1)
    throw new RangeError('build must be between 0 and 1')
}

export function buildLengths(build: number) {
  assertBuild(build)
  return {
    head: 1 + (endpoint.head - 1) * build,
    armLength: 1 + (endpoint.armLength - 1) * build,
    legLength: 1 + (endpoint.legLength - 1) * build,
  }
}

// Both outfits use the same torso origin. Group float positions at sculpt precision.
export function coatOutline(coat: Mesh) {
  const rows = new Map<number, number[]>()
  const vertices = coat.geometry.getAttribute('position')
  const point = new Vector3()
  coat.updateMatrix()
  for (let i = 0; i < vertices.count; i++) {
    const { x, y, z } = point.fromBufferAttribute(vertices, i).applyMatrix4(coat.matrix)
    const h = Math.round((y + sculpt.torsoY) * 1000) / 1000
    const ring = rows.get(h) ?? [h, 0, 0, 0]
    ring[1] = Math.max(ring[1], Math.abs(x))
    ring[2] = Math.max(ring[2], z)
    ring[3] = Math.max(ring[3], -z)
    rows.set(h, ring)
  }
  // Creator projects target ES2022.
  // oxlint-disable-next-line unicorn/no-array-sort
  const rings = Array.from(rows.values()).sort((a, b) => a[0] - b[0])
  return {
    width: (h: number) => table(rings, h, 1, 0),
    front: (h: number) => table(rings, h, 2, 0),
    back: (h: number) => table(rings, h, 3, 0),
  }
}

function maxOver(from: number, to: number, f: (h: number) => number) {
  let best = 0
  for (let h = from; h <= to + 1e-9; h += 0.005) best = Math.max(best, f(h))
  return best
}

// The sleeve head overlaps the shoulder. Below it the highest ring needs
// clearance even when the forearm already clears the widest part of the coat.
function sleeveRing(mesh?: Object3D) {
  if (!(mesh instanceof Mesh)) return
  const vertices = mesh.geometry.getAttribute('position')
  const point = new Vector3()
  let drop = Infinity,
    radius = 0
  mesh.updateMatrix()
  for (let i = 0; i < vertices.count; i++) {
    point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrix)
    if (-point.y < sculpt.shoulderY - 0.86 || -point.y > drop) continue
    if (-point.y < drop) radius = 0
    drop = -point.y
    radius = Math.max(radius, Math.abs(point.x))
  }
  return { drop, radius }
}

function derive(
  b: number,
  sizes: BuildSizes,
  bindArm: number,
  outline: ReturnType<typeof coatOutline>,
  sleeve: ReturnType<typeof sleeveRing>,
) {
  if (b === 0)
    return {
      build: 0,
      width: 1,
      front: 1,
      back: 1,
      armLength: 1,
      legLength: 1,
      armGirth: sizes.armScale,
      legGirth: sizes.legScale,
      hand: 1,
      foot: 1,
      footHeight: 1,
      head: 1,
      neckDrop: 0,
      stanceShift: 0,
      splay: 0.115,
      carryExtra: 0,
      offerExtra: 0,
      carryLift: 0,
      trickSpread: 0,
      trickExtra: 0,
      trickLift: 0,
      gripInset: 0,
      offerArc: 0,
      elbowOut: 0,
      detail: 1,
    }
  const { head, armLength, legLength } = buildLengths(b)
  const e = endpoint
  const mix = (end: number) => 1 + (end - 1) * b
  const width = mix(e.width)
  const front = mix(e.front)
  const back = mix(e.back)
  // World thickness: today's coupling to length at build 0, fixed girth at build 1.
  const armGirth = (1 - b) * sizes.armScale + b * e.armGirth
  const legGirth = (1 - b) * sizes.legScale + b * e.legGirth
  const hand = mix(e.hand)
  const foot = mix(e.foot)
  const footHeight = mix(e.footHeight)
  const neckDrop = e.neckDrop * b
  const coatX = Math.max(1, sizes.shoulderScale)
  const sW = (h: number) => 1 + (width - 1) * profile(h, 1)
  const sF = (h: number) => 1 + (front - 1) * profile(h, 2)
  const halfWidth = (h: number) => outline.width(h) * sW(h) * coatX
  const frontDepth = (h: number) => outline.front(h) * sF(h)
  const frontAt = (h: number, x: number) => {
    const w = halfWidth(h)
    return w > Math.abs(x) ? frontDepth(h) * Math.sqrt(1 - (x / w) ** 2) : 0
  }

  // Stance: hips and planted ankles move apart until thighs and shoes clear the centre line.
  const stance = Math.max(sculpt.hipX, Math.max(sculpt.thigh * legGirth, sculpt.shoe * foot) + e.stanceGap)
  const stanceShift = stance - sculpt.hipX

  // Arm splay: the free wrist hangs outside the widest belly beside the forearm and hand.
  const arm = bindArm * sizes.armScale * armLength
  const shoulderX = sculpt.shoulderX * sizes.shoulderScale
  const wristY = sculpt.shoulderY - 0.955 * arm
  const bottom = wristY - 0.07 * hand
  const top = sculpt.shoulderY - 0.45 * arm
  // Fixed sample count keeps the maximum continuous as the hand grows.
  let sideMax = 0
  for (let i = 0; i <= 70; i++) sideMax = Math.max(sideMax, halfWidth(bottom + ((top - bottom) * i) / 70))
  const splayNeed = sideMax + sculpt.cuff * armGirth + e.splayGap - shoulderX
  let required = splayNeed / (0.955 * arm)
  if (sleeve && sleeve.radius > 0) {
    const drop = sleeve.drop * sizes.armScale
    const side = halfWidth(sculpt.shoulderY - drop)
    // The bent elbow already supplies about 0.175 m of outward travel per metre of sleeve.
    const upper = (side + sleeve.radius * armGirth + 0.005 - shoulderX) / (0.955 * drop) - 0.175
    required = Math.max(required, upper)
  }
  const splaySin = Math.min(0.6, Math.max(0, required))
  const splay = Math.max(0.115, splaySin / Math.sqrt(1 - splaySin ** 2))

  // Carry: the parcel back and the carrying cuffs stay in front of the belly.
  // The parcel rises toward the chest until the offer can still push it forward.
  const wristX = sculpt.contact[0] + sculpt.grip[0] * hand
  const behindContact = sculpt.grip[1] * hand - sculpt.contact[2]
  const offerX = wristX - shoulderX
  const offerY = -0.09 * arm + sculpt.contact[1] - sculpt.grip[2] * hand
  const offerReach = Math.sqrt(Math.max(0, (0.98 * arm) ** 2 - offerX ** 2 - offerY ** 2)) + behindContact
  function carryAt(lift: number) {
    const parcelY = sculpt.shoulderY - (0.43 - lift) * arm
    const wristCarryY = parcelY + sculpt.contact[1] - sculpt.grip[2] * hand
    const parcelFront = maxOver(parcelY - 0.075, parcelY + 0.1, frontDepth)
    const cuffFront = maxOver(wristCarryY - 0.04, wristCarryY + 0.04, (h) => frontAt(h, wristX))
    const need = Math.max(
      parcelFront + e.carryGap,
      cuffFront + sculpt.cuffDepth * armGirth + behindContact + e.carryGap,
    )
    return Math.max(0, need - 0.48 * arm)
  }
  let carryLift = e.carryLift * b
  let carryExtra = carryAt(carryLift)
  while (carryExtra > 0 && carryLift < 0.3 && 0.48 * arm + carryExtra + e.offerTravel > offerReach) {
    carryLift += 0.01
    carryExtra = carryAt(carryLift)
  }
  // Offer: still a clear push forward from the carried place, as far as the arms reach.
  const offerNeed = 0.48 * arm + carryExtra + e.offerTravel
  const offerExtra = carryExtra > 0 ? Math.max(0, Math.min(offerNeed, offerReach) - 0.86 * arm) : 0

  // Tricks: both wrists work beside the belly at about the carried height.
  const trickY = sculpt.shoulderY - 0.17
  const trickSide = maxOver(trickY - 0.12, trickY + 0.08, halfWidth)
  const trickSpread = Math.max(0, trickSide + sculpt.cuff * armGirth + e.trickGap - 0.245)
  // The carved hand's wrist sits 40 mm behind the contact, 30 mm in front of the parcel back.
  // Lift the catch by the lost reach of a short arm to leave the elbow room to bend.
  // The carved hand's target sits 41 mm above the wrist and 21.5 mm above the parcel's bottom face.
  // A bigger hand keeps its palm surface on that face: the target moves by the palm's growth only.
  const gripInset = 0.0215 * (hand - 1)
  const trickLift = 0.041 * (hand - 1) - gripInset + b * Math.max(0, bindArm - arm)
  const trickWristY = trickY - 0.1 - 0.05 - 0.041
  const trickFront = maxOver(trickWristY - 0.04, trickWristY + 0.06, (h) => frontAt(h, 0.1))
  const trickNeed = trickFront + sculpt.cuffDepth * armGirth + (0.04 * hand - sculpt.contact[2]) + e.carryGap
  const trickExtra = Math.max(0, trickNeed - 0.58 * arm)

  return {
    build: b,
    width,
    front,
    back,
    armLength,
    legLength,
    armGirth,
    legGirth,
    hand,
    foot,
    footHeight,
    head,
    neckDrop,
    stanceShift,
    splay,
    carryExtra,
    offerExtra,
    carryLift,
    trickSpread,
    trickExtra,
    trickLift,
    gripInset,
    offerArc: e.offerArc * b,
    elbowOut: e.elbowOut * b,
    detail: mix(e.detail),
  }
}
export type BuildValues = Readonly<ReturnType<typeof derive>>

type Kind = 'torso' | 'hips' | 'strap' | 'arm' | 'leg' | 'hand' | 'shoe'
type Entry = {
  mesh: Mesh
  original: BufferGeometry
  geometry: BufferGeometry
  position: Vector3
  quaternion: Mesh['quaternion']
  scale: Vector3
  kind: Kind
  p: Float32Array
  n: Float32Array | null
  centre?: Vector3
}

const kinds: Record<string, Kind> = {
  torso: 'torso',
  coat: 'torso',
  pelvis: 'hips',
  shoulderL: 'arm',
  shoulderR: 'arm',
  elbowL: 'arm',
  elbowR: 'arm',
  hipL: 'leg',
  hipR: 'leg',
  kneeL: 'leg',
  kneeR: 'leg',
  handL: 'hand',
  handR: 'hand',
  footL: 'shoe',
  footR: 'shoe',
}

const middle = (a: number[], b: number[]) => a.map((value, k) => (value + b[k]) / 2)

/**
 * Split every edge that spans more than `span` in height at its midpoint, until none does.
 * The rule reads one edge only, so both triangles at an edge split it alike and no seam opens.
 * A lofted part has few rings. Without this its faces cut straight through a curved profile.
 */
function splitByHeight(source: BufferGeometry, span: number) {
  const geometry = source.index ? source.toNonIndexed() : source
  if (geometry !== source) source.dispose()
  const names = Object.keys(geometry.attributes)
  const attributes = names.map((name) => geometry.getAttribute(name) as BufferAttribute)
  const starts: number[] = []
  let stride = 0
  for (const attribute of attributes) {
    starts.push(stride)
    stride += attribute.itemSize
  }
  const py = starts[names.indexOf('position')] + 1
  const count = attributes[0].count
  const read = (index: number) => {
    const vertex: number[] = []
    attributes.forEach((attribute, a) => {
      for (let k = 0; k < attribute.itemSize; k++)
        vertex[starts[a] + k] = (attribute.array as Float32Array)[index * attribute.itemSize + k]
    })
    return vertex
  }
  const out: number[][] = []
  function split(a: number[], b: number[], c: number[], depth: number) {
    const ab = Math.abs(a[py] - b[py])
    const bc = Math.abs(b[py] - c[py])
    const ca = Math.abs(c[py] - a[py])
    const most = Math.max(ab, bc, ca)
    if (most <= span || depth > 16) return void out.push(a, b, c)
    if (ab === most) {
      const m = middle(a, b)
      split(a, m, c, depth + 1)
      split(m, b, c, depth + 1)
    } else if (bc === most) {
      const m = middle(b, c)
      split(a, b, m, depth + 1)
      split(a, m, c, depth + 1)
    } else {
      const m = middle(c, a)
      split(a, b, m, depth + 1)
      split(m, b, c, depth + 1)
    }
  }
  for (let i = 0; i < count; i += 3) split(read(i), read(i + 1), read(i + 2), 0)
  if (out.length === count) return geometry
  const result = new BufferGeometry()
  attributes.forEach((attribute, a) => {
    const array = new Float32Array(out.length * attribute.itemSize)
    for (let i = 0; i < out.length; i++)
      for (let k = 0; k < attribute.itemSize; k++) array[i * attribute.itemSize + k] = out[i][starts[a] + k]
    result.setAttribute(names[a], new BufferAttribute(array, attribute.itemSize, attribute.normalized))
  })
  geometry.dispose()
  return result
}

/** Reshape part meshes by vertex position. Pivots keep uniform scale. */
export function bindBuild(
  model: Object3D,
  bindArm = sculpt.arm,
  coat = model.getObjectByName('courierCoat') ?? model.getObjectByName('coat'),
  upper = model.getObjectByName('upperL'),
) {
  if (!(coat instanceof Mesh)) throw Error('Missing coat mesh')
  const outline = coatOutline(coat)
  const sleeve = sleeveRing(upper)
  const entries: Entry[] = []
  const mount = model.getObjectByName('satchelMount')
  const mountRest = mount?.position.clone() ?? new Vector3()
  const head = model.getObjectByName('head')
  const pivots: { node: Object3D; rest: Vector3 }[] = []
  model.traverse((node) => {
    if (node === head || /^(hip[LR]|grip[LR]|satchelMount|(Close|Soft|Offer)HandTarget)$/.test(node.name))
      pivots.push({ node, rest: node.position.clone() })
  })
  let last: BuildSizes | undefined
  let values: BuildValues | undefined

  function register(mesh: Mesh, kind: Kind) {
    if (mesh.name.startsWith('marker')) return
    // Bake the part's own placement, so every vertex is in its pivot's space.
    let geometry = mesh.geometry.clone() as BufferGeometry
    mesh.updateMatrix()
    geometry.applyMatrix4(mesh.matrix)
    // Small surface details keep their shape and ride the coat.
    geometry.computeBoundingBox()
    const size = geometry.boundingBox!.getSize(new Vector3())
    const detail = kind === 'torso' && Math.max(size.x, size.y, size.z) < 0.08
    const curved = !detail && (kind === 'torso' || kind === 'hips' || kind === 'strap')
    if (curved && endpoint.ringSpan > 0) {
      geometry = splitByHeight(geometry, endpoint.ringSpan)
      geometry.computeBoundingBox()
    }
    const normal = geometry.getAttribute('normal') as BufferAttribute | undefined
    entries.push({
      original: mesh.geometry,
      geometry,
      position: mesh.position.clone(),
      quaternion: mesh.quaternion.clone(),
      scale: mesh.scale.clone(),
      mesh,
      kind,
      centre: detail ? geometry.boundingBox!.getCenter(new Vector3()) : undefined,
      p: Float32Array.from(geometry.getAttribute('position').array),
      n: normal ? Float32Array.from(normal.array) : null,
    })
  }

  function scan() {
    model.traverse((node) => {
      if (!(node instanceof Mesh) || !node.parent) return
      const kind = kinds[node.parent.name]
      if (kind) register(node, kind)
      // The satchel strap lies on the coat. The bag body rides the mount.
      else if (mount && node.parent.parent === mount && /^(strap|slider)/.test(node.name))
        register(node, 'strap')
    })
  }

  function restore() {
    for (const { node, rest } of pivots) node.position.copy(rest)
    for (const { mesh, original, position, quaternion, scale } of entries) {
      mesh.geometry = original
      mesh.position.copy(position)
      mesh.quaternion.copy(quaternion)
      mesh.scale.copy(scale)
    }
  }

  function dispose() {
    restore()
    for (const { geometry } of entries) geometry.dispose()
    entries.length = 0
    last = undefined
    values = undefined
  }

  function apply(build: number, sizes: BuildSizes): BuildValues {
    assertBuild(build)
    if (
      values &&
      build === values.build &&
      last &&
      last.headScale === sizes.headScale &&
      last.shoulderScale === sizes.shoulderScale &&
      last.armScale === sizes.armScale &&
      last.legScale === sizes.legScale
    )
      return values
    const { headScale, shoulderScale, armScale, legScale } = sizes
    last = { headScale, shoulderScale, armScale, legScale }
    values = derive(build, sizes, bindArm, outline, sleeve)
    if (build === 0) restore()
    else reshape(values, sizes)
    return values
  }

  function reshape(c: BuildValues, sizes: BuildSizes) {
    if (!entries.length) scan()
    const armK = c.armGirth / (sizes.armScale * c.armLength)
    const legK = c.legGirth / (sizes.legScale * c.legLength)
    const { width, front, back } = c
    const d = 0.025
    const skin = 0.03
    const mapped = { x: 0, z: 0, sx: 1, sz: 1 }
    // Torso space at a bind height. Points near the coat keep their distance to its surface.
    function bulge(x: number, h: number, z: number) {
      const depth = z >= 0 ? front : back
      const sx = 1 + (width - 1) * profile(h, 1)
      const sz = 1 + (depth - 1) * profile(h, 2)
      mapped.sx = sx
      mapped.sz = sz
      mapped.x = x * sx
      mapped.z = z * sz
      const a = outline.width(h)
      const r = Math.hypot(x, z)
      if (!a || r < 1e-6) return mapped
      const b = z >= 0 ? outline.front(h) : outline.back(h)
      const surface = 1 / Math.hypot(x / r / a, z / r / b)
      const offset = r - surface
      const t = Math.min(1, Math.max(0, -offset / skin))
      const keep = 1 - t * t * (3 - 2 * t)
      if (keep <= 0) return mapped
      const fx = ((x * surface) / r) * sx
      const fz = ((z * surface) / r) * sz
      const grow = 1 + offset / Math.hypot(fx, fz)
      mapped.x += (fx * grow - mapped.x) * keep
      mapped.z += (fz * grow - mapped.z) * keep
      return mapped
    }
    const seat = bulge(mountRest.x, mountRest.y + sculpt.torsoY, mountRest.z)
    const mx = seat.x
    const mz = seat.z
    if (mount) mount.position.set(mx, mountRest.y, mz)
    for (const { node, rest } of pivots) {
      if (node.name === 'satchelMount') continue
      node.position.copy(rest)
      if (node.name === 'head') node.position.y -= c.neckDrop
      else if (node.name.startsWith('hip')) node.position.x += Math.sign(rest.x) * c.stanceShift
      else if (node.name.startsWith('grip')) node.position.multiplyScalar(c.hand)
      else node.position.y -= c.gripInset / c.hand
    }
    for (const { mesh, geometry, kind, p, n, centre } of entries) {
      mesh.geometry = geometry
      mesh.position.set(0, 0, 0)
      mesh.quaternion.identity()
      mesh.scale.setScalar(1)
      const position = mesh.geometry.getAttribute('position') as BufferAttribute
      const normal = n && (mesh.geometry.getAttribute('normal') as BufferAttribute)
      const out = position.array as Float32Array
      const isBulge = kind === 'torso' || kind === 'hips' || kind === 'strap'
      const oy =
        kind === 'hips' ? sculpt.pelvisY : kind === 'strap' ? sculpt.torsoY + mountRest.y : sculpt.torsoY
      const ox = kind === 'strap' ? mountRest.x : 0
      const oz = kind === 'strap' ? mountRest.z : 0
      const k = kind === 'arm' ? armK : legK
      // Rigid detail: follow the surface point under its centre and turn with the surface.
      let cx = 0
      let cz = 0
      let cos = 1
      let sin = 0
      if (centre) {
        const h = centre.y + oy
        const a = outline.width(h)
        const b = centre.z >= 0 ? outline.front(h) : outline.back(h)
        const at = bulge(centre.x, h, centre.z)
        cx = at.x
        cz = at.z
        const turn = a
          ? Math.atan2(centre.x / (a * a * at.sx), centre.z / (b * b * at.sz)) -
            Math.atan2(centre.x / (a * a), centre.z / (b * b))
          : 0
        cos = Math.cos(turn)
        sin = Math.sin(turn)
      }
      for (let i = 0; i < p.length; i += 3) {
        let x = p[i]
        let y = p[i + 1]
        let z = p[i + 2]
        let nx = n ? n[i] : 0
        let ny = n ? n[i + 1] : 0
        let nz = n ? n[i + 2] : 0
        if (centre) {
          const dx = (x - centre.x) * c.detail
          const dz = (z - centre.z) * c.detail
          y = centre.y + (y - centre.y) * c.detail
          x = cx + dx * cos + dz * sin
          z = cz - dx * sin + dz * cos
          const turned = nx * cos + nz * sin
          nz = -nx * sin + nz * cos
          nx = turned
        } else if (isBulge) {
          const h = y + oy
          x += ox
          z += oz
          const depth = z >= 0 ? front : back
          const slopeW = (profile(h + d, 1) - profile(h - d, 1)) / (2 * d)
          const slopeD = (profile(h + d, 2) - profile(h - d, 2)) / (2 * d)
          const at = bulge(x, h, z)
          // Inverse transpose of the Jacobian keeps the carved smoothing.
          nx /= at.sx
          nz /= at.sz
          ny -= x * (width - 1) * slopeW * nx + z * (depth - 1) * slopeD * nz
          x = at.x - (kind === 'strap' ? mx : 0)
          z = at.z - (kind === 'strap' ? mz : 0)
        } else if (kind === 'arm' || kind === 'leg') {
          x *= k
          z *= k
          nx /= k
          nz /= k
        } else if (kind === 'hand') {
          x *= c.hand
          y *= c.hand
          z *= c.hand
        } else {
          // Shoes grow from the floor point under the ankle: soles stay on the floor.
          x *= c.foot
          z *= c.foot
          y = (y + 0.085) * c.footHeight - 0.085
          nx /= c.foot
          nz /= c.foot
          ny /= c.footHeight
        }
        out[i] = x
        out[i + 1] = y
        out[i + 2] = z
        if (normal) {
          const length = Math.hypot(nx, ny, nz) || 1
          normal.setXYZ(i / 3, nx / length, ny / length, nz / length)
        }
      }
      position.needsUpdate = true
      if (normal) normal.needsUpdate = true
      mesh.geometry.computeBoundingBox()
      mesh.geometry.computeBoundingSphere()
    }
  }
  return { apply, dispose }
}
