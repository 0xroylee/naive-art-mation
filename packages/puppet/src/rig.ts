import { Group, Matrix4, type Object3D } from 'three'
export { socket } from './socket.js'

type Vec = readonly [number, number, number]
type Joint = { parent?: string; at: Vec; parts: readonly string[] }

export function bindRig(model: Object3D, spec: Record<string, Joint>) {
  const nodes = new Map<string, Object3D[]>()
  model.traverse((node) => {
    const matches = nodes.get(node.name) ?? []
    matches.push(node)
    nodes.set(node.name, matches)
  })

  const claimed = new Set<Object3D>()
  const parts = new Map<string, Object3D>()
  for (const joint of Object.values(spec)) {
    for (const name of joint.parts) {
      const matches = nodes.get(name)
      if (matches?.length !== 1) throw Error('Expected one GLB part named ' + name)
      const part = matches[0]
      if (part === model) throw Error('Cannot bind the model root as a part: ' + name)
      if (claimed.has(part)) throw Error('Part belongs to two joints: ' + name)
      claimed.add(part)
      parts.set(name, part)
    }
  }

  const pivots = new Map<string, Group>()
  const visiting = new Set<string>()
  function build(name: string): Group {
    const existing = pivots.get(name)
    if (existing) return existing
    const joint = Object.hasOwn(spec, name) ? spec[name] : undefined
    if (!joint || visiting.has(name)) throw Error('Invalid rig parent or cycle at ' + name)
    visiting.add(name)
    const pivot = new Group()
    pivot.name = name
    pivot.position.set(...joint.at)
    if (joint.parent !== undefined) build(joint.parent).add(pivot)
    visiting.delete(name)
    pivots.set(name, pivot)
    return pivot
  }
  // Keep the pivot trees detached until every parent chain is valid.
  for (const name of Object.keys(spec)) build(name)
  for (const pivot of pivots.values()) if (!pivot.parent) model.add(pivot)
  model.updateWorldMatrix(true, true)
  for (const [name, joint] of Object.entries(spec)) {
    for (const part of joint.parts) build(name).attach(parts.get(part)!)
  }
  return {
    joint: build,
    part(name: string) {
      const part = parts.get(name)
      if (!part) throw Error('Unbound GLB part: ' + name)
      return part
    },
  }
}

// Solve in the prop parent's coordinates so sampling never depends on its previous pose.
export function alignSockets(prop: Object3D, contact: Object3D, target: Object3D) {
  if (!prop.parent || contact.parent !== prop) throw Error('Expected direct prop contact socket')
  target.updateWorldMatrix(true, false)
  prop.parent.updateWorldMatrix(true, false)
  contact.updateMatrix()
  new Matrix4()
    .copy(prop.parent.matrixWorld)
    .invert()
    .multiply(target.matrixWorld)
    .multiply(contact.matrix.clone().invert())
    .decompose(prop.position, prop.quaternion, prop.scale)
}
