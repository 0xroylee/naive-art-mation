import { Bone, Group, type Object3D } from 'three'
import { courierAngles, courierLengths as mm, courierSides, courierTrunk } from './courier.js'

type Vec = readonly [number, number, number]
type Joint = { name: string; parent?: string; at?: Vec }
type Mount = { name: string; joint: string; at?: Vec }
type Triple<T> = readonly [T, T, T]
type Chain = {
  name: string
  joints: Triple<string>
  /** Minimum and maximum interior angle in degrees. Straight is 180. */
  angles?: readonly [number, number]
}

/** Names can reference other modules. Local offsets apply only when building new nodes. */
export type SkeletonModule = {
  joints?: readonly Joint[]
  controls?: readonly Mount[]
  sockets?: readonly Mount[]
  chains?: readonly Chain[]
}

export function limb(
  chainName: string,
  parent: string,
  joints: Triple<string>,
  offsets?: Triple<Vec>,
  angles?: Chain['angles'],
): SkeletonModule {
  return {
    joints: joints.map((name, i) => ({ name, parent: i ? joints[i - 1] : parent, at: offsets?.[i] })),
    chains: [{ name: chainName, joints, angles }],
  }
}

function lookup<T>(map: Map<string, T>, kind: string) {
  return (name: string) => {
    const entry = map.get(name)
    if (!entry) throw Error(`Unknown ${kind}: ${name}`)
    return entry
  }
}

function assemble<T extends Object3D>(
  modules: SkeletonModule[],
  source: Object3D | undefined,
  resolveNode: (name: string) => T | null | undefined,
) {
  const model = source ?? new Group()
  const claimed = new Set<string>()
  function resolve<N extends Object3D>({ name, at }: Joint | Mount, node: N | null | undefined) {
    if (!name.trim() || claimed.has(name)) throw Error('Empty or duplicate skeleton name: ' + name)
    claimed.add(name)
    if (!node) throw Error('Expected one skeleton node named ' + name)
    if (!source) {
      node.name = name
      if (at) node.position.set(...at)
    }
    if (![...node.position, ...node.quaternion, ...node.scale].every(Number.isFinite)) {
      throw Error('Invalid transform at ' + name)
    }
    return node
  }

  const joints = modules
    .flatMap((part) => part.joints ?? [])
    .map((def) => ({
      name: def.name,
      parent: def.parent,
      node: resolve(def, resolveNode(def.name)),
    }))
  const joint = lookup(new Map(joints.map(({ name, node }) => [name, node])), 'joint')
  if (joints.filter((j) => j.parent === undefined).length !== 1) throw Error('Expected one skeleton root')
  function connect(node: Object3D, parent: Object3D) {
    if (source) {
      if (node.parent !== parent) throw Error(`Expected ${node.name} under ${parent.name}`)
    } else {
      for (let p: Object3D | null = parent; p; p = p.parent) {
        if (p === node) throw Error('Skeleton cycle at ' + node.name)
      }
      parent.add(node)
    }
  }
  const links = joints.flatMap(({ name, parent, node }) => {
    if (parent === undefined) {
      if (!source) model.add(node)
      return []
    }
    const from = joint(parent)
    connect(node, from)
    return [{ name, from, to: node }]
  })
  function mounts(kind: 'controls' | 'sockets') {
    return modules
      .flatMap((part) => part[kind] ?? [])
      .map((def) => {
        const node = resolve(def, source ? resolveNode(def.name) : new Group())
        connect(node, joint(def.joint))
        return { name: def.name, joint: def.joint, node }
      })
  }
  const controls = mounts('controls')
  const sockets = mounts('sockets')
  const chains = modules.flatMap((part) => part.chains ?? [])
  const paths = new Map<string, Triple<T>>()
  for (const {
    name,
    joints: [a, b, c],
    angles,
  } of chains) {
    const start = joint(a)
    const hinge = joint(b)
    const end = joint(c)
    if (!name.trim() || paths.has(name)) throw Error('Empty or duplicate chain name: ' + name)
    if (hinge.parent !== start || end.parent !== hinge) throw Error('Disconnected chain: ' + name)
    if (!hinge.position.lengthSq() || !end.position.lengthSq()) throw Error('Zero-length segment: ' + name)
    if (angles && !(0 <= angles[0] && angles[0] <= angles[1] && angles[1] <= 180)) {
      throw Error('Invalid angle limits: ' + name)
    }
    paths.set(name, [start, hinge, end])
  }
  return {
    model,
    joints,
    links,
    controls,
    sockets,
    chains,
    joint,
    control: lookup(new Map(controls.map(({ name, node }) => [name, node])), 'control'),
    socket: lookup(new Map(sockets.map(({ name, node }) => [name, node])), 'socket'),
    chain: lookup(paths, 'chain'),
  }
}

export type Skeleton = ReturnType<typeof assemble>

/** Bind an existing hierarchy without changing the imported model or its pose. */
export function skeleton(model: Object3D, ...modules: SkeletonModule[]): Skeleton {
  const existing = new Map<string, Object3D | null>()
  model.traverse((node) => {
    existing.set(node.name, existing.has(node.name) ? null : node)
  })
  return assemble(modules, model, (name) => existing.get(name))
}

/** Construct a fresh tree of Three.js bones with separate control and socket groups. */
export function buildSkeleton(...modules: SkeletonModule[]) {
  return assemble(modules, undefined, () => new Bone())
}

export type BipedOptions = {
  shoulderScale?: number
  armScale?: number
  legScale?: number
  headScale?: number
}

const m = (x: number, y: number, z = 0, scale = 1): Vec => [
  (x * scale) / 1000,
  (y * scale) / 1000,
  (z * scale) / 1000,
]

// Local Y-up offsets match the exported Sculta pivots. Preserve the sole on the floor
// when changing leg length. Bind mode uses the asset's own transforms instead.
function bipedModules({
  shoulderScale = 1,
  armScale = 1,
  legScale = 1,
  headScale = 1,
}: BipedOptions): SkeletonModule[] {
  for (const scale of [shoulderScale, armScale, legScale, headScale]) {
    if (!(scale > 0 && Number.isFinite(scale))) throw Error('Expected positive finite biped proportions')
  }
  const trunk = [m(0, 95 + (mm.thigh + mm.shin) * legScale), m(0, 115), m(0, 345)]
  return [
    {
      joints: courierTrunk.map((joint, i) => ({ ...joint, at: trunk[i] })),
      sockets: [
        { name: 'capMount', joint: 'head', at: m(0, mm.neckToCap, 0, headScale) },
        { name: 'satchelMount', joint: 'torso', at: m(-138, 10, 20) },
      ],
    },
    ...courierSides.flatMap(({ side, face, arm, leg }) => {
      const left = side === 'L'
      const sign = left ? 1 : -1
      const eye = left ? 156 : 154
      const controls = [
        m(sign * 49, eye, 91, headScale),
        m(sign * 47, eye, 102, headScale),
        m(sign * 50, left ? 191 : 188, 97, headScale),
      ]
      return [
        {
          controls: face.map((name, i) => ({ name, joint: 'head', at: controls[i] })),
          sockets: [
            { name: 'grip' + side, joint: arm[2], at: m(-sign * 8, -31, 12) },
            { name: 'sole' + side, joint: leg[2], at: m(0, -85, 26) },
          ],
        },
        limb(
          'arm' + side,
          'torso',
          arm,
          [
            m((sign * mm.shoulderWidth * shoulderScale) / 2, 295),
            m(0, -mm.upperArm * armScale),
            m(0, -mm.forearm * armScale),
          ],
          courierAngles.elbow,
        ),
        limb(
          'leg' + side,
          'pelvis',
          leg,
          [m(sign * 66, -10), m(0, -mm.thigh * legScale), m(0, -mm.shin * legScale)],
          courierAngles.knee,
        ),
      ]
    }),
  ]
}

const courier = bipedModules({})

export function courierSkeleton(model: Object3D): Skeleton {
  return skeleton(model, ...courier)
}

/** Start from the courier proportions and optionally attach more named modules. */
export function biped(options: BipedOptions = {}, ...extra: SkeletonModule[]) {
  return buildSkeleton(...bipedModules(options), ...extra)
}
